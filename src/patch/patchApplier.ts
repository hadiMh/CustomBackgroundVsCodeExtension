import * as vscode from 'vscode';

import { ConfigManager } from '../configManager';
import { ImageStorage } from '../imageStorage';
import { CssGenerator } from './cssGenerator';
import { HtmlPatcher, PatchState } from './htmlPatcher';

export class PatchApplier {
  private readonly patcher = new HtmlPatcher();

  constructor(
    private readonly configManager: ConfigManager,
    private readonly imageStorage: ImageStorage
  ) {}

  async apply(): Promise<boolean> {
    if (!this.configManager.isEnabled()) {
      return this.patcher.restore();
    }

    const settings = this.configManager.getSettings();
    const generator = new CssGenerator(this.imageStorage, settings);
    const script = await generator.buildScript();

    if (!script.trim()) {
      return this.patcher.restore();
    }

    return this.patcher.apply(script);
  }

  async disable(): Promise<boolean> {
    return this.patcher.restore();
  }

  async needsReapply(): Promise<boolean> {
    if (!this.configManager.isEnabled()) {
      return false;
    }

    try {
      const state = await this.patcher.getPatchState();
      return state === PatchState.None || state === PatchState.Legacy;
    } catch {
      return false;
    }
  }

  async promptApplyIfNeeded(): Promise<void> {
    try {
      if (!(await this.needsReapply())) {
        return;
      }
    } catch {
      return;
    }

    const choice = await vscode.window.showInformationMessage(
      'Custom Background Images is ready. Apply changes and reload?',
      'Apply and Reload',
      'Later'
    );

    if (choice === 'Apply and Reload') {
      await this.applyAndReload();
    }
  }

  async applyAndReload(): Promise<void> {
    try {
      const ok = await this.apply();
      if (!ok) {
        vscode.window.showErrorMessage(
          'Failed to apply background images. You may need to run Cursor/VS Code with admin privileges.'
        );
        return;
      }

      await vscode.commands.executeCommand('workbench.action.reloadWindow');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`Custom Background Images: ${message}`);
    }
  }
}
