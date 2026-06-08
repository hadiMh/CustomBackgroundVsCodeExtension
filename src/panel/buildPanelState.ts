import { ConfigManager } from '../configManager';
import { ImageStorage } from '../imageStorage';
import {
  BACKGROUND_REGIONS,
  BackgroundRegion,
  REGION_LABELS,
  RegionBackgroundConfig
} from '../types';

export interface WebviewRegionState extends RegionBackgroundConfig {
  previewDataUri?: string;
}

export interface PanelStatePayload {
  regions: Record<BackgroundRegion, WebviewRegionState>;
  regionLabels: typeof REGION_LABELS;
}

export async function buildRegionState(
  region: BackgroundRegion,
  configManager: ConfigManager,
  imageStorage: ImageStorage
): Promise<WebviewRegionState> {
  const config = configManager.getSettings()[region];
  const previewDataUri = config.imageFile
    ? await imageStorage.getImageDataUri(config.imageFile)
    : undefined;

  return {
    ...config,
    previewDataUri
  };
}

export async function buildPanelState(
  configManager: ConfigManager,
  imageStorage: ImageStorage
): Promise<PanelStatePayload> {
  const regions = {} as Record<BackgroundRegion, WebviewRegionState>;

  for (const region of BACKGROUND_REGIONS) {
    regions[region] = await buildRegionState(region, configManager, imageStorage);
  }

  return {
    regions,
    regionLabels: REGION_LABELS
  };
}
