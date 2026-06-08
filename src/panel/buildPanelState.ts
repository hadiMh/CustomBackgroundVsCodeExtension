import * as vscode from 'vscode';

import { ConfigManager } from '../configManager';
import {
  BACKGROUND_REGIONS,
  BackgroundRegion,
  REGION_LABELS,
  RegionBackgroundConfig
} from '../types';

export interface WebviewRegionState extends RegionBackgroundConfig {
  previewImageUri?: string;
}

export interface PanelStatePayload {
  regions: Record<BackgroundRegion, WebviewRegionState>;
  regionLabels: typeof REGION_LABELS;
}

export function buildRegionState(
  region: BackgroundRegion,
  configManager: ConfigManager,
  webview: vscode.Webview,
  context: vscode.ExtensionContext
): WebviewRegionState {
  const config = configManager.getSettings()[region];
  const previewImageUri = config.imageFile
    ? webview
        .asWebviewUri(vscode.Uri.joinPath(context.globalStorageUri, 'images', config.imageFile))
        .toString()
    : undefined;

  return {
    ...config,
    previewImageUri
  };
}

export function buildPanelState(
  configManager: ConfigManager,
  webview: vscode.Webview,
  context: vscode.ExtensionContext
): PanelStatePayload {
  const regions = {} as Record<BackgroundRegion, WebviewRegionState>;

  for (const region of BACKGROUND_REGIONS) {
    regions[region] = buildRegionState(region, configManager, webview, context);
  }

  return {
    regions,
    regionLabels: REGION_LABELS
  };
}
