import { randomUUID } from 'crypto';
import * as fs from 'fs';
import { constants as fsConstants } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';

import sudo from '@vscode/sudo-prompt';
import * as vscode from 'vscode';

import { resolveWorkbenchHtmlPath } from './vscodePaths';

export const PATCH_MARKER = 'custom-background-images';
export const PATCH_VERSION = '1.0.1';

export enum PatchState {
  None = 'none',
  Legacy = 'legacy',
  Current = 'current'
}

function withIife(source: string): string {
  return `;(function(){${source}})();`;
}

export class HtmlPatcher {
  private filePath?: string;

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

    let content = this.cleanPatches(await this.readFile());
    content = content.replace(/(script-src)/, `$1 'unsafe-inline'`);
    content = content.replace('</body>', `${patchBlock}\n</body>`);

    return this.writeFile(content);
  }

  async restore(): Promise<boolean> {
    const content = this.cleanPatches(await this.readFile());
    return this.writeFile(content);
  }

  private cleanPatches(content: string): string {
    content = content.replace(/(script-src) 'unsafe-inline'/, '$1');
    content = content.replace(
      new RegExp(`<!-- ${PATCH_MARKER}[^>]* -->[\\s\\S]*?<!-- /${PATCH_MARKER} -->\\n?`, 'g'),
      ''
    );
    return content;
  }

  private async readFile(): Promise<string> {
    return fs.promises.readFile(this.getFilePath(), 'utf8');
  }

  private async writeFile(content: string): Promise<boolean> {
    const filePath = this.getFilePath();
    try {
      if (fs.existsSync(filePath)) {
        await fs.promises.access(filePath, fsConstants.W_OK);
      }
      await fs.promises.writeFile(filePath, content, 'utf8');
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const retry = 'Retry with Admin/Sudo';
      const choice = await vscode.window.showErrorMessage(message, retry);
      if (choice !== retry) {
        return false;
      }

      const tempFile = path.join(tmpdir(), `custom-background-images-${randomUUID()}.html`);
      await fs.promises.writeFile(tempFile, content, 'utf8');

      try {
        const moveCmd =
          process.platform === 'win32'
            ? `move /Y "${tempFile}" "${filePath}"`
            : `mv -f "${tempFile}" "${filePath}"`;

        await new Promise<void>((resolve, reject) => {
          sudo.exec(moveCmd, { name: 'Custom Background Images' }, err => {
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
        await fs.promises.rm(tempFile, { force: true });
      }
    }
  }
}
