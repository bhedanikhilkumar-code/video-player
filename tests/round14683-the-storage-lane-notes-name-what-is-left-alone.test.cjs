// Guard: the storage lane's notes name the recent rounds and say what an import leaves alone on purpose.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const note = fs.readFileSync(path.join(__dirname, '..', 'docs', 'lane-notes', 'w3.md'), 'utf8');
for (const round of ['14587', '14599', '14614', '14640', '14652']) {
  assert.ok(note.includes('## Round ' + round + ' (w3-storage)'), 'the notes carry round ' + round);
}
const at = note.indexOf('## Left alone on purpose');
assert.ok(at > 0, 'the notes carry the section that says what is left alone');
const section = note.slice(at);
for (const store of ['vp-playback-cues.v1', 'vp-ytcues.v1', 'vp-srtwritten.v1']) {
  assert.ok(section.includes(store), 'the section names ' + store);
}
assert.ok(/rebuilt/.test(section), 'the section says the cue stores are rebuilt from subtitles');
assert.ok(/marker/.test(section), 'the section says the srt store is a marker');
assert.ok(section.includes('vp-suboff.v1') && section.includes('vp-lpview.v1') && section.includes('vp-lock288.v1'),
  'the section names the three stores that are merged instead');
console.log('PASS the storage lane notes name the recent rounds and what is left alone on purpose');
