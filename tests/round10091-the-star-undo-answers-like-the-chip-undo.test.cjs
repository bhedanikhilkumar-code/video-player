// Round 10091 (worker 11): the star's Undo is the chip row's Undo - it must not claim a restore it could not make either.
//
// Tapping the star on a saved channel's info card removes it and offers the same Undo the chip row does. Round 10090 fixed
// the chip row's callback: it reports through round 8851's gate and says why when the list has no room left. The star's
// callback was left as it was - it restores only while the list is under 30 and then does nothing at all, while the done
// message still reads "Channel restored" over a restore that never happened. Same sentence, same cap, same store: the two
// call sites have to answer the same way.
//
// Mutation check: take the gate report out of the star callback and the second assertion goes red while the first passes.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();
// 14129 (w11): the page declares the cap; the guard reads it instead of carrying a copy of 30.
const CHAN_CAP = Number((html.match(/var CHAN_CAP = (\d+);/) || [])[1]);
assert.ok(CHAN_CAP > 0, 'the page declares CHAN_CAP');

const mark = 'goneC.n) < 0 && vpChans.length < CHAN_CAP';
const at = html.indexOf(mark);
assert.ok(at > 0, 'the star Undo is where this test expects it');
const start = html.lastIndexOf('toastUndo(', at);
const tail = 'T("Channel restored"));';
const end = html.indexOf(tail, at) + tail.length;
const line = html.slice(start, end);
assert.ok(/Channel removed/.test(line) && /goneC/.test(line), 'the slice is the star Undo');

function run(len) {
  const toasts = [];
  let refused = null, undo = null, done = null;
  const spliced = [];
  const ctx = vm.createContext({
    CHAN_CAP: CHAN_CAP,
    TR_MSG: {},
    i: 0,
    vpChans: { length: len, splice(...a) { spliced.push(a); } },
    goneC: { n: 'Lofi Girl', u: '' },
    chanFind: () => -1,
    vpChansSave() {}, chanRowRender() {}, chanStarRender() {},
    toastUndo(m, u, d) { toasts.push(m); undo = u; done = d; },
    toastFail9064(m) { toasts.push(m); },
    window: { __vpUndoWriteRefused8851(v) { refused = v; }, toastFail9064(m) { toasts.push(m); } },
    T: (x) => x
  });
  vm.runInContext(line, ctx);
  undo();
  return { refused, spliced, toasts, done };
}

// 1. Room in the list: the channel goes back where it was and nothing is refused.
const room = run(CHAN_CAP - 1);
assert.equal(room.spliced.length, 1, 'with room the channel is put back');
assert.notEqual(room.refused, true, 'and nothing is reported as refused');

// 2. The list refilled to 30 before the tap: nothing goes back, the done message is withheld, and the reason is spoken.
const full = run(CHAN_CAP);
assert.equal(full.spliced.length, 0, 'with no room nothing is put back');
assert.equal(full.refused, true, 'and the done message is withheld');
assert.ok(full.toasts.some((t) => t.indexOf('saved channels stop at ' + CHAN_CAP) >= 0),
  'and the reason is spoken: ' + JSON.stringify(full.toasts));

console.log('PASS the star Undo answers like the chip Undo when it cannot put the channel back');
