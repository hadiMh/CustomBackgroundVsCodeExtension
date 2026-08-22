import * as vscode from 'vscode';

import { ConfigManager } from './configManager';
import { ImageStorage } from './imageStorage';
import { BackgroundPanelProvider } from './panel/BackgroundPanelProvider';
import { PatchApplier } from './patch/patchApplier';
import { PreviewPanel } from './preview/PreviewPanel';

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const configManager = new ConfigManager(context);
  const imageStorage = new ImageStorage(context);
  const patchApplier = new PatchApplier(context, configManager, imageStorage);
  const previewPanel = new PreviewPanel(context, configManager);

  const panelProvider = new BackgroundPanelProvider(
    context,
    configManager,
    imageStorage,
    patchApplier,
    previewPanel
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      BackgroundPanelProvider.viewType,
      panelProvider,
      { webviewOptions: { retainContextWhenHidden: true } }
    )
  );

  void imageStorage.ensureReady().catch(error => {
    const message = error instanceof Error ? error.message : String(error);
    void vscode.window.showErrorMessage(
      `Custom Background Images: could not prepare image storage: ${message}`
    );
  });

  context.subscriptions.push(
    vscode.commands.registerCommand('customBackgroundImages.apply', async () => {
      await patchApplier.applyAndReload();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('customBackgroundImages.disable', async () => {
      await patchApplier.disableAndReload();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('customBackgroundImages.openPanel', async () => {
      await vscode.commands.executeCommand('workbench.view.extension.customBackgroundImages');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('customBackgroundImages.preview', () => {
      previewPanel.open();
    })
  );

  setTimeout(() => {
    void patchApplier.promptApplyIfNeeded();
  }, 2500);
}
