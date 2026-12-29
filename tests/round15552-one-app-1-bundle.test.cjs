// Round 15552 (w5): the tree carries one app-1 bundle, the one index.html names.
//
// Round 15540's landing committed two app-1 bundles: the one the page names and an earlier attempt's copy left in
// the tree by a re-run prep. The page names one, so the other was dead weight in every checkout, was not in
// scripts/bundles.manifest, and stopped vp-relink for every lane that edits app-1 ("the tree carries 1 bundle(s)
// index.html does not name"). This guard holds the state that made the fleet red: no bundle in the tree is left
// unnamed by index.html, and every bundle index.html names is recorded in the manifest.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const named = [...new Set(html.match(/app-\d+\.[0-9a-f]{10}\.js/g) || [])];
const inTree = fs.readdirSync(root).filter((f) => /^app-\d+\.[0-9a-f]{10}\.js$/.test(f));
const stray = inTree.filter((f) => !named.includes(f));
const manifest = fs.readFileSync(path.join(root, 'scripts', 'bundles.manifest'), 'utf8');
const missing = named.filter((f) => !manifest.includes(f));

console.log('  bundles in the tree: ' + inTree.join(', '));
console.log('  named by index.html: ' + named.join(', '));
console.log('  unnamed in the tree: ' + (stray.join(', ') || 'none'));
console.log('  named but not in the manifest: ' + (missing.join(', ') || 'none'));
assert.deepEqual(stray, [], 'no bundle in the tree is left unnamed by index.html (' + stray.join(', ') + ')');
assert.deepEqual(missing, [], 'every bundle index.html names is recorded in scripts/bundles.manifest (' + missing.join(', ') + ')');
console.log('PASS 2');
