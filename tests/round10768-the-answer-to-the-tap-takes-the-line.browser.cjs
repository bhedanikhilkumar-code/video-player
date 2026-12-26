// Round 10768 (w12, timers lane): the alarm's snooze confirmation waits behind whatever is already speaking.
//
// The promise: a person taps "Snooze 10 min" and the row says "Snoozed for 10 minutes - keep this tab open, the ring
// needs it." Measured on the tip (2026-12-20): with the first play's two badge notes on the shared line, the tap is
// taken - the chip hides at once and playback pauses - but the sentence that answers it arrives 9.25s later, after both
// badges have had their four seconds. The person asked a question and the app answered with something else.
//
// Round 9062's rule already covers this kind of note: a note that answers something the person just picked takes the
// line at once, and the note it displaces goes back in the queue rather than being lost. Twelve other confirmations
// already pass { now: true }; this one does not.
//
// What this guard holds: the answer to the tap is on the line within a second of page clock, and the badge it displaces
// is still read afterwards - a note that takes the line must not eat what it interrupted.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await boot();
  const said = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  const chipHidden = () => p.evaluate(() => {
    const b = document.getElementById('alarmSnoozeBtn311');
    return b ? b.hidden : null;
  });

  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(3000);
  const beforeTap = await said();
  assert.match(beforeTap, /Badge unlocked/, 'a badge is speaking when the tap lands (' + beforeTap + ')');

  await p.clock.install();
  await p.evaluate(() => window.__vpAlarmJustRang311());
  await p.waitForTimeout(200);
  await p.evaluate(() => document.getElementById('alarmSnoozeBtn311').click());

  // the answer to the tap: on the line inside a second of page clock
  const want = /Snoozed for 10 minutes - keep this tab open, the ring needs it\./;
  let heardAt = -1;
  for (let i = 0; i < 4; i++) {
    await p.clock.runFor(250);
    await p.waitForTimeout(40);
    if (want.test(await said())) { heardAt = (i + 1) * 250; break; }
  }
  assert.equal((await chipHidden()), true, 'the tap is taken');
  assert.notEqual(heardAt, -1,
    'the tap is answered on the line at once, not after the badges (' + (await said()) + ')');

  // and the badge it displaced is still read, rather than dropped
  let badgeBack = false;
  for (let i = 0; i < 60; i++) {
    await p.clock.runFor(250);
    await p.waitForTimeout(40);
    if (/Badge unlocked/.test(await said())) { badgeBack = true; break; }
  }
  assert.equal(badgeBack, true, 'the badge the answer displaced is read afterwards (' + (await said()) + ')');

  console.log('PASS the snooze confirmation takes the line at once (' + heardAt + 'ms) and the badge it displaces is still read');
});
