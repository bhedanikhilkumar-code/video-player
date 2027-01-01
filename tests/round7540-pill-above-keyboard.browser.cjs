// Round 7540: a running sleep pill stays above the on-screen keyboard.
// The pill is fixed to the bottom edge, which is exactly where the keyboard sits. iOS does not
// shrink the layout viewport when the keyboard opens (the shared note already lifts itself by the
// measured height), so with a timer running the countdown and its +10 and X were behind the
// keyboard while the user typed in the search field, and neither could be reached.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const kb = (h) => p.evaluate((h) => {
    const vv = window.visualViewport;
    Object.defineProperty(vv, 'height', { configurable: true, get: () => h });
    Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 });
    vv.dispatchEvent(new Event('resize'));
  }, h);
  const box = () => p.evaluate(() => {
    const pl = document.getElementById('sleepPill'), r = pl.getBoundingClientRect();
    const hit = (el) => { const b = el.getBoundingClientRect(); const e = document.elementFromPoint(Math.min(Math.max(b.left + b.width / 2, 1), innerWidth - 1), Math.min(Math.max(b.top + b.height / 2, 1), innerHeight - 1)); return e ? (e.id || e.tagName) : 'null'; };
    const dock = document.getElementById('playerDock').getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), vh: innerHeight, showing: pl.classList.contains('show'),
      plus: hit(document.getElementById('sleepPillPlus')), off: hit(document.getElementById('sleepPillOff')), dockTop: Math.round(dock.top) };
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'));
  await p.addStyleTag({ content: '#playerDock.is-mini{animation:none!important}' });
  await p.waitForTimeout(400);
  await p.evaluate(() => [...document.querySelectorAll('#sleepChips button')].find(b => /10/.test(b.textContent)).click());
  await p.waitForFunction(() => document.getElementById('sleepPill').classList.contains('show'), null, { timeout: 5000 });
  await p.waitForTimeout(500);
  const still = await box();
  assert.ok(still.showing && still.bottom <= still.dockTop, `the running pill sits above the mini dock with no keyboard (${JSON.stringify(still)})`);

  // A 420px keyboard opens, the way iOS reports it.
  await kb(424);
  await p.waitForTimeout(400);
  const typed = await box();
  assert.ok(typed.bottom <= 424, `the running pill sits above a 420px keyboard instead of behind it (bottom ${typed.bottom} of 844, keyboard top 424)`);
  assert.ok(typed.top >= 0, `the lifted pill stays on screen (top ${typed.top})`);
  assert.equal(typed.plus, 'sleepPillPlus', 'the pill\'s +10 is reachable above the keyboard');
  assert.equal(typed.off, 'sleepPillOff', 'the pill\'s dismiss is reachable above the keyboard');

  // The keyboard closes and the pill drops back to clear the mini dock.
  await kb(844);
  await p.waitForTimeout(400);
  const after = await box();
  assert.ok(after.bottom <= after.dockTop, `with the keyboard gone the pill is back above the mini dock (pill bottom ${after.bottom}, dock top ${after.dockTop})`);
  assert.ok(after.bottom <= after.dockTop, `the pill is back above the dock (pill bottom ${after.bottom}, dock top ${after.dockTop})`);
  console.log('PASS a running sleep pill lifts above the on-screen keyboard and drops back when it closes');
});
