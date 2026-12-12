// Round 8722: the playlist "more" menu is clamped to the viewport on both axes, but its min-width of 210px is
// wider than a 160px screen. At 200% zoom it measured 210x199 at left 8 - right edge 218 - so 58px of every
// label ran off the right edge, and the menu covered the whole width plus a strip of nothing.
// Below 200px it may now shrink to the screen.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const openMenu = async (w, h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 30000 });
    await p.evaluate(() => {
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'My list', items: [{ id: 'dQw4w9WgXcQ', title: 'A video title' }] }]));
    });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 30000 });
    await p.waitForTimeout(700);
    await p.locator('.pl-more-btn').first().click({ timeout: 8000 });
    await p.waitForTimeout(500);
  };
  const settle = async () => {
    const snap = () => p.evaluate(() => { const m = document.querySelector('.pl-more-menu'); if (!m || m.hidden) return '';
      const b = m.getBoundingClientRect(); return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join(','); });
    let last = null, same = 0;
    for (let i = 0; i < 30 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const read = () => p.evaluate(() => {
    const m = document.querySelector('.pl-more-menu');
    if (!m || m.hidden) return { missing: true };
    const b = m.getBoundingClientRect();
    const cs = getComputedStyle(m);
    const inside = (r) => r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
    const items = [].slice.call(m.children).map(x => { const r = x.getBoundingClientRect();
      return { text: (x.textContent || '').trim().slice(0, 20), right: Math.round(r.right), h: Math.round(r.height), inMenu: r.right <= b.right + 0.5 && r.left >= b.left - 0.5 }; });
    return { vw: innerWidth, vh: innerHeight, rect: { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) },
      inView: inside(b), css: { minWidth: cs.minWidth, maxWidth: cs.maxWidth, overflowY: cs.overflowY }, sh: m.scrollHeight, ch: m.clientHeight,
      items: items.slice(0, 4), count: items.length, allInsideMenu: items.every(i => i.inMenu) };
  });
  const rows = [];

  // ---- 200% zoom: the menu fits the screen and its labels are inside it ----
  await openMenu(160, 284);
  const stable = await settle();
  const m = await read();
  assert.ok(!m.missing, 'the more menu opened');
  assert.ok(stable, 'the menu held still for four readings');
  assert.equal(m.vw, 160, 'the viewport is 160 CSS px wide (' + m.vw + ')');
  assert.ok(m.inView, 'the whole menu is on screen (' + JSON.stringify(m.rect) + ')');
  assert.ok(m.rect.r <= m.vw, 'its right edge is on the screen (' + m.rect.r + ' of ' + m.vw + ')');
  assert.ok(m.rect.w <= m.vw - 8, 'and it is no wider than the screen allows (' + m.rect.w + ')');
  assert.ok(m.allInsideMenu, 'every item stays inside the menu (' + JSON.stringify(m.items) + ')');
  assert.ok(m.ch > 100, 'the menu still shows several items (' + m.ch + ')');
  assert.ok(m.sh > m.ch, 'and scrolls for the rest (' + m.sh + ' in ' + m.ch + ')');
  // a real item can be pressed at this width
  await p.locator('.pl-more-menu .chip').first().click({ timeout: 5000 });
  await p.waitForTimeout(400);
  const closed = await p.evaluate(() => { const m = document.querySelector('.pl-more-menu'); return !m || m.hidden; });
  assert.ok(closed, 'and an item can be pressed, which closes the menu');
  rows.push('160x284: menu ' + m.rect.w + 'x' + m.rect.h + ' at ' + m.rect.l + '..' + m.rect.r + ' (was 218 right), ' + m.count + ' items, ' + m.sh + ' in ' + m.ch + ', first item pressed');

  // ---- 320x160: the clamp already worked and still does ----
  await openMenu(320, 160);
  const s2 = await settle();
  const t = await read();
  assert.ok(!t.missing && s2, '320x160: the menu opened and held still');
  assert.ok(t.inView, '320x160: the menu is on screen (' + JSON.stringify(t.rect) + ')');
  rows.push('320x160: menu ' + t.rect.w + 'x' + t.rect.h + ' at ' + t.rect.l + '..' + t.rect.r + ' (unchanged)');

  // ---- a normal phone is untouched ----
  await openMenu(320, 568);
  const s3 = await settle();
  const u = await read();
  assert.ok(!u.missing && s3, '320x568: the menu opened and held still');
  assert.ok(u.inView, '320x568: the menu is on screen (' + JSON.stringify(u.rect) + ')');
  assert.ok(u.rect.w >= 210, '320x568: it keeps its 210px minimum width (' + u.rect.w + ')');
  rows.push('320x568: menu ' + u.rect.w + 'x' + u.rect.h + ' at ' + u.rect.l + '..' + u.rect.r + ' (unchanged, 210px min width)');
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the playlist more menu fits a narrow screen\n  ' + rows.join('\n  '));
});
