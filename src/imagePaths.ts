import * as path from 'path';

export const SUPPORTED_IMAGE_EXTENSIONS: readonly string[] = [
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.bmp',
  '.svg'
];

const SAFE_IMAGE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export function isSafeImageFileName(value: unknown): value is string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > 255 ||
    value.includes('\0') ||
    value.includes('/') ||
    value.includes('\\') ||
    value.includes('..') ||
    !SAFE_IMAGE_NAME.test(value) ||
    path.posix.isAbsolute(value) ||
    path.win32.isAbsolute(value)
  ) {
    return false;
  }

  return SUPPORTED_IMAGE_EXTENSIONS.includes(path.extname(value).toLowerCase());
}

export function resolveImagePath(imagesDir: string, imageFile: string): string {
  if (!isSafeImageFileName(imageFile)) {
    throw new Error('Invalid image file name.');
  }

  const root = path.resolve(imagesDir);
  const resolved = path.resolve(root, imageFile);
  const relative = path.relative(root, resolved);

  if (
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error('Image path escapes the image storage directory.');
  }

  return resolved;
}
