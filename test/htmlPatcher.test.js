const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  HtmlPatcher,
  PATCH_MARKER,
  PATCH_VERSION
} = require('../out/patch/htmlPatcher');
const {
  checksumForPath,
  sha256Base64NoPad,
  workbenchChecksumKey
} = require('../out/patch/checksum');

async function createFixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'custom-background-patcher-'));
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
  const globalStoragePath = path.join(root, 'global-storage');
  const workbench = '<html><head><meta http-equiv="Content-Security-Policy" content="script-src"></head><body></body></html>';
  const checksumKey = workbenchChecksumKey(appRoot, workbenchPath);
  const product = JSON.stringify({
    version: '1.0.0',
    commit: 'fixture',
    checksums: { [checksumKey]: sha256Base64NoPad(workbench) }
  });

  await fs.mkdir(path.dirname(workbenchPath), { recursive: true });
  await fs.writeFile(workbenchPath, workbench);
  await fs.writeFile(productPath, product);

  return {
    root,
    appRoot,
    workbenchPath,
    productPath,
    globalStoragePath,
    workbench,
    product,
    patcher: new HtmlPatcher({
      appRoot,
      globalStoragePath,
      requestElevation: async () => false
    })
  };
}

test('applies and restores a patch while preserving current product metadata', async () => {
  const fixture = await createFixture();
  try {
    assert.equal(await fixture.patcher.apply('const patchWasApplied = true;'), true);

    const patchedWorkbench = await fs.readFile(fixture.workbenchPath, 'utf8');
    const patchedProduct = await fs.readFile(fixture.productPath, 'utf8');
    assert.match(patchedWorkbench, new RegExp(`${PATCH_MARKER}@${PATCH_VERSION}`));
    assert.equal(
      checksumForPath(
        patchedProduct,
        workbenchChecksumKey(fixture.appRoot, fixture.workbenchPath)
      ),
      sha256Base64NoPad(patchedWorkbench)
    );

    const currentProduct = JSON.parse(patchedProduct);
    currentProduct.additionalMetadata = 'keep me';
    await fs.writeFile(fixture.productPath, JSON.stringify(currentProduct));

    assert.equal(await fixture.patcher.restore(), true);
    assert.equal(
      await fs.readFile(fixture.workbenchPath, 'utf8'),
      fixture.workbench
    );

    const restoredProduct = JSON.parse(await fs.readFile(fixture.productPath, 'utf8'));
    assert.equal(restoredProduct.additionalMetadata, 'keep me');
    assert.equal(
      restoredProduct.checksums[
        workbenchChecksumKey(fixture.appRoot, fixture.workbenchPath)
      ],
      sha256Base64NoPad(fixture.workbench)
    );
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

test('refuses to restore an unrecognized workbench modification', async () => {
  const fixture = await createFixture();
  try {
    await fs.writeFile(fixture.workbenchPath, 'unrecognized modification');

    await assert.rejects(
      fixture.patcher.restore(),
      /unrecognized modification/
    );
    assert.equal(
      await fs.readFile(fixture.workbenchPath, 'utf8'),
      'unrecognized modification'
    );
  } finally {
    await fs.rm(fixture.root, { recursive: true, force: true });
  }
});

