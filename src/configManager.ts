import * as vscode from 'vscode';

import { BackgroundRegion, BackgroundSettings, createDefaultSettings } from './types';

const STORAGE_KEY = 'backgroundSettings';

export class ConfigManager {
  constructor(private readonly context: vscode.ExtensionContext) {}

  getSettings(): BackgroundSettings {
    const stored = this.context.globalState.get<BackgroundSettings>(STORAGE_KEY);
    if (!stored) {
      return createDefaultSettings();
    }

    return {
      ...createDefaultSettings(),
      ...stored,
      editor: { ...createDefaultSettings().editor, ...stored.editor },
      sidebar: { ...createDefaultSettings().sidebar, ...stored.sidebar },
      panel: { ...createDefaultSettings().panel, ...stored.panel },
      auxiliarybar: { ...createDefaultSettings().auxiliarybar, ...stored.auxiliarybar }
    };
  }

  async updateRegion(
    region: BackgroundRegion,
    patch: Partial<BackgroundSettings[BackgroundRegion]>
  ): Promise<BackgroundSettings> {
    const current = this.getSettings();
    const next: BackgroundSettings = {
      ...current,
      [region]: {
        ...current[region],
        ...patch
      }
    };

    await this.context.globalState.update(STORAGE_KEY, next);
    return next;
  }

  async replaceSettings(settings: BackgroundSettings): Promise<void> {
    await this.context.globalState.update(STORAGE_KEY, settings);
  }

  isEnabled(): boolean {
    return vscode.workspace.getConfiguration('customBackgroundImages').get<boolean>('enabled', true);
  }
}
