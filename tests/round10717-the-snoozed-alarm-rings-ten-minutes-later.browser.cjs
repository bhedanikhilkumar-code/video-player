// Round 10717 (w12, timers lane): the alarm's "Snooze 10 min" promises a second ring ten minutes later, in this tab.
// The sentence is "Snoozed for 10 minutes - keep this tab open, the ring needs it.", and the row's own comment says one
// tap pauses playback and rings again ten minutes later, then the chip hides until the next ring. Nothing measured that
// ten minutes: the chip, the sentence and the ring were all reachable only by waiting, so the promise was untested.
// Measured on the tip with the stub player playing a link: the chip appears when the alarm rings, tapping it pauses the
// player and says its sentence, and ten minutes of the page clock later the alarm rings again, the player is playing
// again and the row says "The snoozed alarm is playing."
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10717-the-snoozed-alarm-rings-ten-minutes-later.browser.cjs
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await boot();
  const chip = () => p.evaluate(() => (document.getElementById('playBtn') || {}).textContent || '');
  const said = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  const snooze = () => p.evaluate(() => {
    const b = document.getElementById('alarmSnoozeBtn311');
    return b ? { there: true, hidden: b.hidden, text: b.textContent } : { there: false };
  });

  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(3000);
  assert.match(await chip(), /Pause/, 'the link is playing before the alarm rings');

  const before = await snooze();
  assert.equal(before.there, true, 'the alarm row carries a snooze chip');
  assert.equal(before.hidden, true, 'and it is hidden until the alarm rings');

  // the ring and the ten-minute wait both live in page timers, so the clock is installed before the snooze is taken
  await p.clock.install();
  await p.evaluate(() => window.__vpAlarmJustRang311());
  const rang = await snooze();
  assert.equal(rang.hidden, false, 'when the alarm rings the chip is offered (' + JSON.stringify(rang) + ')');
  assert.match(rang.text, /Snooze 10 min/, 'and it says what it does (' + rang.text + ')');

  // the toast slot is shared, and badges unlocked by the first play can be speaking when the tap lands, so the
  // sentence is waited for across the queue rather than read once (round 9840's lesson, a toast can be queued).
  // Round 10767 (w12): the wait was ten seconds, and measured here the first play unlocks two badges - "First watch"
  // and "Night owl" - each holding the shared line for its own four seconds, so the snooze sentence came up at 9.25s
  // and any third note pushed it past the window. The promise was kept and the guard called it broken. The budget now
  // covers the queue's own cap (three notes, four seconds each) instead of one note ahead of it.
  const heard = async (re, ms) => {
    for (let i = 0; i < ms / 250; i++) {
      if (re.test(await said())) return true;
      await p.clock.runFor(250);
      await p.waitForTimeout(40);
    }
    return false;
  };
  const snoozedAt = await p.evaluate(() => { document.getElementById('alarmSnoozeBtn311').click(); return Date.now(); });
  await p.waitForTimeout(300);
  assert.equal(await heard(/Snoozed for 10 minutes - keep this tab open, the ring needs it\./, 20000), true,
    'the tap says what was promised (' + await said() + ')');
  assert.equal((await snooze()).hidden, true, 'and the chip hides until the next ring');
  assert.match(await chip(), /Play/, 'and playback is paused (' + await chip() + ')');

  // Round 17497 (w12): the wait used to be one jump - runFor(10 min + 5 s) - and that jump swallowed the line it was
  // looking for: the ring fires inside it, and the note's own four second expiry fires inside it too, so the guard read an
  // empty line after a ring that had happened. Measured on the base: the guard red in 28 s with "()" and the same page, with
  // the jump stopped four seconds short and the line walked through in 250 ms steps, green in 25 s. The app was never wrong;
  // the measurement was. Jump to just before the ring and let heard() walk through it.
  // and the jump is measured from the moment of the tap, not from "now": the sentence above is waited for in 250 ms steps,
  // so the page clock has already moved on by the time this line runs, and a fixed ten minutes would jump past the ring
  const nowAt = await p.evaluate(() => Date.now());
  await p.clock.runFor(Math.max(0, snoozedAt + 10 * 60 * 1000 - nowAt - 4000));
  assert.equal(await heard(/The snoozed alarm is playing\./, 14000), true,
    'ten minutes later the ring comes back (' + await said() + ')');
  assert.match(await chip(), /Pause/, 'and the video is playing again (' + await chip() + ')');
  assert.equal((await snooze()).hidden, false, 'and the chip is offered again for the new ring');

  console.log('PASS the snoozed alarm rings ten minutes later and plays the video again');
});

