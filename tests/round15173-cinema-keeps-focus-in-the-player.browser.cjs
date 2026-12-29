// Guard: in cinema mode, the tab order stays inside the player, and turning cinema off gives the page back.
// Round 15173 (w4): the veil covers the page at opacity 1 and takes the pointer, and #player is raised above it, but every
// control behind the veil stayed in the tab order - measured with a video open, twelve Tab presses landed twelve times
// outside the player (Search, Install app, Simple mode, Car mode). The page makes the player's siblings inert while the
// class is on, which takes them out of the tab order and out of the accessibility tree in one attribute.
// The second half is the case where this guard ACCEPTS: cinema off must give the page back, or a guard that only checks
// "nothing outside the player" would pass on a page where nothing is focusable at all.
// Run with: node tests/round15173-cinema-keeps-focus-in-the-player.browser.cjs
// GUARD-BUDGET 110
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  const origin = await p.evaluate(() => location.origin);
  const walk = async (n) => {
    const stops = [];
    for (let i = 0; i < n; i++) {
      await p.keyboard.press('Tab');
      const s = await p.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        return { id: el.id || null, cls: (el.className || '').toString().split(' ')[0].slice(0, 18),
                 inPlayer: !!el.closest('#player') };
      });
      if (!s) break;
      stops.push(s);
    }
    return stops;
  };

  await p.setViewportSize({ width: 390, height: 900 });
  await p.goto(origin + '/?cb=cf15173', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.evaluate(() => { localStorage.removeItem('vp-resume.v1'); });
  await p.waitForTimeout(1300);
  const info = await openSource();
  assert.ok(info && info.ready >= 2, 'the source opened, so the transport is on the page: ' + JSON.stringify(info));
  await p.waitForTimeout(800);

  const off = await walk(12);
  assert.ok(off.some((s) => !s.inPlayer), 'with cinema off the page is reachable, so this walk can see the difference: ' + JSON.stringify(off.slice(0, 4)));

  await p.evaluate(() => { const b = document.getElementById('cinemaBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const state = await p.evaluate(() => ({
    cinema: document.documentElement.classList.contains('cinema-on'),
    veil: (() => { const v = document.getElementById('cinemaVeil'); return v ? getComputedStyle(v).opacity : null; })(),
    inert: document.querySelectorAll('[inert]').length,
    playerInert: !!document.querySelector('#player[inert]') || !!(document.getElementById('player') && document.getElementById('player').closest('[inert]')),
  }));
  assert.equal(state.cinema, true, 'cinema mode is on: ' + JSON.stringify(state));
  assert.equal(state.veil, '1', 'the veil is opaque, so the page behind it is not on screen: ' + JSON.stringify(state));
  assert.ok(state.inert > 5, 'the page behind the veil is inert: ' + state.inert + ' elements');
  assert.equal(state.playerInert, false, 'and the player itself is not inert, or cinema mode would have no controls: ' + JSON.stringify(state));

  const on = await walk(12);
  const escaped = on.filter((s) => !s.inPlayer);
  assert.equal(escaped.length, 0, 'every Tab in cinema mode stays inside the player: ' + JSON.stringify(escaped.slice(0, 6)));

  await p.evaluate(() => { const b = document.getElementById('cinemaBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const back = await p.evaluate(() => ({
    cinema: document.documentElement.classList.contains('cinema-on'),
    inert: document.querySelectorAll('[inert]').length,
  }));
  assert.equal(back.cinema, false, 'cinema mode is off again: ' + JSON.stringify(back));
  assert.ok(back.inert <= state.inert - 5, 'and the page is given back rather than left inert: ' + JSON.stringify(back) + ' against ' + state.inert);

  console.log('ok - cinema mode keeps the tab order in the player: ' + JSON.stringify({ inertWhileOn: state.inert, inertAfter: back.inert, stopsInside: on.length }));
});
