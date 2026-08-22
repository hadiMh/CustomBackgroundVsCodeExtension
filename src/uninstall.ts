import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { HtmlPatcher } from './patch/htmlPatcher';
import { PATCH_MARKER } from './patch/stripPatches';
import { resolveWorkbenchHtmlPath } from './patch/vscodePaths';

const EXTENSION_ID = 'HadiHajihosseini.custom-background-images';

interface RestoreCandidate {
  appRoot: string;
  globalStoragePath: string;
  patcher: HtmlPatcher;
}

interface Inspection {
  appRoot: string;
  globalStoragePath: string;
  hasPatch: boolean;
  canRestore: boolean;
}

async function uninstall(): Promise<void> {
  const inspections: Inspection[] = [];
  const candidates = discoverCandidates();

  for (const { appRoot, globalStoragePath } of candidates) {
    const inspection = await inspectCandidate(appRoot, globalStoragePath);
    if (inspection) {
      inspections.push(inspection);
    }
  }

  const validCandidates = candidates.filter(candidate =>
    inspections.some(
      inspection =>
        inspection.appRoot === candidate.appRoot &&
        inspection.globalStoragePath === candidate.globalStoragePath &&
        inspection.canRestore
    )
  );

  if (validCandidates.length > 1) {
    throw new Error(
      'Multiple valid editor installations were found; refusing to restore ambiguously.'
    );
  }

  if (validCandidates.length === 1) {
    const [candidate] = validCandidates;
    if (!candidate) {
      throw new Error('The valid editor installation could not be selected.');
    }
    const restored = await candidate.patcher.restore({ requireBackup: true });
    if (!restored) {
      throw new Error('The editor workbench could not be restored.');
    }
    return;
  }

  if (inspections.some(inspection => inspection.hasPatch)) {
    throw new Error(
      'A background patch was found, but no valid backup could be verified; no files were changed.'
    );
  }
}

function discoverCandidates(): RestoreCandidate[] {
  const appRoots = discoverAppRoots();
  const globalStoragePaths = discoverGlobalStoragePaths();
  const candidates: RestoreCandidate[] = [];
  const seen = new Set<string>();

  for (const appRoot of appRoots) {
    for (const globalStoragePath of globalStoragePaths) {
      const rawKey = `${appRoot}\0${globalStoragePath}`;
      const key = process.platform === 'win32' ? rawKey.toLowerCase() : rawKey;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      candidates.push({
        appRoot,
        globalStoragePath,
        patcher: new HtmlPatcher({
          appRoot,
          globalStoragePath,
          requestElevation: async () => true
        })
      });
    }
  }

  return candidates;
}

async function inspectCandidate(
  appRoot: string,
  globalStoragePath: string
): Promise<Inspection | undefined> {
  try {
    const workbenchPath = resolveWorkbenchHtmlPath(appRoot);
    const workbench = await fs.promises.readFile(workbenchPath, 'utf8');
    const hasPatch = workbench.includes(PATCH_MARKER);
    if (!hasPatch) {
      return {
        appRoot,
        globalStoragePath,
        hasPatch: false,
        canRestore: false
      };
    }

    const patcher = new HtmlPatcher({
      appRoot,
      globalStoragePath,
      requestElevation: async () => true
    });
    return {
      appRoot,
      globalStoragePath,
      hasPatch,
      canRestore: hasPatch && (await patcher.canRestore())
    };
  } catch {
    return undefined;
  }
}

function discoverAppRoots(): string[] {
  const roots = new Set<string>();
  const add = (value: string | undefined): void => {
    if (!value) {
      return;
    }
    for (const candidate of [value, path.join(value, 'resources', 'app')]) {
      roots.add(path.resolve(candidate));
    }
  };

  add(process.env.VSCODE_CWD);
  add(process.env.VSCODE_APP_ROOT);
  add(process.env.VSCODE_PORTABLE);
  add(path.dirname(process.execPath));

  const installationRoots = [
    process.env.LOCALAPPDATA,
    process.env.ProgramFiles,
    process.env.ProgramW6432,
    process.env['ProgramFiles(x86)']
  ].filter((root): root is string => !!root);
  const products = [
    'Microsoft VS Code',
    'Microsoft VS Code Insiders',
    'Cursor'
  ];
  for (const installationRoot of installationRoots) {
    for (const product of products) {
      add(path.join(installationRoot, 'Programs', product));
      add(path.join(installationRoot, product));
    }
  }

  if (process.platform === 'darwin') {
    add('/Applications/Visual Studio Code.app/Contents/Resources/app');
    add('/Applications/Cursor.app/Contents/Resources/app');
  } else if (process.platform === 'linux') {
    add('/usr/share/code');
    add('/usr/share/cursor');
    add(path.join(os.homedir(), '.local', 'share', 'code'));
    add(path.join(os.homedir(), '.local', 'share', 'cursor'));
  }

  return [...roots].filter(root => fs.existsSync(path.join(root, 'product.json')));
}

function discoverGlobalStoragePaths(): string[] {
  const roots = new Set<string>();
  const addUserDataRoot = (root: string | undefined): void => {
    if (!root) {
      return;
    }
    roots.add(path.resolve(root, 'User', 'globalStorage'));
  };
  const addProductDataRoot = (root: string | undefined): void => {
    if (!root) {
      return;
    }
    for (const product of ['Code', 'Code - Insiders', 'Cursor']) {
      addUserDataRoot(path.join(root, product));
    }
  };

  addProductDataRoot(process.env.APPDATA);
  addProductDataRoot(process.env.VSCODE_APPDATA);
  addUserDataRoot(process.env.VSCODE_APPDATA);
  addUserDataRoot(process.env.VSCODE_PORTABLE && path.join(process.env.VSCODE_PORTABLE, 'user-data'));

  const userDataArgument = readArgumentValue('--user-data-dir');
  addUserDataRoot(userDataArgument);

  if (process.env.VSCODE_LOGS) {
    let current = path.resolve(process.env.VSCODE_LOGS);
    for (let index = 0; index < 3; index += 1) {
      addUserDataRoot(current);
      current = path.dirname(current);
    }
  }

  if (process.platform === 'darwin') {
    addUserDataRoot(path.join(os.homedir(), 'Library', 'Application Support', 'Code'));
    addUserDataRoot(path.join(os.homedir(), 'Library', 'Application Support', 'Cursor'));
  } else if (process.platform === 'linux') {
    addUserDataRoot(path.join(os.homedir(), '.config', 'Code'));
    addUserDataRoot(path.join(os.homedir(), '.config', 'Cursor'));
  }

  return [...roots]
    .map(root => path.join(root, EXTENSION_ID))
    .filter(root => fs.existsSync(root));
}

function readArgumentValue(name: string): string | undefined {
  const prefix = `${name}=`;
  const inline = process.argv.find(argument => argument.startsWith(prefix));
  if (inline) {
    return inline.slice(prefix.length);
  }

  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

uninstall().catch(error => {
  console.error(`Custom Background Images uninstall: ${errorMessage(error)}`);
  process.exitCode = 1;
});

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
