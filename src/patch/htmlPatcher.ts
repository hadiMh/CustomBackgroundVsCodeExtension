import { createHash, randomUUID } from 'crypto';
import * as fs from 'fs';
import { constants as fsConstants } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';

import sudo from '@vscode/sudo-prompt';
import * as vscode from 'vscode';

import {
  checksumForPath,
  sha256Base64NoPad,
  withUpdatedChecksum,
  workbenchChecksumKey
} from './checksum';
import { PATCH_MARKER, stripWorkbenchPatches } from './stripPatches';
import { resolveWorkbenchHtmlPath } from './vscodePaths';

export { PATCH_MARKER };
export const PATCH_VERSION = '1.0.2';

export enum PatchState {
  None = 'none',
  Legacy = 'legacy',
  Current = 'current'
}

function withIife(source: string): string {
  return `;(function(){${source}})();`;
}

interface FileChange {
  filePath: string;
  content: string;
}

interface BackupPaths {
  workbench: string;
  product: string;
}

function backupKey(appRoot: string, productJson: string): string {
  let product: { version?: unknown; commit?: unknown } = {};
  try {
    product = JSON.parse(productJson);
  } catch {
    // The checksum update below still reports malformed product metadata.
  }

  const version = typeof product.version === 'string' ? product.version : 'unknown';
  const commit = typeof product.commit === 'string' ? product.commit : 'unknown';
  const appHash = createHash('sha256').update(appRoot).digest('hex').slice(0, 12);
  return `${version}-${commit}-${appHash}`.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export class HtmlPatcher {
  private filePath?: string;

  constructor(private readonly context?: vscode.ExtensionContext) {}

  private getFilePath(): string {
    if (!this.filePath) {
      this.filePath = resolveWorkbenchHtmlPath();
    }
    return this.filePath;
  }

  async getPatchState(): Promise<PatchState> {
    const content = await this.readFile();
    if (content.includes(`${PATCH_MARKER}@${PATCH_VERSION}`)) {
      return PatchState.Current;
    }
    if (content.includes(PATCH_MARKER)) {
      return PatchState.Legacy;
    }
    return PatchState.None;
  }

  async hasPatch(): Promise<boolean> {
    return (await this.getPatchState()) !== PatchState.None;
  }

  async hasCurrentChecksum(): Promise<boolean> {
    const htmlPath = this.getFilePath();
    const [htmlContent, productJson] = await Promise.all([
      fs.promises.readFile(htmlPath, 'utf8'),
      this.readProduct()
    ]);
    const expected = checksumForPath(
      productJson,
      workbenchChecksumKey(vscode.env.appRoot, htmlPath)
    );
    return expected === sha256Base64NoPad(htmlContent);
  }

  async apply(scriptContent: string): Promise<boolean> {
    if (!scriptContent.trim()) {
      return this.restore();
    }

    const marker = `${PATCH_MARKER}@${PATCH_VERSION}`;
    const wrapped = withIife(scriptContent);
    const patchBlock = [
      `<!-- ${marker} -->`,
      `<script>`,
      wrapped,
      `</script>`,
      `<!-- /${marker} -->`
    ].join('\n');

    const filePath = this.getFilePath();
    const productPath = this.getProductPath();
    const currentWorkbench = await this.readFile();
    const currentProduct = await this.readProduct();
    let content = this.cleanPatches(currentWorkbench);
    content = content.replace(/(script-src)/, `$1 'unsafe-inline'`);
    if (!content.includes('</body>')) {
      throw new Error('Cursor workbench.html has no closing body tag; refusing to patch it.');
    }
    content = content.replace('</body>', `${patchBlock}\n</body>`);

    const nextProduct = withUpdatedChecksum(
      currentProduct,
      workbenchChecksumKey(vscode.env.appRoot, filePath),
      sha256Base64NoPad(content)
    );
    if (!nextProduct) {
      throw new Error('Cursor product.json has no checksum entry for workbench.html.');
    }

    await this.ensureBackup(this.cleanPatches(currentWorkbench), currentWorkbench, currentProduct);
    const written = await this.writeFiles([
      { filePath, content },
      { filePath: productPath, content: nextProduct }
    ]);
    if (!written) {
      return false;
    }
    if (!(await this.hasCurrentChecksum())) {
      throw new Error('The workbench checksum could not be verified after writing.');
    }
    return true;
  }

  async restore(): Promise<boolean> {
    const filePath = this.getFilePath();
    const productPath = this.getProductPath();
    const currentProduct = await this.readProduct();
    const backup = await this.readBackup(currentProduct);
    let content: string;
    let product: string;

    if (backup) {
      content = backup.workbench;
      const originalChecksum = checksumForPath(
        backup.product,
        workbenchChecksumKey(vscode.env.appRoot, filePath)
      );
      if (!originalChecksum) {
        throw new Error('The background backup has no workbench checksum.');
      }
      product = withUpdatedChecksum(
        currentProduct,
        workbenchChecksumKey(vscode.env.appRoot, filePath),
        originalChecksum
      ) ?? backup.product;
    } else {
      content = this.cleanPatches(await this.readFile());
      const nextProduct = withUpdatedChecksum(
        currentProduct,
        workbenchChecksumKey(vscode.env.appRoot, filePath),
        sha256Base64NoPad(content)
      );
      if (!nextProduct) {
        throw new Error('Cursor product.json has no checksum entry for workbench.html.');
      }
      product = nextProduct;
    }

    const written = await this.writeFiles([
      { filePath, content },
      { filePath: productPath, content: product }
    ]);
    if (!written) {
      return false;
    }
    if (!(await this.hasCurrentChecksum())) {
      throw new Error('The restored workbench checksum could not be verified.');
    }
    return true;
  }

  private cleanPatches(content: string): string {
    return stripWorkbenchPatches(content);
  }

  private async readFile(): Promise<string> {
    return fs.promises.readFile(this.getFilePath(), 'utf8');
  }

  private getProductPath(): string {
    return path.join(vscode.env.appRoot, 'product.json');
  }

  private readProduct(): Promise<string> {
    return fs.promises.readFile(this.getProductPath(), 'utf8');
  }

  private checksumMatches(htmlContent: string, productJson: string): boolean {
    const expected = checksumForPath(
      productJson,
      workbenchChecksumKey(vscode.env.appRoot, this.getFilePath())
    );
    return expected === sha256Base64NoPad(htmlContent);
  }

  private getBackupPaths(productJson: string): BackupPaths | undefined {
    if (!this.context) {
      return undefined;
    }

    const directory = path.join(
      this.context.globalStorageUri.fsPath,
      'backups',
      backupKey(vscode.env.appRoot, productJson)
    );
    return {
      workbench: path.join(directory, 'workbench.html'),
      product: path.join(directory, 'product.json')
    };
  }

  private async ensureBackup(
    baseWorkbench: string,
    currentWorkbench: string,
    productJson: string
  ): Promise<void> {
    const paths = this.getBackupPaths(productJson);
    if (!paths) {
      return;
    }
    await fs.promises.mkdir(path.dirname(paths.workbench), { recursive: true });

    const workbenchExists = fs.existsSync(paths.workbench);
    const productExists = fs.existsSync(paths.product);
    if (workbenchExists && productExists) {
      await this.readBackup(productJson);
      return;
    }

    const checksumKey = workbenchChecksumKey(vscode.env.appRoot, this.getFilePath());
    const expected = checksumForPath(productJson, checksumKey);
    const currentHash = sha256Base64NoPad(currentWorkbench);
    const baseHash = sha256Base64NoPad(baseWorkbench);
    if (expected !== currentHash && expected !== baseHash) {
      throw new Error(
        'workbench.html already contains an unrecognized modification; restore or reinstall Cursor first.'
      );
    }

    let backupProduct = productJson;
    if (expected === currentHash && currentHash !== baseHash) {
      const nextBackupProduct = withUpdatedChecksum(
        productJson,
        checksumKey,
        baseHash
      );
      if (!nextBackupProduct) {
        throw new Error('Cursor product.json has no checksum entry for workbench.html.');
      }
      backupProduct = nextBackupProduct;
    }

    if (!workbenchExists) {
      await fs.promises.writeFile(paths.workbench, baseWorkbench, 'utf8');
    }
    if (!productExists) {
      await fs.promises.writeFile(paths.product, backupProduct, 'utf8');
    }
  }

  private async readBackup(productJson: string): Promise<
    { workbench: string; product: string } | undefined
  > {
    const paths = this.getBackupPaths(productJson);
    if (!paths) {
      return undefined;
    }
    const workbenchExists = fs.existsSync(paths.workbench);
    const productExists = fs.existsSync(paths.product);
    if (!workbenchExists && !productExists) {
      return undefined;
    }
    if (!workbenchExists || !productExists) {
      throw new Error('The background backup is incomplete; refusing to restore partially.');
    }

    const [workbench, product] = await Promise.all([
      fs.promises.readFile(paths.workbench, 'utf8'),
      fs.promises.readFile(paths.product, 'utf8')
    ]);
    if (!this.checksumMatches(workbench, product)) {
      throw new Error('The background backup checksum is invalid; refusing to restore it.');
    }
    return { workbench, product };
  }

  private async writeFiles(changes: FileChange[]): Promise<boolean> {
    const originals = await Promise.all(
      changes.map(async change => ({
        ...change,
        original: await fs.promises.readFile(change.filePath, 'utf8')
      }))
    );

    try {
      for (const change of changes) {
        await fs.promises.access(change.filePath, fsConstants.W_OK);
      }
      for (const change of changes) {
        await fs.promises.writeFile(change.filePath, change.content, 'utf8');
      }
      return true;
    } catch (error) {
      await Promise.all(
        originals.map(async original => {
          try {
            await fs.promises.writeFile(original.filePath, original.original, 'utf8');
          } catch {
            // Best-effort rollback before asking for elevated permission.
          }
        })
      );

      const message = error instanceof Error ? error.message : String(error);
      const retry = 'Retry with Admin/Sudo';
      const choice = await vscode.window.showErrorMessage(
        `Could not update Cursor files: ${message}`,
        retry
      );
      if (choice !== retry) {
        return false;
      }

      const temporary: Array<{ tempFile: string; filePath: string }> = [];
      try {
        for (const change of changes) {
          const tempFile = path.join(
            tmpdir(),
            `custom-background-images-${randomUUID()}${path.extname(change.filePath)}`
          );
          await fs.promises.writeFile(tempFile, change.content, 'utf8');
          temporary.push({ tempFile, filePath: change.filePath });
        }

        const command =
          process.platform === 'win32'
            ? temporary
                .map(({ tempFile, filePath }) => `copy /Y "${tempFile}" "${filePath}"`)
                .join(' && ')
            : temporary
                .map(({ tempFile, filePath }) => `cp -f "${tempFile}" "${filePath}"`)
                .join(' && ');

        await new Promise<void>((resolve, reject) => {
          sudo.exec(command, { name: 'Custom Background Images' }, err => {
            if (err) {
              reject(err);
            } else {
              resolve();
            }
          });
        });
        return true;
      } catch (sudoError) {
        const sudoMessage = sudoError instanceof Error ? sudoError.message : String(sudoError);
        await vscode.window.showErrorMessage(sudoMessage);
        return false;
      } finally {
        await Promise.all(
          temporary.map(({ tempFile }) => fs.promises.rm(tempFile, { force: true }))
        );
      }
    }
  }
}
