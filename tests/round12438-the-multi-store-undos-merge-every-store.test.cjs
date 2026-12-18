// The multi-store undos (round 12438ING): both cleanups restore through vpRestoreMulti12438, which merges each store instead of
// writing the snapshot back. A count pin: two sites, the helper present, and no multi-store undo writing snapshots back.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const bundles = fs.readdirSync(root).filter((f) => /^app-\d+\.[0-9a-f]{10}\.js$/.test(f)).sort();
const src = bundles.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
const calls = (src.match(/function\(\)\{vpRestoreMulti12438\(snap\);/g) || []).length;
assert.equal(calls, 2, 'both multi-store undos restore through the merge helper: ' + calls);
assert.match(src, /function vpRestoreMulti12438\(snap\)/, 'the helper is still there');
assert.ok(!/lib\.queue=snap\.queue;lib\.favs=snap\.favs/.test(src),
  'no multi-store undo writes the snapshots back any more');
console.log('multi-store undos that merge every store: ' + calls + ' sites');
