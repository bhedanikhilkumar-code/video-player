// Round 8721: the long-press action sheet on a library row is a bottom sheet with seven actions. At 320x160 - a
// phone held sideways at 200% zoom - it is 468px tall on a 160px screen anchored 18px up from the bottom, so it
// sat at top -326: "Play now", "Play next" and "Add to queue" were above the screen, nothing scrolled, and the
// person could only see the last four actions and Cancel.
// Below 200px of width or height the sheet is now capped to the screen and scrolls inside itself.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  // a library row to press and hold; the app's own contextmenu handler opens the same sheet a long press does
  const openSheet = async (w, h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 30000 });
    await p.evaluate(() => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'dQw4w9WgXcQ', title: 'A video title that is quite long so the sheet wraps it' }], favs: [], queue: [], later: [] }));
    });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 30000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => {
      const row = document.querySelector('.lib-item[data-vid]') || document.querySelector('[data-vid]');
      row.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    });
    await p.waitForTimeout(700);
  };
  const settle = async () => {
    const snap = () => p.evaluate(() => { const s = document.querySelector('.lpa-sheet281'); if (!s) return '';
      const b = s.getBoundingClientRect(); return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join(','); });
    let last = null, same = 0;
    for (let i = 0; i < 30 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const read = () => p.evaluate(() => {
    const s = document.querySelector('.lpa-sheet281');
    if (!s) return { missing: true };
    const b = s.getBoundingClientRect();
    const cs = getComputedStyle(s);
    const inside = (r) => r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
    const title = s.querySelector('.lpa-title');
    const tr = title ? title.getBoundingClientRect() : null;
    const btns = [].slice.call(s.querySelectorAll('button')).map(x => ({ text: (x.textContent || '').trim().slice(0, 20), h: Math.round(x.offsetHeight), id: x.getAttribute('data-a') || '' }));
    return { vw: innerWidth, vh: innerHeight, rect: { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) },
      inView: inside(b), css: { maxHeight: cs.maxHeight, overflowY: cs.overflowY }, sh: s.scrollHeight, ch: s.clientHeight,
      title: tr ? { text: (title.textContent || '').trim().slice(0, 40), inView: inside(tr) } : null, btns };
  });
  const rows = [];

  // ---- 320x160: the sheet is capped and scrolls; the first action and Cancel are both reachable ----
  await openSheet(320, 160);
  const stable = await settle();
  const m = await read();
  assert.ok(!m.missing, 'the long-press sheet opened');
  assert.ok(stable, 'the sheet held still for four readings');
  assert.equal(m.vh, 160, 'the viewport is 160 CSS px tall (' + m.vh + ')');
  assert.ok(m.inView, 'the whole sheet is on screen (' + JSON.stringify(m.rect) + ')');
  assert.ok(m.rect.h >= 100, 'and it has a real height, not a collapsed box (' + m.rect.h + ')');
  assert.notEqual(m.css.maxHeight, 'none', 'it carries a ceiling (' + m.css.maxHeight + ')');
  assert.equal(m.css.overflowY, 'auto', 'and scrolls inside itself (' + m.css.overflowY + ')');
  assert.ok(m.sh > m.ch, 'there is more content than fits (' + m.sh + ' in ' + m.ch + ')');
  assert.ok(m.title && m.title.inView, 'its title is on screen (' + JSON.stringify(m.title) + ')');
  assert.equal(m.btns.length, 7, 'all seven actions are there (' + m.btns.length + ')');
  for (const b of m.btns) assert.ok(b.h >= 44, '"' + b.text + '" clears 44px (' + b.h + ')');
  // the first action can be reached by scrolling, and Cancel still closes the sheet
  const pressed = await p.evaluate(async () => {
    const s = document.querySelector('.lpa-sheet281');
    const first = s.querySelector('button');
    s.scrollTop = 0;
    const r = first.getBoundingClientRect();
    const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
    const reachable = hit ? (hit === first || first.contains(hit)) : false;
    s.scrollTop = s.scrollHeight;
    await new Promise(r => requestAnimationFrame(r));
    const cancel = [].slice.call(s.querySelectorAll('button')).pop();
    const cr = cancel.getBoundingClientRect();
    const chit = document.elementFromPoint(Math.round(cr.left + cr.width / 2), Math.round(cr.top + cr.height / 2));
    return { firstReachable: reachable, firstText: (first.textContent || '').trim(), cancelReachable: chit ? (chit === cancel || cancel.contains(chit)) : false };
  });
  assert.ok(pressed.firstReachable, 'the first action is reachable at the top of the sheet (' + pressed.firstText + ')');
  assert.ok(pressed.cancelReachable, 'Cancel is reachable at the end of the sheet');
  const beforeCancel = await p.evaluate(() => localStorage.getItem('vp-library.v1'));
  await p.locator('.lpa-sheet281 .lpa-cancel').click({ timeout: 5000 });
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => !!document.querySelector('.lpa-sheet281')), false, 'and pressing Cancel closes the sheet');
  const afterCancel = await p.evaluate(() => ({
    lib: localStorage.getItem('vp-library.v1'),
    pressed: [].slice.call(document.querySelectorAll('.lib-item[aria-pressed="true"], .lib-item.active, .lib-item[aria-selected="true"]')).length,
    backdrop: !!document.querySelector('.lpa-back281'),
  }));
  assert.equal(afterCancel.lib, beforeCancel, 'Cancel changes nothing in the library - it does not act on the row it was opened from');
  assert.equal(afterCancel.pressed, 0, 'and leaves no row selected or pressed (' + afterCancel.pressed + ')');
  assert.equal(afterCancel.backdrop, false, 'and takes its backdrop with it');
  rows.push('320x160: sheet ' + m.rect.w + 'x' + m.rect.h + ' at ' + m.rect.t + '..' + m.rect.b + ' (content ' + m.sh + ' in ' + m.ch + ', scrolls), title on screen, ' + m.btns.length + ' actions, first reachable, Cancel closes');

  // ---- 160x284 ----
  await openSheet(160, 284);
  const s2 = await settle();
  const n = await read();
  assert.ok(!n.missing && s2, '160x284: the sheet opened and held still');
  assert.ok(n.inView, '160x284: the whole sheet is on screen (' + JSON.stringify(n.rect) + ')');
  assert.ok(n.title && n.title.inView, '160x284: its title is on screen');
  assert.equal(n.btns.length, 7, '160x284: all seven actions are there');
  for (const b of n.btns) assert.ok(b.h >= 44, '160x284: "' + b.text + '" clears 44px (' + b.h + ')');
  rows.push('160x284: sheet ' + n.rect.w + 'x' + n.rect.h + ' at ' + n.rect.t + '..' + n.rect.b + ' (content ' + n.sh + ' in ' + n.ch + ')');

  // ---- a normal phone is untouched: bottom anchored, every action on screen ----
  await openSheet(320, 568);
  const s3 = await settle();
  const w = await read();
  assert.ok(!w.missing && s3, '320x568: the sheet opened and held still');
  assert.ok(w.inView, '320x568: the sheet is on screen (' + JSON.stringify(w.rect) + ')');
  assert.ok(w.rect.b <= w.vh - 8, '320x568: still anchored above the bottom edge (bottom ' + w.rect.b + ' of ' + w.vh + ')');
  // Round 9112 caps the sheet to the viewport at every size, so "no ceiling is applied" can no longer be read off
  // max-height: none. The property that assertion stood for is that the cap does not bite on a phone where the
  // sheet already fits - it keeps its natural height and nothing scrolls inside it.
  // Since round 9113 the sheet itself does not scroll above 200px of height - the actions scroll in their own
  // box inside it. The property this assertion stands for is unchanged: on a phone where the sheet already fits,
  // nothing scrolls at all, so it is read off the box that would scroll.
  const list = await p.evaluate(() => {
    const l = document.querySelector('.lpa-sheet281 .lpa-acts281') || document.querySelector('.lpa-sheet281');
    return { sh: l.scrollHeight, ch: l.clientHeight };
  });
  assert.ok(list.ch >= list.sh - 1, '320x568: the ceiling does not bite - the action list holds ' + list.sh + ' in ' + list.ch + ', nothing scrolls');
  assert.ok(w.rect.h >= 440, '320x568: the sheet keeps its natural height (' + w.rect.h + ')');
  rows.push('320x568: sheet ' + w.rect.w + 'x' + w.rect.h + ' at ' + w.rect.t + '..' + w.rect.b + ' (unchanged, ceiling does not bite: list ' + list.sh + ' in ' + list.ch + ')');
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the long-press sheet fits a short screen\n  ' + rows.join('\n  '));
});
