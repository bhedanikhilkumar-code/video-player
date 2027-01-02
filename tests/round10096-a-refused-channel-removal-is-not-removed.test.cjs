// Round 10096 (worker 11): a channel the device refused to remove is not "Channel removed".
//
// The chip's x drops the row, writes the store and then offers the Undo. The star on the info card checks the write and puts
// the channel back when the device refuses it (round 223 fix 3); the chip does not - it ignores what vpChansSave returns, so a
// refused write leaves the chip gone from the screen while the store still holds the channel, says "Channel removed", and the
// channel is back at the next open. Round 8724's rule for the add path is the same one: a refused write is not a saved
// channel.
//
// Mutation check: drop the refusal branch and the first assertion goes red while the second stays green.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const spliceAt = html.indexOf('var gone = vpChans.splice(i, 1)[0];');
assert.ok(spliceAt > 0, 'the chip removal is where this test expects it');
// Round 17614 (w17): the slice starts at the handler the splice sits in, not at the splice - round 17468 added a
// declaration above it in that same handler, and a slice that leaves it out dies with ReferenceError instead of
// testing the refusal. The handler is found, not named, so the next statement added above the splice comes along.
const handlerAt = html.lastIndexOf('function () {', spliceAt);
const start = handlerAt > 0 ? html.indexOf('{', handlerAt) + 1 : spliceAt;
const tail = 'T("Channel restored"));';
const end = html.indexOf(tail, start) + tail.length;
const code = 'function __run() {' + html.slice(start, end) + '}';
assert.ok(/Channel removed/.test(code) && /toastUndo/.test(code), 'the slice is the chip removal');

function run(saveOk) {
  const toasts = [];
  const chan = { n: 'Lofi Girl', u: '' };
  const ctx = vm.createContext({
    TR_MSG: {},
    vpChans: [chan],
    c: chan,
    i: 0,
    chanFind: () => 0,
    vpChansSave: () => saveOk,
    chanRowRender() {}, chanStarRender() {},
    toastUndo(m, u, d) { toasts.push(m); }, toastFail9064(m) { toasts.push(m); },
    window: { __vpUndoWriteRefused8851() {}, toastFail9064(m) { toasts.push(m); } },
    T: (x) => x
  });
  vm.runInContext(code + '\nthis.__go = __run;', ctx);
  ctx.__go();
  return { left: ctx.vpChans.length, toasts };
}

// 1. The device refuses the write: the channel stays, and nothing claims it was removed.
const refused = run(false);
assert.equal(refused.left, 1, 'a refused write leaves the channel saved');
assert.equal(refused.toasts.length, 0, 'and nothing says it was removed: ' + JSON.stringify(refused.toasts));

// 2. The write lands: the channel goes and the Undo is offered, as before.
const gone = run(true);
assert.equal(gone.left, 0, 'a landed write removes the channel');
assert.ok(gone.toasts.some((t) => /Channel removed/.test(t)), 'and the Undo is offered: ' + JSON.stringify(gone.toasts));

console.log('PASS a channel the device refused to remove is not "Channel removed"');
