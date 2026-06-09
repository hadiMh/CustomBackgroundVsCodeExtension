import * as vscode from 'vscode';

import { buildPanelState, PanelStatePayload, WebviewRegionState } from '../panel/buildPanelState';
import { BackgroundRegion, RegionBackgroundConfig } from '../types';
import { ConfigManager } from '../configManager';
import { ImageStorage } from '../imageStorage';

export class PreviewPanel {
  private panel?: vscode.WebviewPanel;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly configManager: ConfigManager,
    private readonly imageStorage: ImageStorage
  ) {}

  get isOpen(): boolean {
    return !!this.panel;
  }

  async open(): Promise<void> {
    if (this.panel) {
      this.panel.reveal(vscode.ViewColumn.One, true);
      await this.refresh();
      return;
    }

    this.panel = vscode.window.createWebviewPanel(
      'customBackgroundImages.preview',
      'Background Preview',
      { viewColumn: vscode.ViewColumn.One, preserveFocus: false },
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          this.context.extensionUri,
          this.context.globalStorageUri,
          vscode.Uri.joinPath(this.context.globalStorageUri, 'images')
        ]
      }
    );

    this.panel.iconPath = vscode.Uri.joinPath(this.context.extensionUri, 'media', 'icon.png');
    this.panel.webview.html = this.getHtml(this.panel.webview);

    this.panel.webview.onDidReceiveMessage(async message => {
      if (message.type === 'ready') {
        this.refresh();
      }
    });

    this.panel.onDidDispose(() => {
      this.panel = undefined;
    });
  }

  refresh(): void {
    if (!this.panel) {
      return;
    }

    const payload = buildPanelState(
      this.configManager,
      this.panel.webview,
      this.context
    );
    this.refreshWithPayload(payload);
  }

  refreshWithPayload(payload: PanelStatePayload): void {
    if (!this.panel) {
      return;
    }

    this.panel.webview.postMessage({ type: 'state', payload });
  }

  patchRegion(region: BackgroundRegion, patch: Partial<RegionBackgroundConfig>): void {
    if (!this.panel) {
      return;
    }

    this.panel.webview.postMessage({ type: 'regionPatch', region, patch });
  }

  updateRegionState(region: BackgroundRegion, config: WebviewRegionState): void {
    if (!this.panel) {
      return;
    }

    this.panel.webview.postMessage({ type: 'regionUpdate', region, config });
  }

  private getHtml(webview: vscode.Webview): string {
    const styleUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'media', 'preview.css')
    );
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'media', 'preview.js')
    );
    const nonce = getNonce();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src ${webview.cspSource} 'nonce-${nonce}'; img-src ${webview.cspSource} data:;" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="${styleUri}" />
  <title>Background Preview</title>
</head>
<body>
  <header class="preview-toolbar">
    <h1>Layout Preview</h1>
    <p>Live preview of your background settings. Adjust options in the sidebar, then Apply &amp; Reload when ready.</p>
  </header>
  <div class="workbench" id="workbench">
    <div class="sim-region sim-activity" data-region="activity">
      <div class="sim-region__content">
        <span class="sim-icon active"></span>
        <span class="sim-icon"></span>
        <span class="sim-icon"></span>
        <span class="sim-icon"></span>
      </div>
    </div>
    <div class="sim-region sim-sidebar" data-region="sidebar">
      <div class="sim-region__bg"></div>
      <div class="sim-region__content">
        <div class="sim-sidebar-title">Explorer</div>
        <div class="sim-tree-item">src</div>
        <div class="sim-tree-item indent">extension.ts</div>
        <div class="sim-tree-item indent">panel.js</div>
        <div class="sim-tree-item">media</div>
      </div>
    </div>
    <div class="sim-region sim-editor" data-region="editor">
      <div class="sim-region__bg"></div>
      <div class="sim-region__content">
        <div class="sim-tabs"><span class="sim-tab active">preview.ts</span></div>
        <pre class="sim-code"><code>function greet(name: string) {
  return \`Hello, \${name}!\`;
}

greet('world');</code></pre>
      </div>
    </div>
    <div class="sim-region sim-agent" data-region="auxiliarybar">
      <div class="sim-region__bg"></div>
      <div class="sim-region__content">
        <div class="sim-agent-title">Agent</div>
        <div class="sim-chat-bubble user">How does this look?</div>
        <div class="sim-chat-bubble agent">Background preview is live.</div>
        <div class="sim-chat-input">Ask anything…</div>
      </div>
    </div>
    <div class="sim-region sim-panel" data-region="panel">
      <div class="sim-region__bg"></div>
      <div class="sim-region__content">
        <div class="sim-panel-tabs"><span class="active">Terminal</span><span>Problems</span><span>Output</span></div>
        <pre class="sim-terminal">$ npm run compile
✓ compiled successfully</pre>
      </div>
    </div>
  </div>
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
