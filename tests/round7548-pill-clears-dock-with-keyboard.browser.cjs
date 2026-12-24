// Round 7548: with the keyboard open the running sleep pill still clears the dock, and the note that
// clears the pill still clears it. On a 320x568 phone the pill's keyboard lift was dropped by a broken
// declaration, so it fell back to the base rule and landed inside the dock - which paints in the top
// layer - and its +10 and X could not be tapped at all. On a 360x640 phone the note then sat on the pill.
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
    const pill = document.getElementById('sleepPill'), pr = pill.getBoundingClientRect();
    const dock = document.getElementById('playerDock').getBoundingClientRect();
    const n = document.getElementById('vpToast'), nr = n ? n.getBoundingClientRect() : null;
    return { vh: innerHeight, pillTop: Math.round(pr.top), pillBottom: Math.round(pr.bottom), dockTop: Math.round(dock.top),
      noteTop: nr ? Math.round(nr.top) : null, noteBottom: nr ? Math.round(nr.bottom) : null,
      plus: hit(document.getElementById('sleepPillPlus')), off: hit(document.getElementById('sleepPillOff')),
      noteClose: n ? hit(document.getElementById('vpToastClose')) : 'none', noteUndo: n ? hit(n.querySelector('.vp-undo')) : 'none' };
  });
  await p.setViewportSize({ width: 320, height: 568 });
  await p.evaluate(() => localStorage.setItem('vp-mini-size.v1', 'std'));
  await p.reload();
  await p.evaluate(() => { window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => playerDock.classList.contains('is-mini'));
  await p.addStyleTag({ content: '#playerDock.is-mini{animation:none!important}' });
  await p.waitForTimeout(450);
  await p.evaluate(() => [...document.querySelectorAll('#sleepChips button')].find(b => /10/.test(b.textContent)).click());
  await p.waitForFunction(() => document.getElementById('sleepPill').classList.contains('show'), null, { timeout: 5000 });
  await p.waitForTimeout(350);
  // A 260px keyboard opens on a 320x568 phone, the way iOS reports it.
  await kb(308);
  await p.waitForTimeout(600);
  const typed = await box();
  assert.ok(typed.pillBottom <= 308, `the running pill sits above the keyboard (bottom ${typed.pillBottom} of ${typed.vh}, keyboard top 308)`);
  assert.ok(typed.pillBottom <= typed.dockTop, `the running pill clears the dock, which paints above it (pill bottom ${typed.pillBottom}, dock top ${typed.dockTop})`);
  assert.equal(typed.plus, 'sleepPillPlus', 'the pill\'s +10 is tappable with the keyboard open on a small phone');
  assert.equal(typed.off, 'sleepPillOff', 'the pill\'s dismiss is tappable with the keyboard open on a small phone');

  // A note fired while typing clears the pill instead of landing on it.
  await p.evaluate(() => window.vpToastUndo(window.T('Saved to your library'), () => {}));
  await p.waitForTimeout(1400);
  const withNote = await box();
  assert.ok(withNote.noteBottom <= withNote.pillTop, `the note sits above the pill (note bottom ${withNote.noteBottom}, pill top ${withNote.pillTop})`);
  assert.ok(withNote.noteTop >= 0, `the note stays on screen (top ${withNote.noteTop})`);
  assert.equal(withNote.noteClose, 'vpToastClose', 'the note\'s close button is tappable');
  assert.ok(/vp-undo/.test(withNote.noteUndo), `the note\'s Undo is tappable (${withNote.noteUndo})`);
  console.log('PASS with the keyboard open on a small phone the sleep pill clears the dock and the note clears the pill');
});
