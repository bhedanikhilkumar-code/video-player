// Round 16611 (w11): the lane note records eight local-player areas measured clean on 30 Dec, and corrects 16496's claim
// that the trim chips, Next end and Play once could not be measured.
// GUARD-BUDGET: 5 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const note = fs.readFileSync('docs/lane-notes/w11.md', 'utf8');
const at = note.indexOf('## Round 16611 (w11): eight local-player measurements');
assert.ok(at > 0, 'the lane note has the section');
const sec = note.slice(at);
for (const [what, needle] of [
  ['gain', '250% and 210% show it'],
  ['chapters', '0:09 · Chapter 2'],
  ['subtitles', 'Subtitles loaded: cues9527.vtt (4 lines)'],
  ['the ladder', 'now 1.1x'],
  ['the sleep timer', '+10 min - Pauses in 15:00'],
  ['remember this loop', 'the loop came back after a reload'],
  ['the practice-loop cap', 'You can save 12 loops per video. Remove one first.'],
  ['the three controls 16496 left open', '16539, 16518'],
]) {
  assert.ok(sec.includes(needle), what + ' is recorded with its measurement: ' + JSON.stringify(needle));
}
assert.match(sec, /Correction to 16496/, 'the note corrects 16496');
assert.match(sec, /process\.chdir\(path\.join\(__dirname, '\.\.'\)\)/, 'the correction names the cause');
console.log('round16611: the lane note records eight clean areas and corrects 16496');
