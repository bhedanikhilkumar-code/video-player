// Round 13817 (w3-storage): the notes cap is one number, and the sentence that names it reads it.
//
// Before this round the cap was typed in three places: the backup import's cap check, the paste path's cap check (round 3330
// added it), and the sentence that tells a person how many imported notes were left out - and that sentence took its number
// as an argument to .replace(), so a scan of the literals could not see it. 13712 and 13737 walked past exactly this shape.
//
// Mutation check: type 200 back into any site and this goes red; drop the declaration and it goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

// The page as a browser assembles it - through the helper, never index.html alone.
const html = require('./page-source.cjs')();

// 1. One declaration, at the shipped number.
const decl = html.match(/var NOTES_CAP = (\d+);/g) || [];
assert.equal(decl.length, 1, 'the notes cap is declared once: ' + decl.join(', '));
assert.equal(decl[0], 'var NOTES_CAP = 200;', 'and it is the shipped two hundred: ' + decl[0]);

// 2. Nothing types it any more, and every site reads it.
for (const typed of ['Object.keys(notes).length >= 200',
                     'T("Not added because the notes list is full at {n}: ").replace("{n}", 200)']) {
  assert.equal(html.includes(typed), false, 'no notes site types the cap: ' + typed);
}
assert.ok(html.includes('Object.keys(notes).length >= NOTES_CAP'), 'the import and the paste path read the cap');
assert.ok(html.includes('T("Not added because the notes list is full at {n}: ").replace("{n}", NOTES_CAP)'),
  'the sentence that names the cap reads it');

// 3. Behaviour: the import stops at the cap, counts what it left out, and adds when there is room.
const start = html.indexOf('var nn = 0;');
assert.ok(start > 0, 'the notes import block is where this test expects it');
const end = html.indexOf('var nl = 0;', start);
assert.ok(end > start, 'the notes import block ends where the lyrics import begins');
const block = html.slice(start, end);

function ids(n, prefix) {
  const o = {};
  for (let i = 0; i < n; i++) o[prefix + String(i + 1).padStart(9, '0')] = 'note ' + (i + 1);
  return o;
}
function runImport(store) {
  const ctx = vm.createContext({
    notes: store,
    d: { notes: { zz000000001: 'a new note' } },
    NOTES_CAP: 200,
    notesSave: function () { return true; },
    renderNotes: function () {}
  });
  // ncapN3323 and nn are declared inside the block, so they are local to it: the wrapper hands them back.
  return vm.runInContext('(function () {' + block + ' return { left: ncapN3323, store: notes }; })()', ctx);
}

const full = runImport(ids(200, 'ph'));
assert.equal(full.left, 1, 'a full store leaves the imported note out and counts it: ' + full.left);
assert.equal(Object.keys(full.store).length, 200, 'and the store keeps its two hundred: ' + Object.keys(full.store).length);
assert.equal(full.store.zz000000001, undefined, 'the refused note is not on the device');

const room = runImport(ids(199, 'ph'));
assert.equal(room.left, 0, 'a store with room refuses nothing: ' + room.left);
assert.equal(Object.keys(room.store).length, 200, 'and the imported note is on it');
assert.equal(room.store.zz000000001, 'a new note', 'with its own text');

console.log('PASS the notes cap is one number (200), both cap checks and the sentence read it, and the import stops where it says');
