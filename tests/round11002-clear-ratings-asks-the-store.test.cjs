// Round 11002 (worker 11): the Clear ratings chip asks the store before saying how many it cleared.
//
// The chip reads the store, counts the ratings, writes an empty map and then says "3 ratings cleared" - without looking at what
// the write returned. vpSafeSet475 returns false when the device refuses and speaks the storage warning itself, so the count
// was claimed over a store that still holds every rating. Its Undo has the same shape: it writes the merged snapshot back and
// lets "Ratings restored" be said whatever the write did. That is the shape rounds 10020 and 10090 fixed for the channel
// stores, on the ratings store this lane owns.
//
// Mutation check: ignore the return value again and the first assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const start = html.indexOf('var raw = null, m = {};');
assert.ok(start > 0, 'the Clear ratings handler is where this test expects it');
const tail = 'T("Ratings restored"));';
const end = html.indexOf(tail, start) + tail.length;
const code = 'function __clear() {' + html.slice(start, end) + '}';

const STORE = JSON.stringify({ AAAAAAAAAAA: 5, BBBBBBBBBBB: 3, CCCCCCCCCCC: 1 });

function run(clearOk, undoOk) {
  const said = [];
  let refused = null, undo = null;
  const ctx = vm.createContext({
    TR_MSG: {},
    localStorage: { getItem: () => STORE, setItem() {} },
    JSON,
    vpSafeSet475: (k, v) => (v === '{}' ? clearOk : undoOk),
    showLibErr() {},
    toast(m) { said.push(m); },
    toastUndo(m, u, d) { said.push(m); said.push('done:' + d); undo = u; },
    window: { dispatchEvent() {}, __vpRateMap9905: () => ({ DDDDDDDDDDD: 4 }), __vpUndoWriteRefused8851: (v) => { refused = v; } },
    Event: function () {},
    T: (x) => x
  });
  vm.runInContext(code + '\nthis.__go = __clear;', ctx);
  ctx.__go();
  return { said, refused, undo, get refusedNow() { return refused; } };
}

// 1. The device refuses the clear: nothing is claimed and no Undo is offered.
const refused = run(false, true);
assert.ok(!refused.said.some((t) => /ratings cleared/.test(t)),
  'a refused clear claims no count: ' + JSON.stringify(refused.said));
assert.equal(refused.undo, null, 'and offers no Undo for a clear that did not happen');

// 2. The clear lands: the count and the Undo are said as before.
const landed = run(true, true);
assert.ok(landed.said.some((t) => /^3 ratings cleared$/.test(t)), 'a landed clear says the count: ' + JSON.stringify(landed.said));
assert.equal(typeof landed.undo, 'function', 'and offers the Undo');

// 3. The Undo asks the store too: a refused restore withholds "Ratings restored".
const undoRun = run(true, false);
undoRun.undo();
assert.equal(undoRun.refusedNow, true, 'a refused restore tells the gate, so "Ratings restored" is withheld');

// 4. And a landed restore refuses nothing.
const undoOk = run(true, true);
undoOk.undo();
assert.notEqual(undoOk.refusedNow, true, 'a landed restore refuses nothing');

console.log('PASS the Clear ratings chip asks the store before saying how many it cleared');
