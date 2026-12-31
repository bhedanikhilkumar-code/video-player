/* Round 13986 (w12): a rename is one playlist, and a row another tab deleted does not come back.

   The playlists store is one array written whole, and round 7473 gave it a three-way merge against the copy this tab last
   saw. That merge keys a playlist by its name, so a rename looked like a delete plus an add, and it read the baseline diff
   in one direction only. Both holes are measured here by driving the merge itself, not by reading it. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
// Round N (w14): the page is read through tests/page-source.cjs; the bundle's name comes from the helper's own
// list, because the assembled page has no src attributes left to match.
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const from = app.indexOf('var plBase7473 = null;');
const to = app.indexOf('plBase7473 = plSnap7473();', from);
assert.ok(from >= 0 && to > from, 'the bundle still carries the playlists merge (round 7473)');
const block = app.slice(from, to);

const ctx = { JSON, Object, String, Array, Math, console };
ctx.playlists = [];
ctx.PL_VID_CAP = 50;
ctx.validItem = function (x) { return !!(x && typeof x.id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(x.id)); };
vm.createContext(ctx);
vm.runInContext(block + '\nthis.merge = plMerge7473;', ctx);
const merge = ctx.merge;
assert.equal(typeof merge, 'function', 'the merge is a function this guard can drive');

const A = { id: 'aaaaaaaaaaa', title: 'A' };
const B = { id: 'bbbbbbbbbbb', title: 'B' };
const X = { id: 'xxxxxxxxxxx', title: 'X' };
const Y = { id: 'yyyyyyyyyyy', title: 'Y' };
const item = (p) => p.items.map((x) => x.id[0]).join('');
const one = (arr, name) => {
  const m = arr.filter((p) => p.name === name);
  assert.equal(m.length, 1, 'one playlist named ' + name + ', found ' + m.length + ' among ' + arr.map((p) => p.name).join(' | '));
  return m[0];
};

// 1. the other tab renamed a playlist this tab still holds under its old name: one playlist, under the new name.
{
  const out = merge([{ name: 'Mix2', items: [A] }], [{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }]);
  assert.equal(out.length, 1, 'a rename in the other tab leaves one playlist, not the old name and the new one: ' + out.map((p) => p.name).join(' | '));
  assert.equal(item(one(out, 'Mix2')), 'a', 'and the videos are the ones both tabs had');
}

// 2. this tab renamed while the other tab added a video to that playlist: the video is not dropped.
{
  const out = merge([{ name: 'Mix', items: [A, B] }], [{ name: 'Mix', items: [A] }], [{ name: 'Mix2', items: [A] }]);
  assert.equal(out.length, 1, 'the rename is one playlist: ' + out.map((p) => p.name).join(' | '));
  assert.equal(item(one(out, 'Mix2')), 'ab', 'and the video the other tab added is kept under the new name');
}

// 3. a row the other tab deleted does not come back through this tab's stale copy.
{
  const out = merge([{ name: 'Mix', items: [A, Y] }], [{ name: 'Mix', items: [A, X] }], [{ name: 'Mix', items: [A, X, Y] }]);
  assert.equal(item(one(out, 'Mix')), 'ay', 'the row deleted in the other tab stays deleted, and the row this tab added is kept');
}

// 4. the merge round 7473 established still holds: an untouched stale tab adopts what the other tab added.
{
  const out = merge([{ name: 'Mix', items: [A, B] }], [{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }]);
  assert.equal(item(one(out, 'Mix')), 'ab', 'an untouched tab adopts the video the other tab added');
}

// 5. a playlist made beside another is not a rename: nothing is shared, so both names survive.
{
  const out = merge([{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }], [{ name: 'Mix', items: [A] }, { name: 'New', items: [B] }]);
  assert.deepEqual(out.map((p) => p.name), ['Mix', 'New'], 'a new playlist that shares no video is a new playlist, not a rename');
}

// 6. a rename keeps its place in the list rather than jumping to the end.
{
  const out = merge([{ name: 'Zoo', items: [Y] }, { name: 'Mix2', items: [A] }], [{ name: 'Zoo', items: [Y] }, { name: 'Mix', items: [A] }], [{ name: 'Mix2', items: [A] }, { name: 'Zoo', items: [Y] }]);
  assert.deepEqual(out.map((p) => p.name), ['Mix2', 'Zoo'], 'a rename keeps the order this tab has it in: ' + out.map((p) => p.name).join(' | '));
}

console.log('PASS a rename is one playlist in both directions, a row another tab deleted stays deleted, an untouched tab still adopts, and a new playlist is not read as a rename');
