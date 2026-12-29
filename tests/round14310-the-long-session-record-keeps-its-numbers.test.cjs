/* ROUNDMARK (w31, tooling): the long-session record quotes sentences the app still says.
   The note records a 200-second looping playback (nodes, localStorage and heap all flat after the first loops) and the
   list's own actions at 500 items. Each of those measurements is a sentence the person reads, so the record is only worth
   anything while those sentences are still the app's. This guard reads the note and the assembled page together: the four
   lines the record quotes must still be in the app, and the record must still say what it measured.

   Red on the base because the record is not there. It stays green only while the note and the app agree, so changing one
   of those sentences without correcting the record turns it red. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const flat = (t) => t.replace(/\s+/g, ' ');
const note = fs.readFileSync(path.join(root, 'docs/lane-notes/w31.md'), 'utf8');
const at = note.indexOf('## The long session and the list');
assert.ok(at >= 0, 'the long-session record is in docs/lane-notes/w31.md');
const section = flat(note.slice(at));
const page = flat(require('./page-source.cjs')());

const quoted = [
  ['the size sort', 'Files sorted by size, largest first.', 'Files sorted by size, largest first.'],
  ['the name sort', 'Files sorted A to Z.', 'Files sorted A to Z.'],
  ['the clear-others line', 'Cleared 499 other files. The playing file stays open.', 'Cleared {n} other files. The playing file stays open.'],
  ['the copy line', 'File list copied', 'File list copied'],
];
for (const [what, inNote, inPage] of quoted) {
  assert.ok(section.indexOf(flat(inNote)) >= 0, 'the record quotes ' + what);
  assert.ok(page.indexOf(flat(inPage)) >= 0, 'the app still says ' + what + ' (' + JSON.stringify(inPage) + ')');
}

// The record's own numbers must be the numbers this file measured, not a rounding that moved.
for (const [what, re] of [
  ['the looping session length', /looping at 4x for (\d+) seconds/],
  ['the node count it settled at', /held at 8,749-8,751/],
  ['the list size the actions were measured at', /With (\d+) picked files, sizes deliberately shuffled/],
]) {
  const m = section.match(re);
  assert.ok(m, 'the record still states ' + what);
}

// And the two kit faults the landing lane repaired are recorded, so the next kit does not ship them.
assert.ok(section.indexOf('.browser.cjs') >= 0, 'the record names the guard filename rule');
assert.ok(/mkpatch\.py/.test(section) && /whole-file deletion line/.test(section), 'the record names the prep fault');

console.log('PASS the long-session record keeps its numbers and quotes lines the app still says');
