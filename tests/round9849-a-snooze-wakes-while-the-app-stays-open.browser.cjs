// Round 9849 (timers lane): the snooze promised "back" and only came back if something repainted the list. The wake-up
// check rode every repaint, and an open page schedules none, so a row whose time arrived while the app sat open stayed
// dimmed with its stamp and no note. Measured before the fix: a row with four seconds left was still dimmed and still
// stamped eleven seconds later, and the app said nothing.
// Now the same question is asked on a ten-second clock and repaints only when one is due, so an open page keeps the
// promise its own row made. This test touches nothing between the seed and the wake: no click, no reload, no tab.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9849-a-snooze-wakes-while-the-app-stays-open.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], hist: [],
      later: [{ id: 'dQw4w9WgXcQ', title: 'Wakes while open', ts: Date.now() - 7200000, snoozeUntil: Date.now() + 9000 }],
    }));
  });
  await p.addInitScript(() => {
    window.__said = [];
    setInterval(() => {
      const t = document.getElementById('vpToast');
      const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (txt && window.__said.indexOf(txt) < 0) window.__said.push(txt);
    }, 100);
  });
  await boot();
  const state = () => p.evaluate(() => ({
    rows: Array.prototype.map.call(document.querySelectorAll('.lib-item'), (r) => ({ snoozed: r.classList.contains('snoozed'), line: (r.querySelector('.later-snooze') || {}).textContent || '' })),
    until: (JSON.parse(localStorage.getItem('vp-library.v1')).later[0] || {}).snoozeUntil || 0,
  }));

  const atBoot = await state();
  assert.equal(atBoot.rows.length, 1, 'the row is there (' + JSON.stringify(atBoot) + ')');
  assert.equal(atBoot.rows[0].snoozed, true, 'and it starts dimmed, still snoozed (' + JSON.stringify(atBoot) + ')');
  assert.ok(atBoot.until > Date.now(), 'with its stamp still in the future (' + JSON.stringify(atBoot) + ')');

  // nothing is touched from here: the page has to keep the promise by itself
  await p.waitForFunction(() => {
    const r = document.querySelector('.lib-item');
    return r && !r.classList.contains('snoozed');
  }, null, { timeout: 20000 });
  await p.waitForFunction(() => (window.__said || []).some((x) => /A snoozed video is back in Watch later/.test(x)), null, { timeout: 5000 });

  const woken = await state();
  assert.equal(woken.until, 0, 'the stamp is cleared without a reload (' + JSON.stringify(woken) + ')');
  assert.equal(woken.rows[0].snoozed, false, 'and the row is no longer dimmed');
  assert.equal(woken.rows[0].line, '', 'and its snooze line is gone');
  const said = await p.evaluate(() => window.__said.slice());
  assert.ok(said.some((x) => /A snoozed video is back in Watch later/.test(x)), 'and the app says it came back (' + JSON.stringify(said) + ')');

  console.log('PASS a snooze wakes while the app stays open: the row comes back, the stamp clears and the app says so');
});
