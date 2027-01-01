// Round 12781 (w3-storage): the three moment undos ask the write before they claim a restore.
//
// marksSave() has answered true or false since round 7424, and the Undo helper withholds its done message only when
// libWriteRefused8851 says the write was refused. Three moment undos called marksSave() and threw the answer away, so
// on a full device the moment went back in memory, the device kept the old collection, and the undo said it was
// restored - the next open showed it where it was.
//
// Round7429 found the third one (the only site with a toast in the same statement) and stopped at "no result kept".
// This asks the question of all three at once, keyed on the sentence each undo ends with, because that sentence is
// what the person reads when they press Undo: an undo that saves through marksSave() has to keep the answer and has to
// set the flag on a refusal, or its own sentence is a claim the device did not keep.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const DONE = ['T("Moment restored")', 'T("Moments restored")', 'T("Moments back in place")'];
DONE.forEach(function (done) {
  const at = src.indexOf(done);
  assert.ok(at > 0, 'the undo still ends in its own sentence: ' + done);
  const body = src.slice(Math.max(0, at - 900), at);
  assert.ok(body.indexOf('marksSave()') >= 0, 'and still saves through marksSave(): ' + done);
  const keep = body.match(/var (\w+) = marksSave\(\)/);
  assert.ok(keep, 'the undo keeps what the write answered: ' + done);
  assert.ok(body.indexOf('if (' + keep[1] + ' === false)') >= 0,
    'and asks that answer before it claims the restore: ' + done);
  assert.ok(body.indexOf('libWriteRefused8851 = true') >= 0,
    'and withholds its own sentence when the device refused: ' + done);
});
console.log('PASS all ' + DONE.length + ' moment undos ask the write before they claim a restore');
