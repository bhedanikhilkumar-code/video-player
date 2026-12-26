// Round 14337 (tooling, w3-storage): every shelf the import writes is counted by the preview that asks first.
//
// Three times now a store rode the import's raw-key path with no line in the preview that asks before the import
// changes anything: the archive shelf (round 10158), the media shelf (round 14209), the saved media positions and the
// collections (round 14269). Each one was found by measuring, one store at a time, and each fix added a count to the
// preview by hand. This asks it of the code instead: for every shelf the import writes, the preview must read that
// store, hold a count for it, and push that count into the sentence - so the next store cannot be forgotten quietly.
//
// The four are the shelves in the import's raw-key list that change what the person sees on the page. The rest of
// that list is settings and per-file memories, which the preview has never counted.
const assert = require('node:assert/strict');

const src = require('./page-source.cjs')();

// A shelf the import writes whose count a round not yet landed adds. An entry here must be removed the moment the
// count appears: the check at the end fails if a pending shelf is counted, so a reason cannot outlive its gap.
// Round 14415 (tooling, w3-storage): the last two entries are gone - round 14269 put the saved media positions and
// the media collections in the preview, which reads both stores, holds posShown and collShown for them and pushes
// both into the sentence, so the gap this map was written for is closed and the map is empty. It stays because the
// rule it holds is the one that closed it: an entry here is removed the moment the count appears.
const PENDING = new Map([
]);

const SHELVES = [
  { key: 'vp-archive388.v1', what: 'the archived shelf', count: /archShown\d+/ },
  { key: 'vp-media-shelf346.v1', what: 'the media shelf', count: /shelfShown\d+/ },
  { key: 'vp-media-progress347.v1', what: 'the saved media positions', count: /posShown\d+/ },
  { key: 'vp-media-collections349.v1', what: 'the media collections', count: /collShown\d+/ },
  // Round 14479 (tooling, w3-storage): the recent files were the fifth store on this path and the rule did not name
  // them - round 14435 gave them a count in the preview, so the guard that asks this of every shelf asks it here too.
  { key: 'vp-lphist.v1', what: 'the recent files', count: /histShown\d+/ },
];

// the import's own key list: the array literal the raw-key loop walks
const listAt = src.indexOf('"vp-lp.v1", "vp-lp-pos.v1", "vp-lphist.v1"');
assert.ok(listAt > 0, 'the import key list was found');
const listEnd = src.indexOf(']', listAt);
assert.ok(listEnd > listAt, 'the import key list has an end');
const importList = src.slice(listAt, listEnd);

// the preview: from the archive count it has carried since round 10158 to the call that asks for the decision
const preAt = src.indexOf('var archRows10158');
assert.ok(preAt > 0, 'the preview block was found');
const preEnd = src.indexOf('window.vpConfirm(preText8224', preAt);
assert.ok(preEnd > preAt, 'the preview block has an end');
const preview = src.slice(preAt, preEnd);

const missing = [];
const stale = [];
for (const shelf of SHELVES) {
  if (importList.indexOf(shelf.key) < 0) { missing.push(shelf.what + ' (' + shelf.key + ') is not in the import key list'); continue; }
  if (preview.indexOf(shelf.key) < 0) {
    if (PENDING.has(shelf.key)) continue;
    missing.push(shelf.what + ' (' + shelf.key + ') is imported but the preview never reads it');
    continue;
  }
  const m = preview.match(shelf.count);
  if (!m) {
    if (PENDING.has(shelf.key)) continue;
    missing.push(shelf.what + ' (' + shelf.key + ') is read in the preview but no count is held for it');
    continue;
  }
  if (PENDING.has(shelf.key)) { stale.push(shelf.what + ' (' + shelf.key + ') is counted now, so its pending entry must go'); }
  const pushed = preview.match(/parts\.push\([^\n]*\)/g) || [];
  if (!pushed.some((line) => line.indexOf(m[0]) >= 0)) {
    missing.push(shelf.what + ' (' + shelf.key + ') holds ' + m[0] + ' but no parts.push names it');
  }
}
assert.deepEqual(missing, [], 'every shelf the import writes is counted by the preview that asks first: ' + JSON.stringify(missing));
assert.deepEqual(stale, [], 'no pending entry outlives the count it waited for: ' + JSON.stringify(stale));

// and the guard that skips the dialog must depend on those counts, or a file carrying only one of them imports silently
const guardAt = src.indexOf('if(!parts.length &&');
assert.ok(guardAt > 0, 'the silent-path guard was found');
const guard = src.slice(guardAt, src.indexOf('{go();return;}', guardAt));
const unchecked = SHELVES.filter((shelf) => {
  if (PENDING.has(shelf.key)) return false;
  const m = preview.match(shelf.count);
  return !m || guard.indexOf(m[0]) < 0;
});
assert.deepEqual(unchecked.map((s) => s.what), [],
  'the guard that skips the dialog checks every shelf count: ' + guard.trim());
