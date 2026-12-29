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

/* Round 16303 (w19): the declaration moved to 120 s on two quiet-box measurements (113 s and 111 s on 2026-12-30), and
   the note now carries that measurement below the night it was written about. This test pins the pair instead of the number:
   whatever the line declares must be the number the note's latest measurement supports, so raising the budget without a
   measurement still fails here. */
test('the declaration and the note agree on the number the quiet-box measurement supports', () => {
  const guard = fs.readFileSync(path.join(ROOT, 'tests', 'round13878-the-qr-code-lands-in-view.browser.cjs'), 'utf8');
  const note = fs.readFileSync(NOTES, 'utf8');
  const m = guard.split('\n').slice(0, 3).join('\n').match(/GUARD-BUDGET: (\d+) s/);
  assert.ok(m, 'the guard declares a budget at all');
  assert.ok(Number(m[1]) >= 120, 'the declaration is under the 113 s and 111 s measured on 2026-12-30: ' + m[1] + ' s');
  assert.match(note, /113 s and 111 s/, 'the note carries the measurement the declaration rests on');
  assert.match(note, /declaration is 120 s now/, 'and names the number the declaration moved to');
});
