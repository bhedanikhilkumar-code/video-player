// Round 11001 (worker 11): the favourites Undo asks the store before saying the list is back.
//
// Four Undo callbacks on the favourites card restore the list with `lib.favs = snap; saveLib(); renderLib();` and then let the
// done message say the favourites are back. None reads what the save returned, so a device that refuses the write shows the old
// list while the store holds the new one and the sentence claims a restore that did not land. Round 11000 fixed the eight Watch
// later callbacks the same way; this is the other half of the family.
//
// Mutation check: drop the gate report and the first assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const at = html.indexOf('function favsRestore11001(snap) {');
assert.ok(at > 0, 'the restore helper is where this test expects it');
let i = html.indexOf('{', at), depth = 0;
for (; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
}
const code = html.slice(at, i + 1);

function restore(saveOk) {
  let refused = null;
  const ctx = vm.createContext({
    TR_MSG: {},
    lib: { favs: [{ id: 'new' }] },
    snap: [{ id: 'old1' }, { id: 'old2' }],
    saveLib: () => saveOk,
    window: { __vpUndoWriteRefused8851: (v) => { refused = v; } },
    T: (x) => x
  });
  vm.runInContext(code + '\nthis.__r = favsRestore11001;', ctx);
  const ok = ctx.__r(ctx.snap);
  return { ok, refused, favs: ctx.lib.favs.map((x) => x.id) };
}

// 1. The device refuses the write: the claim is withheld.
const refused = restore(false);
assert.equal(refused.refused, true, 'a refused restore tells the gate, so the done message is not said');
assert.equal(refused.ok, false, 'and the helper reports the failure to its caller');

// 2. The write lands: the list is back and nothing is refused.
const landed = restore(true);
assert.deepEqual(landed.favs, ['old1', 'old2'], 'a landed restore puts the list back');
assert.notEqual(landed.refused, true, 'and nothing is reported as refused');

// 3. The family is closed: no favourites Undo writes without asking the store, and the Watch later ones still go through theirs.
const blindFavs = (html.match(/lib\.favs = snap; saveLib\(\); renderLib\(\);/g) || []).length;
assert.equal(blindFavs, 0, 'no favourites Undo writes without asking the store: ' + blindFavs + ' left');
const blindLater = (html.match(/lib\.later = snap; saveLib\(\); renderLib\(\);/g) || []).length;
assert.equal(blindLater, 0, 'and no Watch later Undo does either: ' + blindLater + ' left');

console.log('PASS the favourites Undo asks the store before saying the list is back');
