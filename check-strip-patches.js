const assert = require('assert');
const { PATCH_MARKER, stripWorkbenchPatches } = require('./out/patch/stripPatches');

const block = (n) =>
  `<!-- ${PATCH_MARKER}@1.0.1 -->\n<script>PATCH_${n}</script>\n<!-- /${PATCH_MARKER}@1.0.1 -->\n`;

const stacked = `head\n${block(1)}${block(2)}</body>`;
const stripped = stripWorkbenchPatches(stacked);

assert.equal(stripped.includes('PATCH_1'), false, 'first stacked patch remains');
assert.equal(stripped.includes('PATCH_2'), false, 'second stacked patch remains');
assert.equal(stripped.includes('</body>'), true, 'lost </body>');

const csp = "script-src 'unsafe-inline'\n'self'";
assert.equal(stripWorkbenchPatches(csp).includes("'unsafe-inline'"), false);

console.log('ok');
