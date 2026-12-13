// Round 9074: a refusal waited its turn behind a note about something else.
//
// The toast writer has three lanes (rounds 9281, 9062): a note answering a pick or carrying {fail} takes the
// line at once, a note of the same kind replaces in place, and everything else queues. Twenty-seven refusals
// of the "Load a video first, then ..." family were written with the plain queueing lane, so pressing S with
// nothing open showed "Theme: Dark" for the theme note's full life and only then said what S could not do.
// A person reads the wrong sentence against the action they just took.
//
// They answer the person's action, so they take the line now. The static half of this test keeps a new one
// from being written the old way, and the driven half proves the sentence is on screen while it matters.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
assert.equal((src.match(/toast\(T\("Load a video first/g) || []).length, 0,
  'no refusal of the "Load a video first" family is written with the queueing lane');

const note = (p) => p.evaluate(() => {
  const el = document.getElementById('vpToast');
  return el && el.classList.contains('show') ? el.textContent.replace(/\s+/g, ' ').trim() : '';
});

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();                                     // nothing open
  await p.waitForTimeout(600);

  // A note of its own kind, then a refusal straight after it.
  await p.keyboard.press('d');
  await p.waitForTimeout(200);
  const first = await note(p);
  assert.match(first, /Theme/, 'the theme note is on screen (' + first + ')');

  await p.keyboard.press('s');
  await p.waitForTimeout(350);
  const soon = await note(p);
  assert.match(soon, /Load a video first/,
    'the refusal takes the line instead of waiting behind the theme note (' + soon + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a refusal takes the line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
