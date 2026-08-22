const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');

const {
  normalizeSettings,
  parseRegionPatch
} = require('../out/types');
const {
  isSafeImageFileName,
  resolveImagePath
} = require('../out/imagePaths');
const {
  checksumForPath,
  sha256Base64NoPad,
  withUpdatedChecksum,
  workbenchChecksumKey
} = require('../out/patch/checksum');
const {
  PATCH_MARKER,
  PATCH_VERSION,
  stripWorkbenchPatches
} = require('../out/patch/stripPatches');

test('normalizes malformed persisted settings to known regions and ranges', () => {
  const settings = normalizeSettings({
    editor: {
      enabled: 'yes',
      opacity: 4,
      blur: -3,
      brightness: 9,
      grayscale: Number.NaN,
      size: 'invalid',
      position: '10px'
    },
    unexpected: {
      enabled: true
    }
  });

  assert.equal(settings.editor.enabled, false);
  assert.equal(settings.editor.opacity, 1);
  assert.equal(settings.editor.blur, 0);
  assert.equal(settings.editor.brightness, 2);
  assert.equal(settings.editor.grayscale, 0);
  assert.equal(settings.editor.size, 'cover');
  assert.equal(settings.editor.position, 'center');
  assert.equal(settings.unexpected, undefined);
});

test('accepts only supported region patch fields and values', () => {
  assert.deepEqual(parseRegionPatch({
    enabled: true,
    opacity: 0.5,
    size: 'contain',
    position: 'bottom right'
  }), {
    enabled: true,
    opacity: 0.5,
    size: 'contain',
    position: 'bottom right'
  });

  assert.throws(
    () => parseRegionPatch({ imageFile: 'outside.png' }),
    /Unsupported region setting/
  );
  assert.throws(
    () => parseRegionPatch({ opacity: 2 }),
    /Invalid opacity value/
  );
  assert.throws(
    () => parseRegionPatch({ position: '10px' }),
    /Invalid position value/
  );
});

test('rejects image paths outside the managed image directory', () => {
  assert.equal(isSafeImageFileName('editor-123.png'), true);
  assert.equal(isSafeImageFileName('../outside.png'), false);
  assert.equal(isSafeImageFileName('C:\\outside.png'), false);
  assert.equal(isSafeImageFileName('editor/background.png'), false);
  assert.equal(isSafeImageFileName('editor-123.exe'), false);

  const imagesDir = path.join('tmp', 'images');
  assert.equal(
    resolveImagePath(imagesDir, 'sidebar-123.webp'),
    path.resolve(imagesDir, 'sidebar-123.webp')
  );
  assert.throws(
    () => resolveImagePath(imagesDir, '..-outside.png'),
    /Invalid image file name/
  );
});

test('strips stacked patches and updates only the matching checksum', () => {
  const block = version =>
    `<!-- ${PATCH_MARKER}@${version} -->\n<script>PATCH</script>\n<!-- /${PATCH_MARKER}@${version} -->\n`;
  const content = `head\n${block('1.0.2')}${block(PATCH_VERSION)}</body>`;
  const stripped = stripWorkbenchPatches(content);

  assert.equal(stripped.includes('PATCH'), false);
  assert.equal(stripped.includes('</body>'), true);
  assert.equal(stripWorkbenchPatches("script-src 'unsafe-inline'").includes("'unsafe-inline'"), false);
  assert.equal(sha256Base64NoPad(''), '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU');

  const appRoot = path.join('C:', 'Editor', 'resources', 'app');
  const htmlPath = path.join(
    appRoot,
    'out',
    'vs',
    'code',
    'electron-sandbox',
    'workbench',
    'workbench.html'
  );
  const key = workbenchChecksumKey(appRoot, htmlPath);
  const product = JSON.stringify({ checksums: { [key]: 'OLDHASH' } });
  const updated = withUpdatedChecksum(product, key, 'NEWHASH');

  assert.equal(checksumForPath(product, key), 'OLDHASH');
  assert.ok(updated.includes('"NEWHASH"'));
  assert.equal(updated.includes('OLDHASH'), false);
  assert.equal(withUpdatedChecksum(product, 'missing.html', 'X'), undefined);
});
