// Round 9841 (timers lane): the snooze chip's accessible name promised the opposite of what two of its taps do.
// A snoozed Watch later row carries a chip whose aria-label was "Snoozed - tap to wake it sooner" in every snoozed
// state, but the tap cycles 1 day -> 3 days -> a week -> awake (laterSnoozeCycle), so the first two taps put the
// video further away than it was and only the third wakes it. A screen-reader user was told the one thing that was
// not going to happen.
// What is measured, driven through the row's own chip: the name of each of the three taps is the sentence that tap
// produces, the store moves with the name (a day -> three days -> a week -> no snooze), and the tap that wakes it
// says "Back in Watch later". The load-time wake-up (a snooze that expires while the app is closed) is not covered
// here and is named as unmeasured in docs/lane-notes/timers.md.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9841-the-snooze-chip-names-the-tap-it-makes.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const DAY = 864e5;
  const seed = (aheadMs) => p.evaluate((ms) => localStorage.setItem('vp-library.v1', JSON.stringify({
    queue: [], favs: [], hist: [],
    later: [{ id: 'dQw4w9WgXcQ', title: 'Snoozed video', ts: Date.now(), snoozeUntil: Date.now() + ms }],
  })), aheadMs);
  const chip = () => p.evaluate(() => {
    const c = document.querySelector('.snooze-chip');
    const t = document.getElementById('vpToast');
    return c ? {
      aria: c.getAttribute('aria-label'),
      text: c.textContent,
      until: (JSON.parse(localStorage.getItem('vp-library.v1')).later[0] || {}).snoozeUntil || 0,
      toast: (t ? t.textContent : '').replace(/\s+/g, ' ').trim(),
    } : null;
  });
  const openLibrary = async () => {
    if (await p.locator('#library').evaluate((e) => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  };

  await seed(DAY);
  await boot();
  await openLibrary();
  const day = await chip();
  assert.ok(day, 'the snoozed row has its chip');
  assert.ok(day.aria.endsWith('Snoozed for 3 days: Snoozed video'), 'with a day left, the name is the sentence the tap produces (' + JSON.stringify(day) + ')');

  await p.evaluate(() => document.querySelector('.snooze-chip').click());
  await p.waitForTimeout(200);
  const three = await chip();
  assert.ok(three.aria.endsWith('Snoozed for a week: Snoozed video'), 'with three days left, the name is the next sentence (' + JSON.stringify(three) + ')');
  assert.ok(Math.abs(three.until - (Date.now() + 3 * DAY)) < 120000, 'the store really holds three days (' + new Date(three.until).toISOString() + ')');

  await p.evaluate(() => document.querySelector('.snooze-chip').click());
  await p.waitForTimeout(200);
  const week = await chip();
  assert.ok(week.aria.endsWith('Back in Watch later: Snoozed video'), 'with a week left, the name says the tap wakes it (' + JSON.stringify(week) + ')');
  assert.ok(Math.abs(week.until - (Date.now() + 7 * DAY)) < 120000, 'the store really holds a week (' + new Date(week.until).toISOString() + ')');

  await p.evaluate(() => document.querySelector('.snooze-chip').click());
  await p.waitForFunction(() => /Back in Watch later/.test(document.getElementById('vpToast').textContent), null, { timeout: 8000 });
  const awake = await chip();
  assert.equal(awake.until, 0, 'the third tap wakes it (' + JSON.stringify(awake) + ')');
  assert.ok(awake.aria.endsWith('Snooze this video for later: Snoozed video'), 'and the name is the awake one again (' + awake.aria + ')');
  assert.ok(/Back in Watch later/.test(awake.toast), 'the tap says what happened (' + awake.toast + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the snooze chip names the tap it makes, and the wake-up says the video is back');
}).catch((e) => { console.error(e); process.exitCode = 1; });
