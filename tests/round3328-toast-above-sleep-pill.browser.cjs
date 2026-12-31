// Round 3328: a toast does not cover the sleep-timer pill.
// The pill sits fixed at the bottom centre (14px up) and every toast sits in the same band
// (18px up), so while a sleep timer was running each toast landed on top of the pill and
// hid the countdown and its +5 / off buttons for as long as it showed - on a phone the
// pill is the only sign the timer is on. While the pill is visible the toast now sits
// above it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  // Round 3400: the pill fades in over .25s and the toast over .18s, so the fixed 300ms and
  // 250ms waits this replaced left only 50-70ms of slack. On a machine running a dozen test browsers
  // the computed opacity was read mid-fade and the "both on screen" check failed on a build
  // where nothing was wrong. Wait for each one to finish fading in instead of guessing.
  const shown = (sel) => p.waitForFunction((s) => {
    const el = document.querySelector(s);
    return !!el && getComputedStyle(el).opacity === '1';
  }, sel, { timeout: 5000 });
  await p.evaluate(() => { document.getElementById('sleepPill').classList.add('show'); });
  await shown('#sleepPill');
  await p.evaluate(() => window.toast('Saved to your library'));
  await shown('#vpToast');
  const r = await p.evaluate(() => {
    const pill = document.getElementById('sleepPill'), toast = document.getElementById('vpToast');
    const a = pill.getBoundingClientRect(), b = toast.getBoundingClientRect();
    return { pillTop: Math.round(a.top), pillBottom: Math.round(a.bottom), toastTop: Math.round(b.top), toastBottom: Math.round(b.bottom), toastOp: getComputedStyle(toast).opacity, pillOp: getComputedStyle(pill).opacity };
  });
  assert.ok(r.toastOp === '1' && r.pillOp === '1', 'both the toast and the pill are on screen (' + JSON.stringify(r) + ')');
  assert.ok(r.toastBottom <= r.pillTop - 2, 'the toast sits above the sleep-timer pill instead of covering it (' + JSON.stringify(r) + ')');
  // Without the pill the toast still sits low, where it belongs.
  await p.evaluate(() => { document.getElementById('sleepPill').classList.remove('show'); });
  await p.waitForFunction(() => getComputedStyle(document.getElementById('sleepPill')).opacity === '0', null, { timeout: 5000 });
  await p.evaluate(() => window.toast('Saved to your library'));
  await shown('#vpToast');
  const r2 = await p.evaluate(() => { const b = document.getElementById('vpToast').getBoundingClientRect(); return Math.round(b.bottom); });
  assert.ok(r2 > r.pillTop, 'with no timer running the toast drops back to the bottom (' + r2 + ' vs pill top ' + r.pillTop + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the toast clears the sleep-timer pill and returns to the bottom without it');
});
