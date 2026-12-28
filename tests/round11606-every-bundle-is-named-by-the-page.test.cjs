// Round 11606 (worker 4), from main: an orphaned bundle sat in the tree and the page did not name it, so every lane's gate
// refused with "app-1.94177b0d85.js is in the tree and index.html does not name it - the page never loads the bytes it
// carries". This pins the invariant the gate was enforcing: every app-*.js in the tree is the file index.html points at.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
// Round 13001 (w2): which scripts the page names, asked of the reader the app's own tests use.
const namedScripts = require('./page-source.cjs').namedScripts();
const bundles = fs.readdirSync(root).filter(f => /^app-\d+\.[0-9a-f]{10}\.js$/.test(f));
assert.ok(bundles.length > 0, 'the tree carries at least one app-*.js');
const orphaned = bundles.filter(b => namedScripts.indexOf(b) < 0);
assert.deepEqual(orphaned, [], 'every app-*.js in the tree is the file index.html names, so no lane has to guess which bundle is live: '
  + (orphaned.join(', ') || 'none'));
console.log('PASS every app-*.js in the tree is named by index.html (' + bundles.join(', ') + ')');
