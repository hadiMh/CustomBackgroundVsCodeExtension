import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { pathToFileURL } from 'url';

import * as vscode from 'vscode';

import { resolveImagePath, SUPPORTED_IMAGE_EXTENSIONS, isSafeImageFileName } from './imagePaths';
import { BACKGROUND_REGIONS, BackgroundRegion, BackgroundSettings } from './types';

export class ImageStorage {
  private readonly imagesDir: string;

  constructor(context: vscode.ExtensionContext) {
    this.imagesDir = path.join(context.globalStorageUri.fsPath, 'images');
  }

  async ensureReady(): Promise<void> {
    await fs.promises.mkdir(this.imagesDir, { recursive: true });
  }

  getAbsolutePath(imageFile: string): string {
    return resolveImagePath(this.imagesDir, imageFile);
  }

  hasImage(imageFile?: string): boolean {
    if (!imageFile || !isSafeImageFileName(imageFile)) {
      return false;
    }

    try {
      return fs.statSync(this.getAbsolutePath(imageFile)).isFile();
    } catch {
      return false;
    }
  }

  toVscodeFileUrl(imageFile: string): string {
    const fileUrl = pathToFileURL(this.getAbsolutePath(imageFile)).href;
    return vscode.Uri.parse(fileUrl.replace('file://', 'vscode-file://vscode-app')).toString();
  }

  async copyImageFromUserSelection(
    region: BackgroundRegion,
    sourcePath: string
  ): Promise<string> {
    await this.ensureReady();

    if (!BACKGROUND_REGIONS.includes(region)) {
      throw new Error('Invalid background region.');
    }

    const ext = path.extname(sourcePath).toLowerCase();
    if (!SUPPORTED_IMAGE_EXTENSIONS.includes(ext)) {
      throw new Error(`Unsupported image type: ${ext || 'unknown'}`);
    }

    const fileName = `${region}-${randomUUID()}${ext}`;
    const destPath = path.join(this.imagesDir, fileName);

    await fs.promises.copyFile(sourcePath, destPath);
    return fileName;
  }

  async removeImage(imageFile?: string): Promise<void> {
    if (!imageFile) {
      return;
    }

    const absolutePath = this.getAbsolutePath(imageFile);
    try {
      await fs.promises.unlink(absolutePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return;
      }
      throw error;
    }
  }

  async removeUnusedImages(settings: BackgroundSettings): Promise<void> {
    await this.ensureReady();

    const referenced = new Set(
      BACKGROUND_REGIONS
        .map(region => settings[region].imageFile)
        .filter((imageFile): imageFile is string => isSafeImageFileName(imageFile))
    );

    const entries = await fs.promises.readdir(this.imagesDir, { withFileTypes: true });
    await Promise.all(
      entries
        .filter(entry => entry.isFile() && isSafeImageFileName(entry.name))
        .filter(entry => !referenced.has(entry.name))
        .map(entry => this.removeImage(entry.name))
    );
  }
}
