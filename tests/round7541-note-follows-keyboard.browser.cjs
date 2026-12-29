// Round 7541: a note follows the on-screen keyboard while it is up, and drops back when it closes.
// The note lifted itself by the keyboard's height, but only measured it at the moment it appeared and
// then never again, so two things went wrong on a phone: with the mini player docked, the dock's height
// plus the keyboard's pushed the note off the top edge of the screen (its message cut off), and a note
// fired while typing stayed floating near the top for the rest of its life once the keyboard closed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const kb = (h) => p.evaluate((h) => {
    const vv = window.visualViewport;
    Object.defineProperty(vv, 'height', { configurable: true, get: () => h });
    Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 });
    vv.dispatchEvent(new Event('resize'));
  }, h);
  const box = () => p.evaluate(() => {
    const n = document.getElementById('vpToast'); const r = n.getBoundingClientRect();
    const hit = (el) => { if (!el) return 'none'; const b = el.getBoundingClientRect(); const e = document.elementFromPoint(Math.min(Math.max(b.left + b.width / 2, 1), innerWidth - 1), Math.min(Math.max(b.top + b.height / 2, 1), innerHeight - 1)); return e ? (e.id || e.className || e.tagName) : 'null'; };
    const dock = document.getElementById('playerDock').getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), vh: innerHeight,
      showing: n.classList.contains('show'), close: hit(document.getElementById('vpToastClose')), undo: hit(n.querySelector('.vp-undo')),
      dockTop: Math.round(dock.top) };
  });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'));
  await p.addStyleTag({ content: '#playerDock.is-mini{animation:none!important}' });
  await p.waitForTimeout(400);
  // A 420px keyboard opens, then a note fires while the user is typing.
  await kb(424);
  await p.waitForTimeout(300);
  await p.evaluate(() => window.vpToastUndo(window.T('Saved to your library'), () => {}));
  await p.waitForTimeout(700);
  const typing = await box();
  assert.ok(typing.showing, 'the note is showing');
  assert.ok(typing.bottom <= 424, `the note sits above a 420px keyboard (bottom ${typing.bottom} of 844)`);
  assert.ok(typing.top >= 0, `the whole note stays on screen with the keyboard open (top ${typing.top})`);
  assert.equal(typing.close, 'vpToastClose', 'the note\'s close button stays reachable with the keyboard open');
  assert.ok(/vp-undo/.test(typing.undo), `the note\'s Undo stays reachable with the keyboard open (${typing.undo})`);

  // The keyboard closes while the note is still up: it drops back above the dock.
  await kb(844);
  await p.waitForTimeout(900);
  const closed = await box();
  assert.ok(closed.showing, 'the note is still up after the keyboard closes');
  assert.ok(closed.bottom <= closed.dockTop, `the note drops back above the mini dock when the keyboard closes (bottom ${closed.bottom}, dock top ${closed.dockTop})`);
  assert.ok(closed.bottom > 400, `the note is back down by the dock, not left floating near the top (bottom ${closed.bottom})`);
  console.log('PASS a note stays above the keyboard while it is up and drops back to the bottom when it closes');
});
