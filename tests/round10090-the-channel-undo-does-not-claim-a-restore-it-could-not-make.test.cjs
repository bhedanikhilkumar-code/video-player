// Round 10090 (worker 11): an Undo that could not put the channel back does not say "Channel restored".
//
// Removing a saved channel offers an Undo that only restores it while the list has room under its 30. The list can refill
// between the removal and the tap - the person adds another channel, or an import lands - and then the callback did nothing
// at all while the done message still said "Channel restored". Round 10021 fixed exactly this shape for the clear-all Undo
// by reporting through round 8851's gate; this is the same fix one surface over.
//
// Mutation check: remove the gate report and the second assertion goes red while the first still passes.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();
// 14129 (w11): the page declares the cap; the guard reads it instead of carrying a copy of 30.
const CHAN_CAP = Number((html.match(/var CHAN_CAP = (\d+);/) || [])[1]);
assert.ok(CHAN_CAP > 0, 'the page declares CHAN_CAP');

const line = html.slice(html.indexOf('toastUndo(T("Channel removed"), function () {'),
                       html.indexOf('T("Channel restored"));') + 'T("Channel restored"));'.length);
assert.ok(/Channel removed/.test(line), 'the channel-removed Undo is where this test expects it');

function run(len) {
  const toasts = [];
  let refused = null, undo = null, done = null;
  const pushed = [];
  const ctx = vm.createContext({
    CHAN_CAP: CHAN_CAP,
    TR_MSG: {},
    vpChans: { length: len, push(x) { pushed.push(x); this.length++; } },
    gone: { n: 'Lofi Girl', u: '' },
    chanFind: () => -1,
    vpChansSave() {}, chanRowRender() {}, chanStarRender() {},
    toastUndo(m, u, d) { toasts.push(m); undo = u; done = d; },
    toastFail9064(m) { toasts.push(m); },
    window: { __vpUndoWriteRefused8851(v) { refused = v; }, toastFail9064(m) { toasts.push(m); } },
    T: (x) => x
  });
  vm.runInContext(line, ctx);
  undo();
  return { refused, pushed, toasts, done };
}

// 1. Room in the list: the channel comes back and nothing is refused.
const room = run(29);
assert.equal(room.pushed.length, 1, 'with room the channel is put back');
assert.notEqual(room.refused, true, 'and nothing is reported as refused');

// 2. The list refilled to 30 before the tap: nothing comes back, and the app says so instead of claiming a restore.
const full = run(CHAN_CAP);
assert.equal(full.pushed.length, 0, 'with no room nothing is put back');
assert.equal(full.refused, true, 'and the done message is withheld');
assert.ok(full.toasts.some((t) => /saved channels stop at 30/.test(t)),
  'and the reason is spoken: ' + JSON.stringify(full.toasts));

console.log('PASS an Undo that could not put the channel back does not claim it did');
