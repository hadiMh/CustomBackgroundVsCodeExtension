import * as vscode from 'vscode';

import { ConfigManager } from '../configManager';
import { ImageStorage } from '../imageStorage';
import { BackgroundSettings } from '../types';
import { CssGenerator } from './cssGenerator';
import { HtmlPatcher, PATCH_VERSION, PatchState } from './htmlPatcher';

const APPLIED_PATCH_VERSION_KEY = 'appliedPatchVersion';
const APPLIED_SETTINGS_KEY = 'appliedSettingsFingerprint';

function settingsFingerprint(settings: BackgroundSettings): string {
  return JSON.stringify(settings);
}

export class PatchApplier {
  private readonly patcher = new HtmlPatcher();

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly configManager: ConfigManager,
    private readonly imageStorage: ImageStorage
  ) {}

  async apply(): Promise<boolean> {
    if (!this.configManager.isEnabled()) {
      return this.disable();
    }

    const settings = this.configManager.getSettings();
    const generator = new CssGenerator(this.imageStorage, settings);
    const script = await generator.buildScript();

    if (!script.trim()) {
      return this.disable();
    }

    const applied = await this.patcher.apply(script);
    if (applied) {
      await this.context.globalState.update(APPLIED_PATCH_VERSION_KEY, PATCH_VERSION);
      await this.context.globalState.update(APPLIED_SETTINGS_KEY, settingsFingerprint(settings));
    }
    return applied;
  }

  async disable(): Promise<boolean> {
    const restored = await this.patcher.restore();
    if (restored) {
      await this.context.globalState.update(APPLIED_PATCH_VERSION_KEY, undefined);
      await this.context.globalState.update(APPLIED_SETTINGS_KEY, undefined);
    }
    return restored;
  }

  async needsReapply(): Promise<boolean> {
    if (!this.configManager.isEnabled()) {
      return false;
    }

    const settings = this.configManager.getSettings();
    const cachedVersion = this.context.globalState.get<string>(APPLIED_PATCH_VERSION_KEY);
    const appliedFingerprint = this.context.globalState.get<string>(APPLIED_SETTINGS_KEY);
    if (
      cachedVersion === PATCH_VERSION &&
      appliedFingerprint === settingsFingerprint(settings)
    ) {
      return false;
    }

    try {
      const state = await this.patcher.getPatchState();
      if (state === PatchState.Current) {
        await this.context.globalState.update(APPLIED_PATCH_VERSION_KEY, PATCH_VERSION);
        return false;
      }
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
