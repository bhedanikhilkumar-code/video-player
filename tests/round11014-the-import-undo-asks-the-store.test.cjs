// Round 11014 (worker 11): the "Channels imported" Undo said the import was undone over a store that refused the write.
//
// The Undo that follows "Channels imported: N" puts the whole previous list back and called vpChansSave() without reading the
// answer. Round 10008 read that answer on the import itself and put its rows back; the Undo beside it did not, so a device that
// refuses the write left the card showing the old list over a store that kept the imported one, said "Channel import undone.",
// and the imported channels were back at the next open. It is the last saved-channel write in the app that did not ask.
//
// Mutation check: put the branch back to "restore, save, return" and the refused case goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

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

// The import Undo is the callback inside the "Channels imported" toast - the one that puts the previous list back.
const marker = 'toastUndo(T("Channels imported: {n}")';
const at = html.indexOf(marker);
assert.ok(at > 0, 'the import Undo is where this test expects it');
let cbBody = null;
for (let from = at; from < html.length;) {
  const next = html.indexOf('function () {', from);
  if (next < 0) break;
  const body = html.slice(html.indexOf('{', next), closeOf(html, next));
  if (body.indexOf('before.forEach') >= 0) { cbBody = body; break; }
  from = next + 1;
}
assert.ok(cbBody, 'the Undo callback that restores the previous list is where this test expects it');

function runUndo(saveOk) {
  const said = [];
  const state = { gate: [] };
  const ctx = vm.createContext({
    T: function (x) { return x; },
    toastFail9064: function (m) { said.push(String(m)); },
    vpChans: [{ n: 'Imported A', u: '' }, { n: 'Imported B', u: '' }],
    before: [{ n: 'Old One', u: '' }],
    vpChansSave: function () { return saveOk; },
    chanRowRender: function () {},
    chanStarRender: function () {},
    window: { __vpUndoWriteRefused8851: function (v) { state.gate.push(v); }, toastFail9064: function (m) { said.push(String(m)); } }
  });
  const undo = vm.runInContext('(function () ' + cbBody + ')', ctx);
  undo();
  return { said: said, gate: state.gate, list: ctx.vpChans };
}

// Refused: the imported list comes back, the sentence is gated, and the app's own storage line is spoken.
const refused = runUndo(false);
assert.deepEqual(refused.list.map(function (c) { return c.n; }), ['Imported A', 'Imported B'], 'a refused Undo leaves the list as the store holds it: ' + JSON.stringify(refused.list));
assert.deepEqual(refused.gate, [true], 'the gate is set so "Channel import undone" is not printed');
assert.ok(refused.said.some(function (m) { return m.indexOf('Could not save') >= 0; }), 'and the app says the save was refused: ' + JSON.stringify(refused.said));

// Landed: the previous list is back and nothing is gated.
const took = runUndo(true);
assert.deepEqual(took.list.map(function (c) { return c.n; }), ['Old One'], 'a write the store took restores the previous list');
assert.deepEqual(took.gate, [], 'and does not set the gate');
assert.equal(took.said.length, 0, 'and says nothing else: ' + JSON.stringify(took.said));

console.log('PASS the import Undo asks the store before it says the import was undone');
