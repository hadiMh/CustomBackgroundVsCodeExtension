import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { pathToFileURL } from 'url';

import * as vscode from 'vscode';

import { BackgroundRegion } from './types';

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg']);

export class ImageStorage {
  private readonly imagesDir: string;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.imagesDir = path.join(context.globalStorageUri.fsPath, 'images');
  }

  async ensureReady(): Promise<void> {
    await fs.promises.mkdir(this.imagesDir, { recursive: true });
  }

  getImagesDir(): string {
    return this.imagesDir;
  }

  getAbsolutePath(imageFile: string): string {
    return path.join(this.imagesDir, imageFile);
  }

  toVscodeFileUrl(absolutePath: string): string {
    const fileUrl = pathToFileURL(absolutePath).href;
    return vscode.Uri.parse(fileUrl.replace('file://', 'vscode-file://vscode-app')).toString();
  }

  async copyImageFromUserSelection(
    region: BackgroundRegion,
    sourcePath: string
  ): Promise<string> {
    await this.ensureReady();

    const ext = path.extname(sourcePath).toLowerCase();
    if (!IMAGE_EXTENSIONS.has(ext)) {
      throw new Error(`Unsupported image type: ${ext || 'unknown'}`);
    }

    const hash = crypto.createHash('md5').update(sourcePath).digest('hex').slice(0, 8);
    const fileName = `${region}-${Date.now()}-${hash}${ext}`;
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
    } catch {
      // File may already be gone.
    }
  }

  async getImageDataUri(imageFile: string): Promise<string | undefined> {
    const absolutePath = this.getAbsolutePath(imageFile);
    try {
      const buffer = await fs.promises.readFile(absolutePath);
      const ext = path.extname(imageFile).slice(1).toLowerCase() || 'png';
      const mime = ext === 'svg' ? 'image/svg+xml' : `image/${ext === 'jpg' ? 'jpeg' : ext}`;
      return `data:${mime};base64,${buffer.toString('base64')}`;
    } catch {
      return undefined;
    }
  }
}
