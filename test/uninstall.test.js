const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');

const { backupKey } = require('../out/patch/htmlPatcher');
const {
  sha256Base64NoPad,
  withUpdatedChecksum,
  workbenchChecksumKey
} = require('../out/patch/checksum');
const { PATCH_MARKER } = require('../out/patch/stripPatches');

async function createEditorFixture(version = '1.0.2') {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'custom-background-uninstall-'));
  const appRoot = path.join(root, 'resources', 'app');
  const workbenchPath = path.join(
    appRoot,
    'out',
    'vs',
    'code',
    'electron-sandbox',
    'workbench',
    'workbench.html'
  );
  const productPath = path.join(appRoot, 'product.json');
  const globalStoragePath = path.join(
    root,
    'Cursor',
    'User',
    'globalStorage',
    'HadiHajihosseini.custom-background-images'
  );
  const logsPath = path.join(root, 'Cursor', 'logs', 'session');
  const baseWorkbench = '<html><head></head><body></body></html>';
  const checksumKey = workbenchChecksumKey(appRoot, workbenchPath);
  const baseProduct = JSON.stringify({
    version: '1.0.0',
    commit: 'fixture',
    checksums: { [checksumKey]: sha256Base64NoPad(baseWorkbench) }
  });
  const marker = `${PATCH_MARKER}@${version}`;
  const patchedWorkbench = baseWorkbench.replace(
    '</body>',
    `<!-- ${marker} -->\n<script>PATCH</script>\n<!-- /${marker} -->\n</body>`
  );
  const patchedProduct = withUpdatedChecksum(
    baseProduct,
    checksumKey,
    sha256Base64NoPad(patchedWorkbench)
  );
  if (!patchedProduct) {
    throw new Error('Could not build the fixture product metadata.');
  }

  const backupDirectory = path.join(
    globalStoragePath,
    'backups',
    backupKey(appRoot, patchedProduct)
  );
  await fs.mkdir(path.dirname(workbenchPath), { recursive: true });
  await fs.mkdir(backupDirectory, { recursive: true });
  await fs.writeFile(workbenchPath, patchedWorkbench);
  await fs.writeFile(productPath, patchedProduct);
  await fs.writeFile(path.join(backupDirectory, 'workbench.html'), baseWorkbench);
  await fs.writeFile(path.join(backupDirectory, 'product.json'), baseProduct);

  return {
    root,
    appRoot,
    workbenchPath,
    productPath,
    globalStoragePath,
    logsPath,
    baseWorkbench,
    baseProduct,
    patchedWorkbench,
    patchedProduct
  };
}

function runUninstall(fixture) {
  const env = { ...process.env };
  delete env.VSCODE_APP_ROOT;
  delete env.VSCODE_PORTABLE;
  delete env.VSCODE_APPDATA;
  env.VSCODE_CWD = fixture.appRoot;
  env.VSCODE_LOGS = fixture.logsPath;

  return spawnSync(
    process.execPath,
    [path.resolve(__dirname, '..', 'out', 'uninstall.js')],
    { env, encoding: 'utf8', timeout: 30_000 }
  );
}

test('restores a legacy patch from the standalone uninstall process', async () => {
  const fixture = await createEditorFixture();
  try {
    const result = runUninstall(fixture);
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    assert.equal(await fs.readFile(fixture.workbenchPath, 'utf8'), fixture.baseWorkbench);
    assert.equal(await fs.readFile(fixture.productPath, 'utf8'), fixture.baseProduct);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('fails closed when the standalone backup is incomplete', async () => {
  const fixture = await createEditorFixture();
  try {
    await fs.rm(path.join(fixture.globalStoragePath, 'backups'), {
      recursive: true,
      force: true
    });
    const result = runUninstall(fixture);

    assert.notEqual(result.status, 0);
    assert.equal(
      await fs.readFile(fixture.workbenchPath, 'utf8'),
      fixture.patchedWorkbench
    );
    assert.equal(await fs.readFile(fixture.productPath, 'utf8'), fixture.patchedProduct);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('does not choose between multiple valid standalone candidates', async () => {
  const fixture = await createEditorFixture();
  try {
    const secondStoragePath = path.join(
      fixture.root,
      'Cursor',
      'logs',
      'User',
      'globalStorage',
      'HadiHajihosseini.custom-background-images'
    );
    await fs.cp(fixture.globalStoragePath, secondStoragePath, { recursive: true });

    const result = runUninstall(fixture);
    assert.notEqual(result.status, 0);
    assert.equal(
      await fs.readFile(fixture.workbenchPath, 'utf8'),
      fixture.patchedWorkbench
    );
    assert.equal(await fs.readFile(fixture.productPath, 'utf8'), fixture.patchedProduct);
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});
