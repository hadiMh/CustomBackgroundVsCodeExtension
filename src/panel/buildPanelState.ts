import * as vscode from 'vscode';

import { ConfigManager } from '../configManager';
import { resolveImagePath } from '../imagePaths';
import {
  BACKGROUND_REGIONS,
  BackgroundRegion,
  REGION_LABELS,
  RegionBackgroundConfig
} from '../types';

export interface WebviewRegionState extends RegionBackgroundConfig {
  previewImageUri: string | undefined;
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
  const imagesDir = vscode.Uri.joinPath(context.globalStorageUri, 'images');
  const previewImageUri = config.imageFile
    ? webview
        .asWebviewUri(
          vscode.Uri.file(resolveImagePath(imagesDir.fsPath, config.imageFile))
        )
        .toString()
    : undefined;

  return {
    ...config,
    previewImageUri
  };
}

export function serializePanelStateForHtml(data: PanelStatePayload): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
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
