import * as vscode from 'vscode';

import { ConfigManager } from './configManager';
import { ImageStorage } from './imageStorage';
import { BackgroundPanelProvider } from './panel/BackgroundPanelProvider';
import { PatchApplier } from './patch/patchApplier';
import { PreviewPanel } from './preview/PreviewPanel';

let panelProvider: BackgroundPanelProvider | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  const configManager = new ConfigManager(context);
  const imageStorage = new ImageStorage(context);
  const patchApplier = new PatchApplier(configManager, imageStorage);
  const previewPanel = new PreviewPanel(context, configManager, imageStorage);

  await imageStorage.ensureReady();

  panelProvider = new BackgroundPanelProvider(
    context,
    configManager,
    imageStorage,
    patchApplier,
    previewPanel
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      BackgroundPanelProvider.viewType,
      panelProvider
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('customBackgroundImages.apply', async () => {
      await patchApplier.applyAndReload();
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('customBackgroundImages.disable', async () => {
      await patchApplier.disable();
      await vscode.commands.executeCommand('workbench.action.reloadWindow');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('customBackgroundImages.openPanel', async () => {
      await vscode.commands.executeCommand('workbench.view.extension.customBackgroundImages');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('customBackgroundImages.preview', async () => {
      await previewPanel.open();
    })
  );

  setTimeout(() => {
    void patchApplier.promptApplyIfNeeded();
  }, 2500);
}

export function deactivate(): void {
  panelProvider = undefined;
}
