// Round 11000 (worker 11): the Watch later Undo asks the store before saying it restored the list.
//
// Eight Undo callbacks on the Watch later card restore the list with `lib.later = snap; saveLib(); renderLib();` and then let the
// done message say "Watch later restored". None of them reads what the save returned, so on a device that refuses the write the
// screen shows the old order back while the device still holds the new one, and the sentence claims a restore that did not
// land - the shape rounds 10021 and 10090 fixed for the channel list, and round 8851 built the gate for.
//
// Mutation check: drop the gate report and the first assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const at = html.indexOf('function laterRestore11000(snap) {');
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
    lib: { later: [{ id: 'new' }] },
    snap: [{ id: 'old1' }, { id: 'old2' }],
    saveLib: () => saveOk,
    window: { __vpUndoWriteRefused8851: (v) => { refused = v; } },
    T: (x) => x
  });
  vm.runInContext(code + '\nthis.__r = laterRestore11000;', ctx);
  const ok = ctx.__r(ctx.snap);
  return { ok, refused, later: ctx.lib.later.map((x) => x.id) };
}

// 1. The device refuses the write: the done message is withheld.
const refused = restore(false);
assert.equal(refused.refused, true, 'a refused restore tells the gate, so "Watch later restored" is not said');
assert.equal(refused.ok, false, 'and the helper reports the failure to its caller');

// 2. The write lands: the list is back and nothing is refused.
const landed = restore(true);
assert.deepEqual(landed.later, ['old1', 'old2'], 'a landed restore puts the list back');
assert.notEqual(landed.refused, true, 'and nothing is reported as refused');

// 3. Every Watch later Undo goes through the helper rather than writing blind.
const blind = (html.match(/lib\.later = snap; saveLib\(\); renderLib\(\);/g) || []).length;
assert.equal(blind, 0, 'no Watch later Undo writes without asking the store: ' + blind + ' left');

console.log('PASS the Watch later Undo asks the store before saying it restored the list');
