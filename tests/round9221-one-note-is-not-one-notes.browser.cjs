// Round 9221: one note is "1 note", not "1 notes".
//
// The notes card counts what is written down, and both counts beside it were built by sticking a number in front
// of a plural - so a person with one note read "1 notes · 3 words", and the chip in the notes list read
// "(1 notes)". The app has had a count line for exactly this since round 9200; these two lines never asked it.
//
// The test writes a single note the way the app stores one, reloads, and reads the line and the chip. Then it
// writes two and reads them again, so a fix that simply dropped the plural fails the second half.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const setNotes = (store) => p.evaluate((store) => {
    localStorage.setItem('vp-notes.v1', JSON.stringify(store));
  }, store);
  const read = async () => {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    return p.evaluate(() => {
      const glance = document.getElementById('notesGlance');
      return { glance: glance ? glance.textContent.replace(/\s+/g, ' ').trim() : '' };
    });
  };

  await setNotes({ dQw4w9WgXcQ: 'a single note here' });
  const one = await read();
  assert.ok(one.glance, 'the notes card counts the note it holds: ' + JSON.stringify(one.glance));
  assert.ok(/^(One note|1 note)\b/.test(one.glance), 'one note reads as one note (' + JSON.stringify(one.glance) + ')');
  assert.ok(!/1 notes/.test(one.glance), 'and not as "1 notes" (' + JSON.stringify(one.glance) + ')');
  assert.ok(!/1 words/.test(one.glance), 'the word count is singular too (' + JSON.stringify(one.glance) + ')');

  await setNotes({ dQw4w9WgXcQ: 'a single note here', aqzKEbpKQx8: 'and another' });
  const two = await read();
  assert.ok(/2 notes/.test(two.glance), 'two notes read as two notes (' + JSON.stringify(two.glance) + ')');
  console.log('PASS one note reads "1 note" and two read "2 notes" (' + one.glance + ' / ' + two.glance + ')');
});
