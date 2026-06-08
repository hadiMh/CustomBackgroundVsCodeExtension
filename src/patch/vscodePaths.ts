import * as fs from 'fs';
import * as path from 'path';

import * as vscode from 'vscode';

function getBaseDir(): string {
  const mainFilename = require.main?.filename;
  if (mainFilename) {
    return path.dirname(mainFilename);
  }
  return path.join(vscode.env.appRoot, 'out');
}

const DESKTOP_CANDIDATES = [
  'vs/code/electron-sandbox/workbench/workbench.html',
  'vs/code/electron-browser/workbench/workbench.html',
  'vs/code/electron-utility/workbench/workbench.html'
];

const WEB_CANDIDATES = ['vs/code/browser/workbench/workbench.html'];

function findExistingPath(base: string, candidates: string[]): string | undefined {
  for (const relative of candidates) {
    const absolute = path.join(base, relative);
    if (fs.existsSync(absolute)) {
      return absolute;
    }
  }
  return undefined;
}

export function resolveWorkbenchHtmlPath(): string {
  const base = getBaseDir();
  const isDesktop = vscode.env.appHost === 'desktop';
  const candidates = isDesktop ? DESKTOP_CANDIDATES : WEB_CANDIDATES;

  const resolved = findExistingPath(base, candidates);
  if (resolved) {
    return resolved;
  }

  const tried = candidates.map(c => path.join(base, c)).join('\n  - ');
  throw new Error(
    `Could not find workbench.html. Tried:\n  - ${tried}\n\nThis editor build may not support workbench patching.`
  );
}

export const vscodePaths = {
  get base(): string {
    return getBaseDir();
  },
  get workbenchHtmlPath(): string {
    return resolveWorkbenchHtmlPath();
  }
};
