// Round 12536 (w15): the tree carries exactly one app-1 bundle, and index.html names it.
//
// Round 12530's landing left app-1.d4abd44fd6.js in the tree while index.html and scripts/bundles.manifest named
// app-1.55d077eb7f.js: two bundles, one of them named by nothing, and check-bundles failed for every lane in the fleet until
// it was deleted. This guard is the check that should have run at that landing's own gate.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const bundles = fs.readdirSync(root).filter((f) => /^app-1\.[a-f0-9]+\.js$/.test(f));
// Round 13001 (w2): which scripts the page names, asked of the reader the app's own tests use.
const namedScripts = require('./page-source.cjs').namedScripts();
const manifest = fs.readFileSync(path.join(root, 'scripts', 'bundles.manifest'), 'utf8');

assert.strictEqual(bundles.length, 1, 'the tree carries ' + bundles.length + ' app-1 bundles: ' + JSON.stringify(bundles) + ' - exactly one is expected');
assert.ok(namedScripts.includes(bundles[0]), 'the page does not name the bundle in the tree: ' + bundles[0]);
assert.ok(manifest.includes(bundles[0]), 'scripts/bundles.manifest does not name the bundle in the tree: ' + bundles[0]);

console.log('PASS round12536: one bundle in the tree (' + bundles[0] + '), named by index.html and by the manifest');
