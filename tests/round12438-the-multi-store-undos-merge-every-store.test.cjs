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
// Round 12873 (w19): the checks above prove the helper is called and that the callers stopped writing snapshots back.
// None of them reads what the helper merges, so deleting one store's line - lib.later, say - leaves this pin printing
// "2 sites" while the undo silently stops restoring Watch later. The browser guard beside it drives the queue and the
// favourites and passes the same way, so that store had no guard at all.
const helperAt = src.indexOf('function vpRestoreMulti12438(snap)');
const helperBody = src.slice(helperAt, helperAt + 900);
['queue', 'favs', 'later', 'hist'].forEach(function (store) {
  assert.ok(new RegExp('lib\\.' + store + '\\s*=\\s*vpMergeList12438\\(lib\\.' + store + '\\s*,\\s*snap\\.' + store + '\\)').test(helperBody),
    'the multi-store undo merges ' + store + ' rather than skipping it: ' + helperBody.slice(0, 240));
});
console.log('multi-store undos that merge every store: ' + calls + ' sites');
