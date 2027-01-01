// Round 7549: on a rotated phone the running sleep pill lifts above the on-screen keyboard.
// The short-landscape placement rule still pinned the pill to the bottom edge, so a timer running while
// the user typed in landscape had its countdown, +10 and X painted behind the keyboard - the portrait
// rule had already been fixed, but the landscape one was never reached.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const kb = (h) => p.evaluate((h) => {
    const vv = window.visualViewport;
    Object.defineProperty(vv, 'height', { configurable: true, get: () => h });
    Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 });
    vv.dispatchEvent(new Event('resize'));
  }, h);
  const box = () => p.evaluate(() => {
    const hit = (el) => { if (!el) return 'none'; const b = el.getBoundingClientRect(); if (!b.width) return 'zero'; const e = document.elementFromPoint(Math.min(Math.max(b.left + b.width / 2, 1), innerWidth - 1), Math.min(Math.max(b.top + b.height / 2, 1), innerHeight - 1)); return e ? (e.id || e.className || e.tagName) : 'null'; };
    const pill = document.getElementById('sleepPill'), r = pill.getBoundingClientRect(), d = document.getElementById('playerDock').getBoundingClientRect();
    return { vw: innerWidth, vh: innerHeight, top: Math.round(r.top), bottom: Math.round(r.bottom),
      dockLeft: Math.round(d.left), dockRight: Math.round(d.right),
      plus: hit(document.getElementById('sleepPillPlus')), off: hit(document.getElementById('sleepPillOff')) };
  });
  await p.setViewportSize({ width: 568, height: 320 });
  await p.evaluate(() => localStorage.setItem('vp-mini-size.v1', 'std'));
  await p.reload();
  await p.evaluate(() => { window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'));
  await p.addStyleTag({ content: '#playerDock.is-mini{animation:none!important}' });
  await p.waitForTimeout(450);
  await p.evaluate(() => [...document.querySelectorAll('#sleepChips button')].find(b => /10/.test(b.textContent)).click());
  await p.waitForFunction(() => document.getElementById('sleepPill').classList.contains('show'), null, { timeout: 5000 });
  await p.waitForTimeout(400);
  const rest = await box();
  assert.ok(rest.bottom > 300, `with no keyboard the pill keeps its bottom-left place (bottom ${rest.bottom} of ${rest.vh})`);

  // A 160px keyboard opens on the rotated phone, the way iOS reports it.
  await kb(160);
  await p.waitForTimeout(600);
  const typed = await box();
  assert.ok(typed.bottom <= 160, `the landscape pill lifts above a 160px keyboard (bottom ${typed.bottom} of ${typed.vh}, keyboard top 160)`);
  assert.ok(typed.top >= 0, `the lifted landscape pill stays on screen (top ${typed.top})`);
  assert.equal(typed.plus, 'sleepPillPlus', 'the pill\'s +10 is tappable above the keyboard in landscape');
  assert.equal(typed.off, 'sleepPillOff', 'the pill\'s dismiss is tappable above the keyboard in landscape');

  // The keyboard closes and the pill drops back to the bottom edge.
  await kb(320);
  await p.waitForTimeout(600);
  const after = await box();
  assert.ok(after.bottom > 300, `the pill drops back to the bottom edge when the keyboard closes (bottom ${after.bottom})`);
  console.log('PASS the running sleep pill lifts above the on-screen keyboard in landscape and drops back when it closes');
});
