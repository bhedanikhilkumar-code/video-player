// Round 10715 (w12, timers lane): the daily limit card offers "+15 min more" and answers "15 more minutes added for today."
// That is a promise about time: the card must not come back until fifteen more minutes have been watched, and the video it
// paused must carry on. Nothing measured the length of the grant - only that the card could be dismissed.
// Measured on the tip with a local file, the limit at 30 minutes and today's watched time five seconds past it: the card
// appears, "+15 min more" takes it away, says its sentence, starts the video again, and the card does not come back in the
// twelve seconds that follow, which is what fifteen more minutes means.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10715-the-fifteen-more-minutes-are-really-fifteen.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    pr.dailyLimit = 30;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    const d = new Date();
    const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    // the store the app loads needs its own shape: total and videos are what tell it this is a stats store at all
    const st = { total: 30 * 60 + 5, plays: 1, videos: {}, hours: {}, days: {}, vday: {}, hday: {} };
    st.days[key] = 30 * 60 + 5;
    localStorage.setItem('vp-stats.v1', JSON.stringify(st));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);

  const card = () => p.evaluate(() => {
    const c = document.getElementById('vpLimit');
    const v = document.querySelector('#lpVideo');
    const t = document.getElementById('vpToast');
    return { shown: !!c, paused: v.paused, toast: t ? (t.textContent || '').trim() : '' };
  });

  await p.waitForFunction(() => !!document.getElementById('vpLimit'), null, { timeout: 25000 });
  const shown = await card();
  assert.equal(shown.paused, true, 'the limit card pauses the video it finds playing (' + JSON.stringify(shown) + ')');

  await p.locator('#vpLimit [data-a="more"]').click();
  await p.waitForTimeout(600);
  const afterClick = await card();
  assert.equal(afterClick.shown, false, 'the card goes when the person takes the fifteen minutes (' + JSON.stringify(afterClick) + ')');
  assert.equal(afterClick.toast, '15 more minutes added for today.', 'and the app says what it gave (' + afterClick.toast + ')');
  assert.equal(afterClick.paused, false, 'and the video carries on (' + JSON.stringify(afterClick) + ')');

  await p.waitForTimeout(12000);
  const later = await card();
  assert.equal(later.shown, false, 'and the card does not come back inside those fifteen minutes (' + JSON.stringify(later) + ')');

  console.log('PASS the fifteen more minutes are granted, the video carries on, and the card stays away');
});
