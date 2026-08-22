import * as vscode from 'vscode';

import { ConfigManager } from '../configManager';
import { ImageStorage } from '../imageStorage';
import { BackgroundSettings } from '../types';
import { CssGenerator } from './cssGenerator';
import { HtmlPatcher, PATCH_VERSION, PatchState } from './htmlPatcher';

const APPLIED_PATCH_VERSION_KEY = 'appliedPatchVersion';
const APPLIED_SETTINGS_KEY = 'appliedSettingsFingerprint';

function settingsSnapshot(settings: BackgroundSettings): string {
  return JSON.stringify(settings);
}

export class PatchApplier {
  private readonly patcher: HtmlPatcher;
  private operation: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly configManager: ConfigManager,
    private readonly imageStorage: ImageStorage
  ) {
    this.patcher = new HtmlPatcher({
      appRoot: vscode.env.appRoot,
      globalStoragePath: context.globalStorageUri.fsPath,
      requestElevation: async message => {
        const retry = 'Retry with Admin/Sudo';
        const choice = await vscode.window.showErrorMessage(message, retry);
        return choice === retry;
      }
    });
  }

  async apply(): Promise<boolean> {
    return this.enqueue(() => this.applyInternal());
  }

  private async applyInternal(): Promise<boolean> {
    this.assertDesktopHost();

    if (!this.configManager.isEnabled()) {
      return this.disableInternal();
    }

    const settings = this.configManager.getSettings();
    const generator = new CssGenerator(this.imageStorage, settings);
    const script = await generator.buildScript();

    if (!script.trim()) {
      return this.disableInternal();
    }

    const applied = await this.patcher.apply(script);
    if (applied) {
      await this.context.globalState.update(APPLIED_PATCH_VERSION_KEY, PATCH_VERSION);
      await this.context.globalState.update(
        APPLIED_SETTINGS_KEY,
        settingsSnapshot(settings)
      );
      await this.removeUnusedImages(settings);
    }
    return applied;
  }

  async disable(): Promise<boolean> {
    return this.enqueue(() => this.disableInternal());
  }

  runExclusive<T>(operation: () => Promise<T>): Promise<T> {
    return this.enqueue(operation);
  }

  private async disableInternal(): Promise<boolean> {
    this.assertDesktopHost();
    const restored = await this.patcher.restore();
    if (restored) {
      await this.context.globalState.update(APPLIED_PATCH_VERSION_KEY, undefined);
      await this.context.globalState.update(APPLIED_SETTINGS_KEY, undefined);
      await this.removeUnusedImages(this.configManager.getSettings());
    }
    return restored;
  }

  async needsReapply(): Promise<boolean> {
    if (vscode.env.appHost !== 'desktop' || !this.configManager.isEnabled()) {
      return false;
    }

    const settings = this.configManager.getSettings();
    const cachedVersion = this.context.globalState.get<string>(APPLIED_PATCH_VERSION_KEY);
    const appliedFingerprint = this.context.globalState.get<string>(APPLIED_SETTINGS_KEY);

    try {
      const state = await this.patcher.getPatchState();
      if (state === PatchState.None || state === PatchState.Legacy) {
        return true;
      }
      if (!(await this.patcher.hasCurrentChecksum())) {
        return true;
      }
      return (
        cachedVersion !== PATCH_VERSION ||
        appliedFingerprint !== settingsSnapshot(settings)
      );
    } catch (error) {
      console.error('Custom Background Images: could not inspect the current patch.', error);
      return false;
    }
  }

  async promptApplyIfNeeded(): Promise<void> {
    try {
      if (!(await this.needsReapply())) {
        return;
      }
    } catch (error) {
      console.error('Custom Background Images: could not determine whether reapply is needed.', error);
      return;
    }

    const choice = await vscode.window.showInformationMessage(
      'Custom Background Images is ready. Apply changes and restart Cursor?',
      'Apply and Restart',
      'Later'
    );

    if (choice === 'Apply and Restart') {
      await this.applyAndRestart();
    }
  }

  async applyAndRestart(): Promise<void> {
    await this.restartAfter(
      () => this.apply(),
      'Failed to apply background images. You may need to run the editor with admin privileges.'
    );
  }

  async disableAndRestart(): Promise<void> {
    await this.restartAfter(
      () => this.disable(),
      'Failed to disable background images. The editor files were not changed.'
    );
  }

  private async restartAfter(
    operation: () => Promise<boolean>,
    failureMessage: string
  ): Promise<void> {
    try {
      const ok = await operation();
      if (!ok) {
        void vscode.window.showErrorMessage(failureMessage);
        return;
      }

      await vscode.commands.executeCommand('workbench.action.quit');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      void vscode.window.showErrorMessage(`Custom Background Images: ${message}`);
    }
  }

  private async removeUnusedImages(settings: BackgroundSettings): Promise<void> {
    try {
      await this.imageStorage.removeUnusedImages(settings);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      void vscode.window.showWarningMessage(
        `Custom Background Images: unused image cleanup failed: ${message}`
      );
    }
  }

  private assertDesktopHost(): void {
    if (vscode.env.appHost !== 'desktop') {
      throw new Error('Custom Background Images only supports the desktop editor host.');
    }
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.operation.then(operation, operation);
    this.operation = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }
}
