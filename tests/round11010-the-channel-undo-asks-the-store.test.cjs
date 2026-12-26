// Round 11010 (worker 11): the channel Undo said "Channel restored" over a store that refused the write.
//
// The Undo that follows "Channel removed" puts the channel back and saves, and round 10090 taught it to ask whether the list
// had room - but it never asked what the save returned. A device that refuses the write leaves the channel on the card and
// the store without it, and the done sentence still prints. Round 10096 asks this of the removal, 11008 of the import, on
// the same store.
//
// Mutation check: put the branch back to "push, save, return" and the refused case goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();
// 14129 (w11): the page declares the cap; the guard reads it instead of carrying a copy of 30.
const CHAN_CAP = Number((html.match(/var CHAN_CAP = (\d+);/) || [])[1]);
assert.ok(CHAN_CAP > 0, 'the page declares CHAN_CAP');

function closeOf(src, from) {
  const open = src.indexOf('{', from);
  assert.ok(open > 0, 'expected a block');
  let depth = 0, q = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '/' && src[i + 1] === '/') { const nl = src.indexOf('\n', i); i = nl < 0 ? src.length : nl; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i + 1; }
  }
  assert.fail('unclosed block');
}

const marker = 'toastUndo(T("Channel removed"), function () {';
const start = html.indexOf(marker);
assert.ok(start > 0, 'the channel Undo is where this test expects it');
const undoBody = html.slice(html.indexOf('{', start), closeOf(html, start));

function runUndo(saveOk, held) {
  const said = [];
  const state = { gate: [] };
  const ctx = vm.createContext({
    CHAN_CAP: CHAN_CAP,
    T: function (x) { return x; },
    toastFail9064: function (m) { said.push(String(m)); },
    vpChans: held,
    chanFind: function (n) { n = String(n).toLowerCase(); for (let i = 0; i < ctx.vpChans.length; i++) if (ctx.vpChans[i].n.toLowerCase() === n) return i; return -1; },
    vpChansSave: function () { return saveOk; },
    chanRowRender: function () {},
    chanStarRender: function () {},
    window: { __vpUndoWriteRefused8851: function (v) { state.gate.push(v); }, toastFail9064: function (m) { said.push(String(m)); } }
  });
  vm.runInContext('(function (gone) ' + undoBody + ')', ctx);
  const gone = { n: 'Lofi Girl', u: '' };
  ctx.__undo = vm.runInContext('(function (gone) ' + undoBody + ')', ctx);
  ctx.__undo(gone);
  return { said: said, gate: state.gate, list: ctx.vpChans };
}

// The store refused the write: the channel comes back off the card, the sentence is gated off, nothing else is said.
const refused = runUndo(false, []);
assert.equal(refused.list.length, 0, 'a refused restore leaves the list as it was: ' + JSON.stringify(refused.list));
assert.deepEqual(refused.gate, [true], 'the gate is set so "Channel restored" is not printed');
assert.equal(refused.said.length, 0, 'and the refused write is not announced as a full list: ' + JSON.stringify(refused.said));

// The write landed: the channel is back and nothing is gated.
const took = runUndo(true, []);
assert.equal(took.list.length, 1, 'a restore the store took puts the channel back');
assert.deepEqual(took.gate, [], 'and does not set the gate');

// The list is full: the channel stays out and the reason is said (round 10090).
const full = [];
for (let i = 0; i < CHAN_CAP; i++) full.push({ n: 'Chan ' + i, u: '' });
const capped = runUndo(true, full);
assert.equal(capped.list.length, CHAN_CAP, 'a full list keeps its ' + CHAN_CAP + ' channels');
assert.deepEqual(capped.gate, [true], 'and the done sentence is gated off');
assert.ok(capped.said.some(function (m) { return m.indexOf('stop at 30') >= 0; }), 'and it says why: ' + JSON.stringify(capped.said));

console.log('PASS the channel Undo asks the store before it says the channel is restored');
