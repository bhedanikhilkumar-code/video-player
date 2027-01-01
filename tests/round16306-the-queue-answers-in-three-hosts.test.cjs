// Run: node tests/round16306-the-queue-answers-in-three-hosts.test.cjs
// Round 16306 (lane w27): the queue card answers in three different elements, and the lane notes say which. Two guards
// written against the wrong one read silence where the app had spoken - the clean-up chips answer in #libError or
// #vpToast, and the "+ Add to queue" chip's refusal lands in #linkError ("1 left out - the queue holds 50 videos.").
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const notes = fs.readFileSync(path.resolve(__dirname, '..', 'docs', 'lane-notes', 'library.md'), 'utf8');
const at = notes.indexOf('## Round 16306 (lane w27): the queue answers in three hosts');
assert.ok(at >= 0, 'the lane notes have a section on which host each queue answer lands in');
const body = notes.slice(at, at + 2500);
for (const host of ['#libError', '#vpToast', '#linkError']) {
  assert.ok(body.indexOf(host) >= 0, 'the note names ' + host + ': ' + body.slice(0, 200));
}
assert.match(body, /clean-up chips/, 'it says which chips answer in the card lines: ' + body.slice(0, 200));
assert.match(body, /Add to queue/, 'and which chip answers in the link card: ' + body.slice(0, 200));
console.log('PASS the queue answers in three hosts, and the lane notes say which');
