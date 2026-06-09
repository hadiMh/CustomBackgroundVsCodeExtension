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
import { BackgroundRegion, REGION_LABELS, RegionBackgroundConfig } from '../types';

export class BackgroundPanelProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'customBackgroundImages.settings';

  private view?: vscode.WebviewView;
  private webview?: vscode.Webview;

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
    this.webview = webviewView.webview;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        this.context.extensionUri,
        this.context.globalStorageUri,
        vscode.Uri.joinPath(this.context.globalStorageUri, 'images')
      ]
    };

    webviewView.webview.html = this.getHtml(webviewView.webview);
    this.pushState();

    webviewView.webview.onDidReceiveMessage(async message => {
      try {
        switch (message.type) {
          case 'ready':
            this.pushState();
            break;
          case 'pickImage':
            await this.pickImage(message.region as BackgroundRegion);
            break;
          case 'clearImage':
            await this.clearImage(message.region as BackgroundRegion);
            break;
          case 'updateRegion':
            await this.updateRegion(message.region as BackgroundRegion, message.patch ?? {});
            break;
          case 'preview':
            await this.previewPanel.open();
            break;
          case 'apply':
            await this.patchApplier.applyAndReload();
            break;
          case 'disable':
            await this.patchApplier.disable();
            await vscode.commands.executeCommand('workbench.action.reloadWindow');
            break;
        }
      } catch (error) {
        const text = error instanceof Error ? error.message : String(error);
        void vscode.window.showErrorMessage(`Custom Background Images: ${text}`);
      }
    });
  }

  refresh(): void {
    this.pushState();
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

    try {
      const current = this.configManager.getSettings()[region];
      if (current.imageFile) {
        await this.imageStorage.removeImage(current.imageFile);
      }

      const imageFile = await this.imageStorage.copyImageFromUserSelection(region, picks[0].fsPath);
      await this.configManager.updateRegion(region, {
        imageFile,
        enabled: true,
        size: 'cover',
        position: 'center'
      });

      this.pushRegionState(region);
      vscode.window.showInformationMessage(
        `Image saved for ${REGION_LABELS[region]}. Open Preview Layout or click Apply & Reload.`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(message);
    }
  }

  private async clearImage(region: BackgroundRegion): Promise<void> {
    const current = this.configManager.getSettings()[region];
    await this.imageStorage.removeImage(current.imageFile);
    await this.configManager.updateRegion(region, {
      imageFile: undefined,
      enabled: false
    });
    this.pushRegionState(region);
    await this.syncWorkbenchPatchAndReload();
  }

  private async updateRegion(
    region: BackgroundRegion,
    patch: Partial<RegionBackgroundConfig>
  ): Promise<void> {
    await this.configManager.updateRegion(region, patch);

    if (this.previewPanel.isOpen) {
      this.previewPanel.patchRegion(region, patch);
    }

    if (patch.enabled === false || patch.imageFile === undefined) {
      await this.syncWorkbenchPatchAndReload();
    }
  }

  private async syncWorkbenchPatchAndReload(): Promise<void> {
    await this.patchApplier.applyAndReload();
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
      this.previewPanel.updateRegionState(region, config);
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
      this.previewPanel.refreshWithPayload(payload);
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
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src ${webview.cspSource} 'nonce-${nonce}'; img-src ${webview.cspSource} data:;" />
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
        <button type="button" class="primary" id="apply">Apply &amp; Reload</button>
        <button type="button" class="secondary" id="disable">Disable &amp; Reload</button>
      </div>
    </header>
    <main class="page-scroll">
      <div id="regions"></div>
    </main>
    <p class="note">Preview updates live as you change settings. Apply &amp; Reload patches the real editor (requires one reload).</p>
  </div>
  <script type="application/json" id="initial-state">${initialState}</script>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }
}

function getNonce(): string {
  let text = '';
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}
