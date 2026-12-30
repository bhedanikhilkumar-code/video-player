// Round 9112: the long-press action sheet is a bottom sheet anchored 18px above the bottom edge, and round 8721
// capped it to the screen only below 200px of width or height. A phone held sideways is 844x390 - neither
// condition matches - so the sheet keeps its full 435px height in a 390px viewport and its top 63px, the title
// and the top of the first action, sit above the screen edge.
//
// Measured on merged main 3ba2a6eb: opened at 390x844 the sheet is 449 tall at 377..826, wholly on screen; the
// same sheet rotated to 844x390 with no reload is 435 tall at -63..372, so it is off screen by 63px at the top.
//
// The cap now applies whenever the sheet would be taller than the viewport, not only below 200px, so a sideways
// phone gets the same treatment a 160px screen already had: the sheet fits the screen and scrolls inside itself.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const open = async () => {
    await p.evaluate(() => {
      const row = document.querySelector('.lib-item[data-vid]') || document.querySelector('[data-vid]');
      row.scrollIntoView({ block: 'center' });
    });
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      const row = document.querySelector('.lib-item[data-vid]') || document.querySelector('[data-vid]');
      row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    });
    await p.waitForTimeout(800);
  };
  const settle = async () => {
    const snap = () => p.evaluate(() => {
      const s = document.querySelector('.lpa-sheet281'); if (!s) return '';
      const b = s.getBoundingClientRect();
      return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)].join(',');
    });
    let last = null, same = 0;
    for (let i = 0; i < 40 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const read = () => p.evaluate(() => {
    const s = document.querySelector('.lpa-sheet281');
    if (!s) return { missing: true };
    const b = s.getBoundingClientRect();
    const inside = (r) => r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5;
    const buttons = [].slice.call(s.querySelectorAll('button')).map((x) => {
      const r = x.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { text: (x.textContent || '').trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height), t: Math.round(r.top), inView: inside(r), own: hit ? (hit === x || x.contains(hit)) : false };
    });
    return { vw: innerWidth, vh: innerHeight, sheet: { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), h: Math.round(b.height), inView: inside(b), sh: s.scrollHeight, ch: s.clientHeight }, buttons };
  });
  const rows = [];

  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'dQw4w9WgXcQ', title: 'A video title' }], favs: [], queue: [], later: [] }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(700);
  await open();
  const stable = await settle();
  const portrait = await read();
  assert.ok(!portrait.missing, 'the sheet opened in portrait');
  assert.ok(stable, 'and held still for four readings');
  assert.ok(portrait.sheet.inView, 'portrait: the sheet is wholly on screen (' + JSON.stringify(portrait.sheet) + ')');
  assert.ok(portrait.sheet.b >= 820 && portrait.sheet.b <= 830, 'portrait: still anchored 18px above the bottom edge (bottom ' + portrait.sheet.b + ' of ' + portrait.vh + ')');
  assert.ok(portrait.sheet.ch >= portrait.sheet.sh - 1, 'portrait: the cap does not reach a sheet that already fits - content ' + portrait.sheet.sh + ' in ' + portrait.sheet.ch + ', so nothing scrolls');

  // rotate with the sheet open: the case no width-based cap reaches
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(1200);
  const stable2 = await settle();
  const land = await read();
  assert.ok(stable2, 'landscape: the sheet held still for four readings');
  assert.equal(land.vh, 390, 'landscape: the viewport is 390 CSS px tall (' + land.vh + ')');
  assert.ok(land.sheet.inView, 'landscape: the whole sheet is on screen, title and first action included (' + JSON.stringify(land.sheet) + ')');
  // a capped sheet scrolls inside itself, so each action is reached the way a person reaches it - by scrolling
  // to that row - rather than being expected to sit in the visible band without one. Since round 9113 the sheet
  // holds still and the actions scroll in their own box between the title and Cancel, so the scroll goes to that
  // box: the same reach, aimed at the element that now scrolls, not a relaxed assertion.
  const reached = await p.evaluate(() => {
    const s = document.querySelector('.lpa-sheet281');
    const list = s.querySelector('.lpa-acts281') || s;
    const inside = (r) => r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5;
    const out = [];
    for (const x of [].slice.call(list.querySelectorAll('button'))) {
      const br = x.getBoundingClientRect(), lr = list.getBoundingClientRect();
      list.scrollTop = Math.max(0, list.scrollTop + (br.top - lr.top) - (lr.height - br.height) / 2);
      const r = x.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      out.push({ text: (x.textContent || '').trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height), t: Math.round(r.top), inView: inside(r), own: hit ? (hit === x || x.contains(hit)) : false });
    }
    list.scrollTop = 0;
    return out;
  });
  for (const b of reached) {
    assert.ok(b.inView, 'landscape: "' + b.text + '" is on screen once the sheet is scrolled to it (' + JSON.stringify(b) + ')');
    assert.ok(b.own, 'landscape: "' + b.text + '" owns the centre of its own box');
    assert.ok(b.w >= 44 && b.h >= 44, 'landscape: "' + b.text + '" keeps its 44x44 floor (' + b.w + 'x' + b.h + ')');
  }
  rows.push('390x844: sheet ' + portrait.sheet.h + ' tall at ' + portrait.sheet.t + '..' + portrait.sheet.b + ' (content ' + portrait.sheet.sh + ' in ' + portrait.sheet.ch + ', uncapped and unchanged)');
  rows.push('844x390 after rotating: sheet ' + land.sheet.h + ' tall at ' + land.sheet.t + '..' + land.sheet.b + ' (content ' + land.sheet.sh + ' in ' + land.sheet.ch + '), ' + reached.length + ' actions reachable by scrolling the list');
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the long-press sheet fits a sideways phone\n  ' + rows.join('\n  '));
});
