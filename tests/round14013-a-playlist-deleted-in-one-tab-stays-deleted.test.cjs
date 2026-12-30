/* Round 14013 (w12): a playlist deleted in one tab stays deleted in the other.

   The playlists merge (round 7473) keys removals off the baseline diff of the tab that is saving: "removals come from this
   tab's baseline diff, never from a playlist being absent". That sentence was written so a stale copy would not be read as a
   delete, and it left the other direction open - a playlist the other tab really did delete is absent from the store, and
   this tab, which never touched it, puts it back and saves. Measured with two real tabs before this round: the tab still
   showing the playlist wrote it back into the store a beat after the other tab deleted it, so the delete was lost in both.

   This drives the merge itself, which is where the rule lives. The last two cases are the ones that must keep working: a
   playlist this tab made is not in the baseline and is never dropped, and a playlist both tabs still have merges as before. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
// Round 14031 (w14): the page is read through tests/page-source.cjs; the bundle's name comes from the helper's own
// list, because the assembled page has no src attributes left to match.
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const from = app.indexOf('var plBase7473 = null;');
const to = app.indexOf('plBase7473 = plSnap7473();', from);
assert.ok(from >= 0 && to > from, 'the bundle still carries the playlists merge (round 7473)');
const ctx = { JSON, Object, String, Array, Math, console };
ctx.playlists = [];
ctx.PL_VID_CAP = 50;
ctx.validItem = function (x) { return !!(x && typeof x.id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(x.id)); };
vm.createContext(ctx);
vm.runInContext(app.slice(from, to) + '\nthis.merge = plMerge7473;', ctx);
const merge = ctx.merge;
assert.equal(typeof merge, 'function', 'the merge is a function this guard can drive');

const A = { id: 'aaaaaaaaaaa', title: 'A' };
const B = { id: 'bbbbbbbbbbb', title: 'B' };
const names = (arr) => arr.map((p) => p.name);
const items = (arr, n) => arr.filter((p) => p.name === n)[0].items.map((x) => x.id[0]).join('');

// 1. the other tab deleted the playlist; this tab never touched it.
{
  const out = merge([], [{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }]);
  assert.deepEqual(names(out), [], 'a playlist deleted in the other tab is not put back: ' + names(out).join(' | '));
}

// 2. this tab renamed it and the other tab deleted it: the delete is the later decision, and the rename does not come back.
{
  const out = merge([], [{ name: 'Mix', items: [A] }], [{ name: 'Mix2', items: [A] }]);
  assert.deepEqual(names(out), [], 'a deleted playlist stays deleted even when this tab renamed it: ' + names(out).join(' | '));
}

// 3. one of two playlists deleted in the other tab: that one goes, the one both tabs have stays.
{
  const out = merge([{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }, { name: 'Zoo', items: [B] }],
    [{ name: 'Mix', items: [A] }, { name: 'Zoo', items: [B] }]);
  assert.deepEqual(names(out), ['Mix'], 'only the deleted playlist goes: ' + names(out).join(' | '));
}

// 4. a playlist this tab made is not in the baseline, so the store not having it is not a delete - and the one deleted
//    elsewhere still goes, in the same write.
{
  const out = merge([], [{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }, { name: 'New', items: [B] }]);
  assert.deepEqual(names(out), ['New'], 'the playlist made here survives while the one deleted elsewhere goes: ' + names(out).join(' | '));
}

// 5. the merge round 7473 and round 13986 established still holds: the other tab's video is carried in.
{
  const out = merge([{ name: 'Mix', items: [A, B] }], [{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }]);
  assert.equal(items(out, 'Mix'), 'ab', 'an untouched tab still adopts the video the other tab added');
}

// 6. a playlist both tabs have and both tabs added a video to: this tab keeps its own order and gains the other tab's video.
{
  const C = { id: 'ccccccccccc', title: 'C' };
  const out = merge([{ name: 'Mix', items: [A, C] }], [{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A, B] }]);
  assert.equal(items(out, 'Mix'), 'abc', 'both tabs\' videos are in the playlist, this tab\'s order first: ' + items(out, 'Mix'));
}

console.log('PASS a playlist deleted in the other tab stays deleted, even when this tab renamed it, and a playlist made here, a shared edit and 13986\'s carried-in video are all kept');
