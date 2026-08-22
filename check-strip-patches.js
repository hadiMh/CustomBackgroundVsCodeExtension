const assert = require('assert');
const path = require('path');
const { PATCH_MARKER, stripWorkbenchPatches } = require('./out/patch/stripPatches');
const {
  checksumForPath,
  sha256Base64NoPad,
  withUpdatedChecksum,
  workbenchChecksumKey
} = require('./out/patch/checksum');

const block = (n) =>
  `<!-- ${PATCH_MARKER}@1.0.2 -->\n<script>PATCH_${n}</script>\n<!-- /${PATCH_MARKER}@1.0.2 -->\n`;

const stacked = `head\n${block(1)}${block(2)}</body>`;
const stripped = stripWorkbenchPatches(stacked);

assert.equal(stripped.includes('PATCH_1'), false, 'first stacked patch remains');
assert.equal(stripped.includes('PATCH_2'), false, 'second stacked patch remains');
assert.equal(stripped.includes('</body>'), true, 'lost </body>');

const csp = "script-src 'unsafe-inline'\n'self'";
assert.equal(stripWorkbenchPatches(csp).includes("'unsafe-inline'"), false);

assert.equal(
  sha256Base64NoPad(''),
  '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU'
);

const product = `{
	"checksums": {
		"vs/code/electron-sandbox/workbench/workbench.html": "OLDHASH"
	}
}`;
const updated = withUpdatedChecksum(
  product,
  'vs/code/electron-sandbox/workbench/workbench.html',
  'NEWHASH'
);
assert.equal(
  checksumForPath(product, 'vs/code/electron-sandbox/workbench/workbench.html'),
  'OLDHASH'
);
assert.ok(updated.includes('"NEWHASH"'), 'checksum not replaced');
assert.equal(updated.includes('OLDHASH'), false, 'old checksum remains');
assert.equal(
  withUpdatedChecksum(product, 'missing.html', 'X'),
  undefined
);
assert.equal(checksumForPath('{bad json', 'missing.html'), undefined);

const appRoot = path.join('C:', 'Cursor', 'resources', 'app');
const htmlPath = path.join(appRoot, 'out', 'vs', 'code', 'electron-sandbox', 'workbench', 'workbench.html');
assert.equal(
  workbenchChecksumKey(appRoot, htmlPath),
  'vs/code/electron-sandbox/workbench/workbench.html'
);

console.log('ok');
