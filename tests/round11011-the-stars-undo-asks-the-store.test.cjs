// Round 11011 (worker 11): the star's Undo said "Channel restored" over a store that refused the write.
//
// The star on the info card removes the same channel the chip row removes and offers the same Undo. Round 10091 taught that
// Undo to ask whether the list had room; round 11010 taught the chip row's Undo to ask what the save returned. The star's copy
// was left behind: it pushes the channel back, calls vpChansSave() and ignores the answer, so a device that refuses the write
// leaves the channel on the card and the store without it, and "Channel restored" prints over both.
//
// Mutation check: put the branch back to "splice, save, return" and the refused case goes red.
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

// The star's Undo is the second "Channel removed" Undo in the page: the chip row's comes first.
const starStart = html.indexOf('if (chanStarBtn) chanStarBtn.addEventListener("click", function ()');
assert.ok(starStart > 0, 'the star handler is where this test expects it');
const undoAt = html.indexOf('toastUndo(T("Channel removed"), function () {', starStart);
assert.ok(undoAt > starStart, 'the star offers the same Undo as the chip row');
const undoBody = html.slice(html.indexOf('{', undoAt), closeOf(html, undoAt));

function runUndo(saveOk, held, at) {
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
  const undo = vm.runInContext('(function (goneC, i) ' + undoBody + ')', ctx);
  undo({ n: 'Lofi Girl', u: '' }, at === undefined ? 0 : at);
  return { said: said, gate: state.gate, list: ctx.vpChans };
}

// The store refused the write: the channel comes back off the card and the sentence is gated off.
const refused = runUndo(false, []);
assert.equal(refused.list.length, 0, 'a refused restore leaves the list as it was: ' + JSON.stringify(refused.list));
assert.deepEqual(refused.gate, [true], 'the gate is set so "Channel restored" is not printed');
assert.equal(refused.said.length, 0, 'and nothing is announced: ' + JSON.stringify(refused.said));

// The write landed: the channel is back at the place it came from and nothing is gated.
const took = runUndo(true, [{ n: 'Jazz Cafe', u: '' }], 1);
assert.equal(took.list.length, 2, 'a restore the store took puts the channel back');
assert.equal(took.list[1].n, 'Lofi Girl', 'at the index it was removed from: ' + JSON.stringify(took.list));
assert.deepEqual(took.gate, [], 'and does not set the gate');

// The list is full: the channel stays out and the reason is said (round 10091).
const full = [];
for (let i = 0; i < CHAN_CAP; i++) full.push({ n: 'Chan ' + i, u: '' });
const capped = runUndo(true, full, 0);
assert.equal(capped.list.length, CHAN_CAP, 'a full list keeps its ' + CHAN_CAP + ' channels');
assert.deepEqual(capped.gate, [true], 'and the done sentence is gated off');
assert.ok(capped.said.some(function (m) { return m.indexOf('stop at 30') >= 0; }), 'and it says why: ' + JSON.stringify(capped.said));

console.log('PASS the star\'s Undo asks the store before it says the channel is restored');
