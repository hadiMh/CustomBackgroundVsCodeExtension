import { createHash } from 'crypto';
import * as path from 'path';

export function sha256Base64NoPad(content: string | Buffer): string {
  return createHash('sha256').update(content).digest('base64').replace(/=+$/, '');
}

export function workbenchChecksumKey(appRoot: string, workbenchHtmlPath: string): string {
  return path.relative(path.join(appRoot, 'out'), workbenchHtmlPath).replace(/\\/g, '/');
}

export function checksumForPath(productJson: string, relativePath: string): string | undefined {
  try {
    const product = JSON.parse(productJson) as {
      checksums?: Record<string, unknown>;
    };
    const checksum = product.checksums?.[relativePath];
    return typeof checksum === 'string' ? checksum : undefined;
  } catch {
    return undefined;
  }
}

export function withUpdatedChecksum(
  productJson: string,
  relativePath: string,
  checksum: string
): string | undefined {
  const escaped = relativePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`("${escaped}":\\s*")[^"]*"`);
  if (!re.test(productJson)) {
    return undefined;
  }
  return productJson.replace(re, `$1${checksum}"`);
}
