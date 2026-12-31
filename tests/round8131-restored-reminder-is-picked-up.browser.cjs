/* Round 8131 (w2): does a reminder that arrives by restore ever fire, or does it sit in the store until
   the next load? The answer is that it fires, and the mechanism is worth stating correctly, because
   this file first stated it wrongly.
   The import path dispatches a "vp-remind517-change" event after writing the store, which reconcile518
   listens for, so a restored reminder is reconciled and shown on the spot. What this test covers is
   the case where nothing raises that event at all - a write straight into the store, as a future code
   path or a restore whose dispatch fails could do - and it shows the card still catches it: check517
   re-reads the store every 30 seconds and on a visibility change, so the poll is the safety net under
   the event rather than the only path.
   Answer, driven here: it fires. check517 re-reads the store every 30 seconds (and on a visibility
   change), so a reminder written behind the card's back is picked up by the next poll - no reload and
   no reconcile needed. The test writes a reminder the way an import does, waits for the poll, and
   requires the due card to appear naming that video.
   What this pins is the promise rather than the mechanism: a reminder that arrives by restore is a
   reminder that fires. If the poll is ever replaced by event-driven scheduling, this goes red and the
   next person has to make the restore raise the event. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const seeded = await p.evaluate(() => {
    // Straight to the store, exactly what the import does - no write517, so no reconcile518.
    const at = Date.now() + 2000;
    localStorage.setItem('vp-remind517.v1', JSON.stringify([{ id: 'dQw4w9WgXcQ', title: 'Restored reminder clip', at }]));
    return { at, stored: JSON.parse(localStorage.getItem('vp-remind517.v1')).length };
  });
  assert.equal(seeded.stored, 1, 'the restored reminder is in the store');

  // The card polls every 30 seconds; give it one full cycle plus room for the render.
  const shown = await p.evaluate(async () => {
    for (let i = 0; i < 200; i++) {
      await new Promise((r) => setTimeout(r, 250));
      const card = document.getElementById('remDue517');
      if (card && !card.hidden) return { text: document.getElementById('remDueTx517').textContent, at: Date.now() };
    }
    return null;
  });
  assert.ok(shown, 'the restored reminder came due without a reload');
  assert.match(shown.text, /Restored reminder clip/, 'the due card names the video: ' + shown.text);
  assert.ok(shown.at - seeded.at < 45000, 'it fired on the next poll rather than waiting for a reload: ' + (shown.at - seeded.at) + 'ms after it was due');

  assert.deepEqual(errors, []);
  console.log('PASS a reminder restored straight into the store fires on the next poll (' + (shown.at - seeded.at) + 'ms after due), naming the video, with no reload');
}).catch((e) => { console.error(e); process.exitCode = 1; });
