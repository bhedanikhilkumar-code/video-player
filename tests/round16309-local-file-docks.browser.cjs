// GUARD-BUDGET: 240 s - the harness runs two pointer passes; one pass measured ~100 s on this box 2026-12-29 (boot, a 68 KB webm file, a real wheel scroll, the dock's controls)
/* Round 16309 (lane w17): a local file docks when its player scrolls out of view, and the dock works both ways. */
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();

const state = (p) => p.evaluate(() => {
  const dock = document.getElementById('playerDock');
  const tools = document.getElementById('miniTools');
  const wrap = document.getElementById('lpFullWrap');
  const v = document.getElementById('lpVideo');
  return {
    miniOn: document.documentElement.classList.contains('mini-on'),
    dockMini: !!(dock && dock.classList.contains('is-mini')),
    toolsShown: !!(tools && (tools.offsetWidth || tools.offsetHeight)),
    wrapBottom: wrap ? Math.round(wrap.getBoundingClientRect().bottom) : null,
    t: v ? Math.round(v.currentTime * 10) / 10 : null,
    paused: v ? v.paused : null
  };
});

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 320, height: 900 });
  const now = Date.now();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], qcur: null, hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1400);

  // a device file, through the app's own picker input, then the tap a person makes on the video
  await p.setInputFiles('#lpFile', ['/tmp/clip.webm']);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.currentSrc; }, null, { timeout: 25000 });
  await p.click('#lpVideo', { force: true, timeout: 8000 });
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentTime > 0.3; }, null, { timeout: 12000 });

  // a real scroll, the way a thumb does it - not window.scrollTo
  await p.mouse.move(160, 500);
  let st = await state(p);
  for (let i = 0; i < 60 && st.wrapBottom !== null && st.wrapBottom > 0; i++) {
    await p.mouse.wheel(0, 4000);
    await p.waitForTimeout(200);
    st = await state(p);
  }
  await p.waitForTimeout(900);
  st = await state(p);
  console.log('AFTER-SCROLL ' + JSON.stringify(st));
  assert.ok(st.wrapBottom !== null && st.wrapBottom < 0, 'the player did not scroll above the viewport (' + JSON.stringify(st) + ')');
  assert.ok(st.dockMini && st.miniOn && st.toolsShown, 'the dock did not open for the local file (' + JSON.stringify(st) + ')');

  // the dock's own control still drives the video
  // hold the picture still while the dock's control is measured, so the reading is the control's own effect
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) v.pause(); });
  await p.waitForTimeout(200);
  const before = (await state(p)).t;
  await p.evaluate(() => { const b = document.getElementById('miniRew'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const after = (await state(p)).t;
  console.log('REW ' + JSON.stringify({ before, after }));
  assert.ok(after <= before - 5 || after === 0, 'Back 10 seconds in the dock did not move the video (' + JSON.stringify({ before, after }) + ')');

  // the keyboard reaches the dock
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v && v.focus) v.focus(); });
  await p.waitForTimeout(200);
  let reached = null, stops = 0;
  for (let i = 0; i < 12 && !reached; i++) {
    await p.keyboard.press('Tab');
    stops++;
    reached = await p.evaluate(() => {
      const a = document.activeElement;
      if (!a || !a.id) return null;
      // the dock's controls: the mini bar's own ids, whichever box the app paints them in
      return /^(mini|lpMini)/.test(a.id) ? { id: a.id, aria: a.getAttribute('aria-label') } : null;
    });
  }
  console.log('KEYBOARD ' + JSON.stringify({ stops: reached ? stops : null, first: reached }));
  assert.ok(reached, 'the keyboard never reached the dock in ' + stops + ' stops');

  // and the way back to the full player puts the keyboard somewhere sensible
  const backCtl = await p.evaluate(() => {
    const d = document.getElementById('playerDock');
    const cands = Array.from(d ? d.querySelectorAll('button') : []).filter(b => (b.offsetWidth || b.offsetHeight));
    const pick = cands.find(b => /back to player|back to the player|full player/i.test(b.getAttribute('aria-label') || '')) || document.getElementById('lpMiniBack447') || document.getElementById('miniTitle');
    if (!pick) return null;
    pick.click();
    return pick.id || pick.getAttribute('aria-label');
  });
  console.log('BACK-CTL ' + JSON.stringify(backCtl));
  await p.waitForTimeout(1000);
  const back = await p.evaluate(() => {
    const a = document.activeElement;
    const dock = document.getElementById('playerDock');
    const v = document.getElementById('lpVideo');
    const inView = v ? (function () { const r = v.getBoundingClientRect(); return r.top < window.innerHeight && r.bottom > 0; })() : null;
    return {
      dockMini: !!(dock && dock.classList.contains('is-mini')),
      active: a ? { tag: a.tagName, id: a.id || null, aria: a.getAttribute && a.getAttribute('aria-label'), text: (a.textContent || '').trim().slice(0, 24) } : null,
      inDock: !!(a && dock && dock.contains(a)),
      playerInView: inView
    };
  });
  console.log('BACK ' + JSON.stringify(back));
  assert.equal(back.dockMini, false, 'the dock stayed open after Back to player (' + JSON.stringify(back) + ')');
  assert.ok(back.playerInView, 'the full player is not on screen after Back to player (' + JSON.stringify(back) + ')');
  assert.ok(back.active && back.active.tag !== 'BODY', 'focus was lost after Back to player (' + JSON.stringify(back) + ')');
  await p.screenshot({ path: '/tmp/w17-dock-back-320.png' });
  console.log('PASS a local file docks, its dock drives the video, the keyboard reaches it and Back returns focus');
});
