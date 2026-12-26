/* ROUNDMARK (w31, tooling): the big-data record keeps the numbers it was measured at.
   The lane note records four measurements - a 500-item playlist, a 5,300-row import, a refused store write and the
   app-data line - and every number in it came from the code or from a run. A record that drifts from the code is worse
   than no record: the next lane reads it and measures the wrong thing. So this guard reads the note and the page
   together: each number the note states must still be the number the app computes.

   Red on the base because the record is not there at all. Green only while both the note and the code agree, which is the
   point - changing QUEUE_CAP, the recipe's cap or its byte limit without correcting the note turns this red. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const note = fs.readFileSync(path.join(root, 'docs/lane-notes/w31.md'), 'utf8');
const page = require('./page-source.cjs')();

const flat = (t) => t.replace(/\s+/g, ' ');
const section = flat(note.slice(note.indexOf('## The big-data seam, measured')));
const flatPage = flat(page);
assert.ok(section.indexOf('## The big-data seam, measured') === 0, 'the big-data record is in docs/lane-notes/w31.md');

// Each claim is a number the note states and the expression the app computes it from.
const claims = [
  ['the queue cap', /`QUEUE_CAP = (\d+)`/, /QUEUE_CAP\s*=\s*(\d+)/],
  ['the recipe file cap', /maximum 1 MB, (\d+) files/, /p\.files\.length<=(\d+)/],
  ['the recipe byte limit', /the check is ([\d,]+) bytes/, /recipeBytes8864\s*=\s*(\d+)/],
  ['the import size cap', /over (\d+) MB is refused/, /f\.size > (\d+) \* 1024 \* 1024/],
];
for (const [what, inNote, inPage] of claims) {
  const n = section.match(inNote);
  const p = page.match(inPage);
  assert.ok(n, 'the record states ' + what);
  assert.ok(p, 'the app still computes ' + what);
  const want = n[1].replace(/,/g, '');
  assert.equal(String(p[1]).replace(/,/g, ''), want, 'the record and the app disagree on ' + what + ': note says ' + want + ', app says ' + p[1]);
}

// The record's three honest answers and the one defect it names must still be the app's own words.
const sentences = [
  ['the 500-file refusal', 'Invalid playlist recipe. Use a recipe saved by this app (maximum 1 MB, 500 files).'],
  ['the import cap line', 'Not added because the queue is full at '],
  ['the store line', 'Could not save: browser storage is full or blocked.'],
  ['the row-reader line', 'Left out saved rows it could not read: '],
  ['the save sentence round 14137 gave the save paths', 'Could not save the file. Try again.'],
];
for (const [what, sentence] of sentences) {
  assert.ok(section.indexOf(sentence) >= 0, 'the record quotes ' + what);
  assert.ok(flatPage.indexOf(flat(sentence)) >= 0, 'the app still says ' + what + ' (' + JSON.stringify(sentence) + ')');
}

// The history caps the record names are the caps the app offers.
const caps = section.match(/history 20 by default \(([\d/]+) in prefs\)/);
assert.ok(caps, 'the record names the history caps');
assert.ok(page.indexOf('[' + caps[1].split('/').join(', ') + ']') >= 0,
  'the app still offers the history caps the record names (' + caps[1] + ')');

console.log('PASS the big-data record keeps the numbers the app computes');
