import { createHash, randomUUID } from 'crypto';
import * as fs from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';

import sudo from '@vscode/sudo-prompt';

import {
  checksumForPath,
  sha256Base64NoPad,
  withUpdatedChecksum,
  workbenchChecksumKey
} from './checksum';
import {
  commitFilePair,
  FileChange,
  FilePairTransactionOptions,
  recoverFilePairTransaction
} from './filePairTransaction';
import { PATCH_MARKER, PATCH_VERSION, stripWorkbenchPatches } from './stripPatches';
import { resolveWorkbenchHtmlPath } from './vscodePaths';

export { PATCH_MARKER, PATCH_VERSION };

export enum PatchState {
  None = 'none',
  Legacy = 'legacy',
  Current = 'current'
}

export interface HtmlPatcherOptions {
  appRoot: string;
  globalStoragePath?: string;
  requestElevation?: (message: string) => Promise<boolean>;
}

function withIife(source: string): string {
  return `;(function(){${source}})();`;
}

interface BackupPaths {
  workbench: string;
  product: string;
}

export function backupKey(appRoot: string, productJson: string): string {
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

function buildIdentity(productJson: string): string | undefined {
  try {
    const product = JSON.parse(productJson) as {
      version?: unknown;
      commit?: unknown;
    };
    if (typeof product.version !== 'string' || typeof product.commit !== 'string') {
      return undefined;
    }
    return `${product.version}\0${product.commit}`;
  } catch {
    return undefined;
  }
}

export class HtmlPatcher {
  private filePath?: string;

  constructor(private readonly options: HtmlPatcherOptions) {}

  private getFilePath(): string {
    if (!this.filePath) {
      this.filePath = resolveWorkbenchHtmlPath(this.options.appRoot);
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

  async hasCurrentChecksum(): Promise<boolean> {
    await this.recoverCurrentTransaction();
    const htmlPath = this.getFilePath();
    const [htmlContent, productJson] = await Promise.all([
      fs.promises.readFile(htmlPath, 'utf8'),
      this.readProduct()
    ]);
    const expected = checksumForPath(
      productJson,
      workbenchChecksumKey(this.options.appRoot, htmlPath)
    );
    return expected === sha256Base64NoPad(htmlContent);
  }

  async canRestore(): Promise<boolean> {
    try {
      const filePath = this.getFilePath();
      const productPath = this.getProductPath();
      const [workbench, product] = await Promise.all([
        fs.promises.readFile(filePath, 'utf8'),
        fs.promises.readFile(productPath, 'utf8')
      ]);

      return (
        workbench.includes(PATCH_MARKER) &&
        this.checksumMatches(workbench, product, filePath) &&
        !!(await this.readBackup(product))
      );
    } catch {
      return false;
    }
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
      throw new Error('The editor workbench has no closing body tag; refusing to patch it.');
    }
    content = content.replace('</body>', `${patchBlock}\n</body>`);

    const nextProduct = withUpdatedChecksum(
      currentProduct,
      workbenchChecksumKey(this.options.appRoot, filePath),
      sha256Base64NoPad(content)
    );
    if (!nextProduct) {
      throw new Error('The editor product metadata has no checksum entry for workbench.html.');
    }

    await this.ensureBackup(this.cleanPatches(currentWorkbench), currentWorkbench, currentProduct);
    const written = await this.writeFiles(
      [
        { filePath, content },
        { filePath: productPath, content: nextProduct }
      ],
      () => this.verifyPair(filePath, productPath)
    );
    if (!written) {
      return false;
    }
    return true;
  }

  async restore(options: { requireBackup?: boolean } = {}): Promise<boolean> {
    const filePath = this.getFilePath();
    const productPath = this.getProductPath();
    const currentProduct = await this.readProduct();
    const backup = await this.readBackup(currentProduct);
    const currentWorkbench = await this.readFile();

    if (!(await this.verifyPair(filePath, productPath))) {
      throw new Error(
        'The editor workbench contains an unrecognized modification; refusing to restore it.'
      );
    }

    if (options.requireBackup && !backup) {
      throw new Error('A valid background backup was not found; refusing to restore.');
    }

    let content: string;
    let product: string;

    if (backup) {
      content = backup.workbench;
      const originalChecksum = checksumForPath(
        backup.product,
        workbenchChecksumKey(this.options.appRoot, filePath)
      );
      if (!originalChecksum) {
        throw new Error('The background backup has no workbench checksum.');
      }
      const restoredProduct = withUpdatedChecksum(
        currentProduct,
        workbenchChecksumKey(this.options.appRoot, filePath),
        originalChecksum
      );
      if (!restoredProduct) {
        throw new Error('The current product metadata has no workbench checksum.');
      }
      product = restoredProduct;
    } else {
      content = this.cleanPatches(currentWorkbench);
      const nextProduct = withUpdatedChecksum(
        currentProduct,
        workbenchChecksumKey(this.options.appRoot, filePath),
        sha256Base64NoPad(content)
      );
      if (!nextProduct) {
        throw new Error('The editor product metadata has no checksum entry for workbench.html.');
      }
      product = nextProduct;
    }

    const written = await this.writeFiles(
      [
        { filePath, content },
        { filePath: productPath, content: product }
      ],
      () => this.verifyPair(filePath, productPath)
    );
    if (!written) {
      return false;
    }
    return true;
  }

  private cleanPatches(content: string): string {
    return stripWorkbenchPatches(content);
  }

  private async readFile(): Promise<string> {
    await this.recoverCurrentTransaction();
    return fs.promises.readFile(this.getFilePath(), 'utf8');
  }

  private getProductPath(): string {
    return path.join(this.options.appRoot, 'product.json');
  }

  private async readProduct(): Promise<string> {
    await this.recoverCurrentTransaction();
    return fs.promises.readFile(this.getProductPath(), 'utf8');
  }

  private checksumMatches(
    htmlContent: string,
    productJson: string,
    htmlPath: string = this.getFilePath()
  ): boolean {
    const expected = checksumForPath(
      productJson,
      workbenchChecksumKey(this.options.appRoot, htmlPath)
    );
    return expected === sha256Base64NoPad(htmlContent);
  }

  private getBackupPaths(productJson: string): BackupPaths | undefined {
    if (!this.options.globalStoragePath) {
      return undefined;
    }

    const directory = path.join(
      this.options.globalStoragePath,
      'backups',
      backupKey(this.options.appRoot, productJson)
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
    if (workbenchExists || productExists) {
      throw new Error('The background backup is incomplete; refusing to overwrite it.');
    }

    const checksumKey = workbenchChecksumKey(this.options.appRoot, this.getFilePath());
    const expected = checksumForPath(productJson, checksumKey);
    const currentHash = sha256Base64NoPad(currentWorkbench);
    const baseHash = sha256Base64NoPad(baseWorkbench);
    if (expected !== currentHash && expected !== baseHash) {
      throw new Error(
        'The editor workbench already contains an unrecognized modification; restore or reinstall the editor first.'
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
        throw new Error('The editor product metadata has no checksum entry for workbench.html.');
      }
      backupProduct = nextBackupProduct;
    }

    const written = await this.writeFiles(
      [
        { filePath: paths.workbench, content: baseWorkbench },
        { filePath: paths.product, content: backupProduct }
      ],
      async () => this.checksumMatches(baseWorkbench, backupProduct)
    );
    if (!written) {
      throw new Error('The background backup could not be created.');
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
    if (workbench.includes(PATCH_MARKER)) {
      throw new Error('The background backup still contains an extension patch.');
    }
    if (buildIdentity(productJson) !== buildIdentity(product)) {
      throw new Error('The background backup belongs to a different editor build.');
    }
    if (!this.checksumMatches(workbench, product)) {
      throw new Error('The background backup checksum is invalid; refusing to restore it.');
    }
    return { workbench, product };
  }

  private async writeFiles(
    changes: FileChange[],
    verify: () => Promise<boolean>
  ): Promise<boolean> {
    const expectedFilePaths = changes.map(change => change.filePath);
    const journalPath = this.getJournalPath(expectedFilePaths);
    if (!journalPath) {
      throw new Error('Transaction storage is unavailable; refusing to update editor files.');
    }

    const options: FilePairTransactionOptions = {
      journalPath,
      expectedFilePaths,
      requestElevation: this.options.requestElevation,
      writeElevated: changes => this.writeElevated(changes),
      removeElevated: filePaths => this.removeElevated(filePaths),
      verify
    };
    return commitFilePair(changes, options);
  }

  private getJournalPath(filePaths: readonly string[]): string | undefined {
    if (!this.options.globalStoragePath) {
      return undefined;
    }

    const key = createHash('sha256')
      .update(filePaths.map(filePath => path.resolve(filePath)).sort().join('\0'))
      .digest('hex')
      .slice(0, 16);
    return path.join(this.options.globalStoragePath, 'transactions', `${key}.json`);
  }

  private async recoverCurrentTransaction(): Promise<void> {
    const filePath = this.getFilePath();
    const productPath = this.getProductPath();
    const journalPath = this.getJournalPath([filePath, productPath]);
    if (!journalPath) {
      return;
    }

    await recoverFilePairTransaction({
      journalPath,
      expectedFilePaths: [filePath, productPath],
      requestElevation: this.options.requestElevation,
      writeElevated: changes => this.writeElevated(changes),
      removeElevated: filePaths => this.removeElevated(filePaths),
      verify: () => this.verifyPair(filePath, productPath)
    });
  }

  private async verifyPair(filePath: string, productPath: string): Promise<boolean> {
    const [htmlContent, productJson] = await Promise.all([
      fs.promises.readFile(filePath, 'utf8'),
      fs.promises.readFile(productPath, 'utf8')
    ]);
    return this.checksumMatches(htmlContent, productJson, filePath);
  }

  private async writeElevated(changes: FileChange[]): Promise<void> {
    const temporaryDirectory = await fs.promises.mkdtemp(
      path.join(tmpdir(), `custom-background-images-${randomUUID()}-`)
    );
    const temporary: Array<{ tempFile: string; filePath: string }> = [];

    try {
      for (const [index, change] of changes.entries()) {
        const tempFile = path.join(
          temporaryDirectory,
          `${index}${path.extname(change.filePath)}`
        );
        await fs.promises.writeFile(tempFile, change.content, 'utf8');
        temporary.push({ tempFile, filePath: change.filePath });
      }

      const command =
        process.platform === 'win32'
          ? temporary
              .map(
                ({ tempFile, filePath }) =>
                  `copy /Y ${shellQuote(tempFile)} ${shellQuote(filePath)}`
              )
              .join(' && ')
          : temporary
              .map(
                ({ tempFile, filePath }) =>
                  `cp -f ${shellQuote(tempFile)} ${shellQuote(filePath)}`
              )
              .join(' && ');

      await new Promise<void>((resolve, reject) => {
        sudo.exec(command, { name: 'Custom Background Images' }, error => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
      });
    } finally {
      await fs.promises.rm(temporaryDirectory, { recursive: true, force: true });
    }
  }

  private async removeElevated(filePaths: string[]): Promise<void> {
    if (filePaths.length === 0) {
      return;
    }

    const command =
      process.platform === 'win32'
        ? filePaths
            .map(filePath => `del /F /Q ${shellQuote(filePath)}`)
            .join(' && ')
        : filePaths
            .map(filePath => `rm -f ${shellQuote(filePath)}`)
            .join(' && ');

    await new Promise<void>((resolve, reject) => {
      sudo.exec(command, { name: 'Custom Background Images' }, error => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }
}

function shellQuote(value: string): string {
  if (process.platform === 'win32') {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return `'${value.replace(/'/g, "'\\''")}'`;
}
