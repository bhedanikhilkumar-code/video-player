// Round 8719: the add-to-Home-Screen card is the instructions for installing the app, and at 200% zoom it is
// 436px tall on a 284px screen anchored 12px up from the bottom - so it sat at top -164 with its heading and all
// of its steps above the top edge, leaving only "Not now" and "Got it" on screen and no internal scroll to reach
// the rest. Measured: 136x436 at -164..272, content 434 in 434.
// Below 200px it hangs from the top edge and scrolls inside itself, so the steps can be read and both buttons
// reached.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,origin,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  const show = async (w, h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(origin + '/?a2hs=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 30000 });
    await p.waitForTimeout(900);
  };
  const settle = async () => {
    const snap = () => p.evaluate(() => { const e = document.getElementById('a2hs'); if (!e) return '';
      const b = e.getBoundingClientRect(); return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join(','); });
    let last = null, same = 0;
    for (let i = 0; i < 30 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const read = () => p.evaluate(() => {
    const card = document.getElementById('a2hs');
    if (!card) return { missing: true };
    const b = card.getBoundingClientRect();
    const cs = getComputedStyle(card);
    const inside = (r) => r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
    const head = card.querySelector('b'), steps = card.querySelector('ol');
    const hr = head ? head.getBoundingClientRect() : null, sr = steps ? steps.getBoundingClientRect() : null;
    const chips = [].slice.call(card.querySelectorAll('button')).map(x => {
      x.scrollIntoView({ block: 'nearest' });
      const r = x.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { text: (x.textContent || '').trim(), w: Math.round(r.width), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom),
        inCard: r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5 && r.left >= b.left - 0.5 && r.right <= b.right + 0.5,
        inView: inside(r), reachable: hit ? (hit === x || x.contains(hit)) : false, hit: hit ? (hit.id || hit.tagName).toString().slice(0, 16) : null };
    });
    card.scrollTop = 0;
    return { vw: innerWidth, vh: innerHeight, css: { top: cs.top, bottom: cs.bottom, maxHeight: cs.maxHeight, overflowY: cs.overflowY },
      rect: { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) },
      inView: inside(b), sh: card.scrollHeight, ch: card.clientHeight,
      head: hr ? { text: (head.textContent || '').trim(), t: Math.round(hr.top), b: Math.round(hr.bottom), inView: inside(hr) } : null,
      steps: sr ? { t: Math.round(sr.top), b: Math.round(sr.bottom), startsInside: sr.top >= b.top - 0.5 && sr.top <= b.bottom + 0.5, count: steps.querySelectorAll('li').length } : null,
      scrolls: card.scrollHeight > card.clientHeight + 1,
      chips };
  });
  const rows = [];

  // ---- 200% zoom: the card hangs from the top edge and its steps can be read ----
  await show(160, 284);
  const stable = await settle();
  const m = await read();
  assert.ok(!m.missing, 'the add-to-Home-Screen card appeared');
  assert.ok(stable, 'the card held still for four readings before it was measured');
  assert.equal(m.vw, 160, 'the viewport is 160 CSS px wide (' + m.vw + ')');
  assert.ok(m.inView, 'the whole card is on screen (' + JSON.stringify(m.rect) + ')');
  assert.ok(m.rect.t >= 4 && m.rect.t <= 20, 'it hangs from the top edge (' + m.rect.t + ', css top ' + m.css.top + ')');
  assert.notEqual(m.css.maxHeight, 'none', 'and it carries a ceiling (' + m.css.maxHeight + ')');
  assert.equal(m.css.overflowY, 'auto', 'and scrolls inside itself (' + m.css.overflowY + ')');
  assert.ok(m.head && m.head.inView, 'the heading is on screen (' + JSON.stringify(m.head) + ')');
  assert.ok(m.steps && m.steps.startsInside, 'the steps start on screen (' + JSON.stringify(m.steps) + ')');
  assert.ok(m.scrolls, 'and the card scrolls to the rest (' + m.sh + ' in ' + m.ch + ')');
  assert.ok(m.steps.count >= 2, 'and they are still there (' + m.steps.count + ' steps)');
  assert.equal(m.chips.length, 2, 'both buttons are there (' + m.chips.length + ')');
  for (const chip of m.chips) {
    assert.ok(chip.h >= 44, chip.text + ': clears 44px (' + chip.h + ')');
    assert.ok(chip.inCard, chip.text + ': sits inside the card (' + JSON.stringify(chip) + ')');
    assert.ok(chip.inView, chip.text + ': and inside the viewport');
    assert.ok(chip.reachable, chip.text + ': is the thing under its own centre (' + chip.hit + ')');
  }
  rows.push('160x284: card ' + m.rect.w + 'x' + m.rect.h + ' at ' + m.rect.t + '..' + m.rect.b + ' (content ' + m.sh + ' in ' + m.ch + ', scrolls), heading "' + m.head.text + '" at ' + m.head.t + '..' + m.head.b + ', ' + m.steps.count + ' steps from ' + m.steps.t + ', buttons ' + m.chips.map(x => x.w + 'x' + x.h).join(' '));

  // scrolled to the end, the last step and both buttons are reachable
  const end = await p.evaluate(() => {
    const card = document.getElementById('a2hs');
    card.scrollTop = card.scrollHeight;
    const b = card.getBoundingClientRect();
    const lis = [].slice.call(card.querySelectorAll('li'));
    const last = lis[lis.length - 1].getBoundingClientRect();
    return { lastInCard: last.bottom <= b.bottom + 0.5 && last.top >= b.top - 0.5, lastText: (lis[lis.length - 1].textContent || '').trim().slice(0, 40) };
  });
  assert.ok(end.lastInCard, 'scrolled to the end, the last step is readable (' + JSON.stringify(end) + ')');
  rows.push('160x284: scrolled to the end, last step "' + end.lastText + '" readable');

  // ---- the wider sizes keep the bottom anchor ----
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await show(w, h);
    const s = await settle();
    const x = await read();
    assert.ok(!x.missing, w + 'x' + h + ': the card appeared');
    assert.ok(s, w + 'x' + h + ': the card held still for four readings');
    assert.ok(x.inView, w + 'x' + h + ': the card is on screen (' + JSON.stringify(x.rect) + ')');
    assert.ok(x.head && x.head.inView, w + 'x' + h + ': the heading is on screen');
    assert.ok(x.rect.b <= x.vh - 4, w + 'x' + h + ': still anchored above the bottom edge (bottom ' + x.rect.b + ' of ' + x.vh + ')');
    for (const chip of x.chips) assert.ok(chip.reachable, w + 'x' + h + ': "' + chip.text + '" is tappable (' + chip.hit + ')');
    rows.push(w + 'x' + h + ': card ' + x.rect.w + 'x' + x.rect.h + ' at ' + x.rect.t + '..' + x.rect.b + ', heading on screen, both buttons tappable');
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the add-to-Home-Screen card fits the screen at 200% zoom\n  ' + rows.join('\n  '));
});
