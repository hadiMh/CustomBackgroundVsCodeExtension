import { randomBytes } from 'crypto';
import * as vscode from 'vscode';

import { ConfigManager } from '../configManager';
import { ImageStorage } from '../imageStorage';
import { PatchApplier } from '../patch/patchApplier';
import { PreviewPanel } from '../preview/PreviewPanel';
import {
  buildPanelState,
  buildRegionState,
  serializePanelStateForHtml
} from './buildPanelState';
import {
  BackgroundRegion,
  isBackgroundRegion,
  parseRegionPatch,
  REGION_LABELS,
  RegionSettingsPatch
} from '../types';

export class BackgroundPanelProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'customBackgroundImages.settings';

  private view?: vscode.WebviewView;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly configManager: ConfigManager,
    private readonly imageStorage: ImageStorage,
    private readonly patchApplier: PatchApplier,
    private readonly previewPanel: PreviewPanel
  ) {}

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void {
    this.view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        this.context.extensionUri,
        vscode.Uri.file(
          vscode.Uri.joinPath(this.context.globalStorageUri, 'images').fsPath
        )
      ]
    };

    webviewView.webview.html = this.getHtml(webviewView.webview);
    this.pushState();

    webviewView.webview.onDidReceiveMessage(async message => {
      try {
        const data = asMessage(message);
        switch (data.type) {
          case 'ready':
            this.pushState();
            break;
          case 'pickImage':
            await this.pickImage(asRegion(data));
            break;
          case 'clearImage':
            await this.clearImage(asRegion(data));
            break;
          case 'updateRegion':
            await this.updateRegion(asRegion(data), parseRegionPatch(data.patch));
            break;
          case 'preview':
            this.previewPanel.open();
            break;
          case 'apply':
            await this.patchApplier.applyAndRestart();
            break;
          case 'disable':
            await this.patchApplier.disableAndRestart();
            break;
        }
      } catch (error) {
        const text = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(`Custom Background Images: ${text}`);
      }
    });
  }

  private async pickImage(region: BackgroundRegion): Promise<void> {
    const picks = await vscode.window.showOpenDialog({
      canSelectMany: false,
      openLabel: 'Select Background Image',
      filters: {
        Images: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg']
      }
    });

    if (!picks?.length) {
      return;
    }
    const [selected] = picks;
    if (!selected) {
      return;
    }

    let imageFile: string | undefined;
    try {
      await this.patchApplier.runExclusive(async () => {
        imageFile = await this.imageStorage.copyImageFromUserSelection(
          region,
          selected.fsPath
        );
        try {
          await this.configManager.updateRegion(region, {
            imageFile,
            enabled: true
          });
        } catch (error) {
          await this.imageStorage.removeImage(imageFile).catch(() => undefined);
          throw error;
        }

        this.pushRegionState(region);
        void vscode.window.showInformationMessage(
          `Image saved for ${REGION_LABELS[region]}. Open Preview Layout or click Apply & Restart.`
        );
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      void vscode.window.showErrorMessage(message);
    }
  }

  private async clearImage(region: BackgroundRegion): Promise<void> {
    await this.patchApplier.runExclusive(async () => {
      await this.configManager.updateRegion(region, {
        imageFile: undefined,
        enabled: false
      });
      this.pushRegionState(region);
    });
  }

  private async updateRegion(
    region: BackgroundRegion,
    patch: RegionSettingsPatch
  ): Promise<void> {
    await this.patchApplier.runExclusive(async () => {
      await this.configManager.updateRegion(region, patch);

      if (this.previewPanel.isOpen) {
        this.previewPanel.patchRegion(region, patch);
      }
    });
  }

  private pushRegionState(region: BackgroundRegion): void {
    if (!this.view) {
      return;
    }

    const config = buildRegionState(
      region,
      this.configManager,
      this.view.webview,
      this.context
    );

    this.view.webview.postMessage({ type: 'regionUpdate', region, config });

    if (this.previewPanel.isOpen) {
      this.previewPanel.refresh();
    }
  }

  private pushState(): void {
    if (!this.view) {
      return;
    }

    const payload = buildPanelState(
      this.configManager,
      this.view.webview,
      this.context
    );

    this.view.webview.postMessage({ type: 'state', payload });

    if (this.previewPanel.isOpen) {
      this.previewPanel.refresh();
    }
  }

  private getHtml(webview: vscode.Webview): string {
    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'media', 'panel.css')
    );
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'media', 'panel.js')
    );
    const initialState = serializePanelStateForHtml(
      buildPanelState(this.configManager, webview, this.context)
    );

    const nonce = getNonce();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src ${webview.cspSource} 'nonce-${nonce}'; img-src ${webview.cspSource};" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="${styleUri}" />
  <title>Custom Background Images</title>
</head>
<body>
  <div id="panel-content" class="panel-content">
    <header class="page-header">
      <h1>Custom Background Images</h1>
      <p class="subtitle">Pick images for each area. Use Preview Layout to see changes before applying.</p>
      <div class="page-footer">
        <button type="button" class="primary" id="preview">Preview Layout</button>
        <button type="button" class="primary" id="apply">Apply &amp; Restart</button>
        <button type="button" class="secondary" id="disable">Disable &amp; Restart</button>
      </div>
    </header>
    <main class="page-scroll">
      <div id="regions"></div>
    </main>
      <p class="note">Sliders and toggles only save a draft. Preview Layout updates live. Apply &amp; Restart is the only step that patches the real editor.</p>
  </div>
  <script type="application/json" id="initial-state">${initialState}</script>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function asMessage(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Invalid webview message.');
  }
  return value as Record<string, unknown>;
}

function asRegion(message: Record<string, unknown>): BackgroundRegion {
  if (!isBackgroundRegion(message.region)) {
    throw new Error('Invalid background region.');
  }
  return message.region;
}

function getNonce(): string {
  return randomBytes(16).toString('base64url');
}
