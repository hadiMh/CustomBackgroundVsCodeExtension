import * as vscode from 'vscode';

import { isSafeImageFileName } from './imagePaths';
import { ImageStorage } from './imageStorage';
import {
  BACKGROUND_REGIONS,
  BackgroundRegion,
  BackgroundSettings,
  normalizeRegionConfig,
  normalizeSettings,
  parseRegionPatch
} from './types';

const STORAGE_KEY = 'backgroundSettings';

export class ConfigManager {
  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly imageStorage: ImageStorage
  ) {}

  getSettings(): BackgroundSettings {
    const settings = normalizeSettings(this.context.globalState.get<unknown>(STORAGE_KEY));

    for (const region of BACKGROUND_REGIONS) {
      const imageFile = settings[region].imageFile;
      if (imageFile && (
        !isSafeImageFileName(imageFile) ||
        !this.imageStorage.hasImage(imageFile)
      )) {
        settings[region].imageFile = undefined;
      }
    }

    return settings;
  }

  async updateRegion(
    region: BackgroundRegion,
    patch: Partial<BackgroundSettings[BackgroundRegion]>
  ): Promise<BackgroundSettings> {
    if (!BACKGROUND_REGIONS.includes(region)) {
      throw new Error('Invalid background region.');
    }
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      throw new Error('Invalid region update.');
    }

    const patchRecord = patch as Record<string, unknown>;
    const hasImageFile = Object.prototype.hasOwnProperty.call(patchRecord, 'imageFile');
    const imageFile = patchRecord.imageFile;
    const editablePatch = { ...patchRecord };
    delete editablePatch.imageFile;
    const validatedPatch = parseRegionPatch(editablePatch);

    if (
      hasImageFile &&
      imageFile !== undefined &&
      !isSafeImageFileName(imageFile)
    ) {
      throw new Error('Invalid image file name.');
    }

    const current = this.getSettings();
    const next: BackgroundSettings = {
      ...current,
      [region]: {
        ...normalizeRegionConfig({
          ...current[region],
          ...validatedPatch,
          ...(hasImageFile ? { imageFile } : {})
        })
      }
    };

    await this.context.globalState.update(STORAGE_KEY, next);
    return next;
  }

  isEnabled(): boolean {
    const enabled = vscode.workspace
      .getConfiguration('customBackgroundImages')
      .get<unknown>('enabled', true);
    return typeof enabled === 'boolean' ? enabled : true;
  }
}
