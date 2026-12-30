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

  // Round 16225 (w2): this guard used a fake clock, and the clock was the thing it measured. Installed after the badge
  // had already started its four seconds on a real timer, runFor advanced only the timers the install replaced, so the
  // badge's own second never arrived while the guard was looking and a working app read as one that ate the note. Both
  // promises here are about wall-clock seconds - "on the line at once", "still read afterwards" - so the guard now reads
  // the real clock: measured on this tree, the answer is on the line at 505 ms and the displaced badge is back at 4590 ms.
  await p.evaluate(() => window.__vpAlarmJustRang311());
  await p.waitForTimeout(200);
  const tappedAt = Date.now();
  await p.evaluate(() => document.getElementById('alarmSnoozeBtn311').click());

  // the answer to the tap: on the line inside a second
  const want = /Snoozed for 10 minutes - keep this tab open, the ring needs it\./;
  const onLine = (re) => p.waitForFunction((src) => new RegExp(src).test(((document.getElementById('vpToast') || {}).textContent) || ''), re.source, { timeout: 1500 });
  let heardAt = -1;
  try { await onLine(want); heardAt = Date.now() - tappedAt; } catch (e) { /* the line below says what it did say */ }
  assert.equal((await chipHidden()), true, 'the tap is taken');
  assert.notEqual(heardAt, -1,
    'the tap is answered on the line at once, not after the badges (' + (await said()) + ')');

  // and the badge it displaced is still read, rather than dropped
  let badgeBack = false;
  try {
    // 30 s, not 15: the return is a queue timer, and on a loaded box the same 4.6 s came back at 46 s of guard time with the
    // badge still not read (measured in a landing's pool at 315 zombie processes). The promise is "still read afterwards",
    // not "read inside a quarter of a minute", so the wait is generous and the assertion is about the note, not the clock.
    await p.waitForFunction(() => /Badge unlocked/.test(((document.getElementById('vpToast') || {}).textContent) || ''), null, { timeout: 30000 });
    badgeBack = true;
  } catch (e) { /* the line below says what it did say */ }
  assert.equal(badgeBack, true, 'the badge the answer displaced is read afterwards (' + (await said()) + ')');

  console.log('PASS the snooze confirmation takes the line at once (' + heardAt + 'ms) and the badge it displaces is still read (' + (Date.now() - tappedAt) + 'ms)');
});
