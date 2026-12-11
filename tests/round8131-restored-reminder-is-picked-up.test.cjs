/* Round 8131 (w2): a restore writes the reminder store straight to localStorage, and the reminder card
   is driven by a poll rather than by that write - reconcile518 runs from the card's own save path and
   from the storage event, and an import in the same tab raises neither. So the question was whether a
   reminder that comes back from a backup ever fires without a reload, or sits in the store until the
   next load.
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
