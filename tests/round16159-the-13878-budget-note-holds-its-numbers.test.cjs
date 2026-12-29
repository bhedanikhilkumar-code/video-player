// Round 16159 (w19): the note about 13878 says what was measured, on what box, and what was decided.
//
// The guard is the record: a budget that is over on a loaded box must be written down with its numbers, so the next person
// reads the decision instead of re-deriving it - and so nobody "fixes" it by raising the declaration.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const NOTES = path.join(ROOT, 'docs', 'lane-notes', 'w19.md');

test('the lane notes carry the 13878 measurement, the box it was taken on, and the decision', () => {
  const text = fs.readFileSync(NOTES, 'utf8');
  const at = text.indexOf('13878: green, and over its declared budget on a loaded box');
  assert.ok(at > 0, 'the note is in the file');
  const note = text.slice(at, at + 1400);
  assert.match(note, /57\.3 s/, 'the recorded loaded measurement is named');
  assert.match(note, /about 20 s idle/, 'and the idle one');
  assert.match(note, /111 s/, 'and what this run really took');
  assert.match(note, /1 CPU/, 'and the box it was taken on');
  assert.match(note, /zombie|chrome processes/, 'and the strays that made it slow');
  assert.match(note, /declaration stays at 90 s/, 'and the decision not to raise it');
  assert.match(note, /nightly sweep/, 'and where a real number would come from');
});

test('the guard itself still declares 90 s, so the note and the file agree', () => {
  const guard = fs.readFileSync(path.join(ROOT, 'tests', 'round13878-the-qr-code-lands-in-view.browser.cjs'), 'utf8');
  assert.match(guard.split('\n').slice(0, 3).join('\n'), /GUARD-BUDGET: 90 s/,
    'the declaration is still 90 s - the note explains it, it does not replace it');
});
