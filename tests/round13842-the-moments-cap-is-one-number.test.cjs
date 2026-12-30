// Round 13842 (w3-storage): the moments cap is one number, and every sentence that names it reads it.
//
// Before this round the per-video moments cap was typed in the comparisons that refuse a moment, in the trim the merge keeps,
// and in four sentences a person reads - "Moment list is full (30).", "This video already has 30 moments. Remove one first.",
// "The moments list is full at 30 - delete one first." and "skipped: a video keeps up to 30 moments." Two of those are
// translated keys with the number inside the key, so the composed string has to be byte for byte the old key at the shipped cap.
//
// Mutation check: type 30 back into any site and this goes red; drop the declaration and it goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

// The page as a browser assembles it - through the helper, never index.html alone.
const html = require('./page-source.cjs')();

// 1. One declaration, at the shipped number.
const decl = html.match(/var MOMENT_CAP = (\d+);/g) || [];
assert.equal(decl.length, 1, 'the moments cap is declared once: ' + decl.join(', '));
assert.equal(decl[0], 'var MOMENT_CAP = 30;', 'and it is the shipped thirty: ' + decl[0]);

// 2. Nothing types it any more, and every site reads it.
for (const typed of ['arr.length >= 30',
                     'a2.length < 30',
                     'kept1020.slice(0, 30)',
                     'T("Moment list is full (30).")',
                     'return "Moment list is full (30).";',
                     'T("This video already has 30 moments. Remove one first.")',
                     'T("The moments list is full at 30 - delete one first.")',
                     'T("skipped: a video keeps up to 30 moments.")']) {
  assert.equal(html.includes(typed), false, 'no moments site types the cap: ' + typed);
}
for (const reads of ['arr.length >= MOMENT_CAP',
                     'a2.length < MOMENT_CAP',
                     'kept1020.slice(0, MOMENT_CAP)',
                     'T("Moment list is full (" + MOMENT_CAP + ").")',
                     'T("The moments list is full at " + MOMENT_CAP + " - delete one first.")']) {
  assert.ok(html.includes(reads), 'the site reads the cap: ' + reads);
}
// The translated keys keep their text: the composed string at the shipped cap is the key the rows carry.
assert.ok(html.includes('"Moment list is full (30).": ['), 'the translated row for the full-list sentence is untouched');
assert.ok(html.includes('"The moments list is full at 30 - delete one first.": ['),
  'the translated row for the import sentence is untouched');

// 3. Behaviour: an import stops at the cap, counts what it left out, and fills a store with room.
const start = html.indexOf('var mn = 0;');
assert.ok(start > 0, 'the moments import block is where this test expects it');
const end = html.indexOf('var nn = 0;', start);
assert.ok(end > start, 'the moments import block ends where the notes import begins');
const block = html.slice(start, end);

const VID = 'aaaaaaaaaaa';
function store(n) {
  const o = {};
  const arr = [];
  for (let i = 0; i < n; i++) arr.push({ t: i + 1, name: 'm' + (i + 1) });
  o[VID] = arr;
  return o;
}
function runImport(marks) {
  const ctx = vm.createContext({
    marks: marks,
    d: { moments: (function () { const o = {}; o[VID] = [{ t: 500, name: 'imported' }]; return o; })() },
    MOMENT_CAP: 30,
    window: { __vpStatedTime: function (t) { return t; } },
    marksSave: function () { return true; },
    renderMarks: function () {}
  });
  // mcapN3325 and mn are declared inside the block, so they are local to it: the wrapper hands them back.
  return vm.runInContext('(function () {' + block + ' return { left: mcapN3325, store: marks }; })()', ctx);
}

const full = runImport(store(30));
assert.equal(full.left, 1, 'a full list leaves the imported moment out and counts it: ' + full.left);
assert.equal(full.store[VID].length, 30, 'and the video keeps its thirty: ' + full.store[VID].length);
assert.equal(full.store[VID].some(function (m) { return m.t === 500; }), false, 'the refused moment is not on the device');

const room = runImport(store(29));
assert.equal(room.left, 0, 'a list with room refuses nothing: ' + room.left);
assert.equal(room.store[VID].length, 30, 'and the imported moment is on it');
assert.equal(room.store[VID].some(function (m) { return m.t === 500; }), true, 'with its own time');

console.log('PASS the moments cap is one number (30), every comparison and sentence reads it, and the import stops where it says');
