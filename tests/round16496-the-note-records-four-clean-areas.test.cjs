// Round 16496 (w11): the lane note records the four local-player areas measured clean on 30 Dec, so the next lane does not
// spend an hour re-measuring them, and says plainly which areas were NOT finished.
// GUARD-BUDGET: 5 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const note = fs.readFileSync('docs/lane-notes/w11.md', 'utf8');
const at = note.indexOf('## Round 16496 (w11): four local-player areas measured clean');
assert.ok(at > 0, 'the lane note has the section');
const sec = note.slice(at);
for (const [what, needle] of [
  ['the repeat row', 'three passes for three'],
  ['frame steps and the jump form', 'Use m:ss or h:mm:ss within this file.'],
  ['the equalizer', 'Bass boost 7/1/0'],
  ['saved practice loops', 'Chorus'],
]) {
  assert.ok(sec.includes(needle), what + ' is recorded with its measurement: ' + JSON.stringify(needle));
}
assert.match(sec, /Not finished: the trim chips/, 'the note says which areas were not measured');
assert.match(sec, /raced the app\s+rebuilding the card/, 'the note says why that probe proved nothing');
console.log('round16496: the lane note records four local-player areas measured clean, and what was not finished');
