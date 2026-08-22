import * as fs from 'fs';
import * as path from 'path';

export const DESKTOP_WORKBENCH_CANDIDATES = [
  'vs/code/electron-sandbox/workbench/workbench.html',
  'vs/code/electron-browser/workbench/workbench.html',
  'vs/code/electron-utility/workbench/workbench.html'
];

function findExistingPath(base: string, candidates: string[]): string | undefined {
  for (const relative of candidates) {
    const absolute = path.join(base, relative);
    if (fs.existsSync(absolute)) {
      return absolute;
    }
  }
  return undefined;
}

export function resolveWorkbenchHtmlPath(appRoot: string): string {
  const base = path.resolve(appRoot, 'out');
  const resolved = findExistingPath(base, DESKTOP_WORKBENCH_CANDIDATES);
  if (resolved) {
    return resolved;
  }

  const tried = DESKTOP_WORKBENCH_CANDIDATES.map(c => path.join(base, c)).join('\n  - ');
  throw new Error(
    `Could not find workbench.html. Tried:\n  - ${tried}\n\nThis editor build may not support workbench patching.`
  );
}
