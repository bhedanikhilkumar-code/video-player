// Round 9101: the after-finishing rating pill is anchored 76px above the bottom edge and wraps, so on a short
// viewport - 320x160 at 200% zoom - its sentence, five stars and Not now chip stack taller than the 84px of room
// above that anchor and the card's top goes off the screen.
// Below 200px of width or height it hangs from the top edge with a ceiling and scrolls inside itself.
// The card only appears when the player reports state 0 for a favourite that has no rating yet, so the test puts
// the playing id into favourites and calls the app's own state hook.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 8)), 44 + i * 2); return b; }
  // The card is raised by the app's own state feed for a video that is in favourites and has no rating yet, and
  // curId is only set on the video path - so the test opens a library row (as a person would) and then sends the
  // state the player sends when a video finishes.
  const raise = async (w, h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [{ id: 'dQw4w9WgXcQ', title: 'A video title' }],
        favs: [{ id: 'dQw4w9WgXcQ', title: 'A video title' }],
        queue: [], later: []
      }));
      localStorage.removeItem('vp-rate.v1');
    });
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => {
      const row = document.querySelector('.lib-item[data-vid]') || document.querySelector('[data-vid]');
      const open = row && (row.querySelector('.lib-open') || row.querySelector('button'));
      if (open) open.click(); else if (row) row.click();
    });
    await p.waitForTimeout(900);
    await p.evaluate(() => { if (typeof window.__vpStateFx === 'function') window.__vpStateFx(0); });
    await p.waitForTimeout(800);
  };
  const settle = async () => {
    const snap = () => p.evaluate(() => { const e = document.querySelector('.rate-after281'); if (!e) return '';
      const b = e.getBoundingClientRect(); return [Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)].join(','); });
    let last = null, same = 0;
    for (let i = 0; i < 30 && same < 4; i++) { const s = await snap(); if (s === last) same++; else { same = 0; last = s; } await p.waitForTimeout(90); }
    return same >= 4;
  };
  const read = () => p.evaluate(() => {
    const card = document.querySelector('.rate-after281');
    if (!card) return { missing: true };
    const b = card.getBoundingClientRect();
    const cs = getComputedStyle(card);
    const inside = (r) => r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
    const stars = [].slice.call(card.querySelectorAll('.rate-star')).map(x => { const r = x.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), inView: inside(r) }; });
    const later = card.querySelector('.rate-after-skip') || [].slice.call(card.querySelectorAll('button')).pop();
    // Round 9103: once the stars became 44x44 the card is taller than a 160px screen and scrolls, so the last
    // button is reached by scrolling the card to it - which is how a person reaches it - rather than being
    // expected to sit in the visible band without one.
    if (later) card.scrollTop = Math.max(0, later.offsetTop - 8);
    const lr = later ? later.getBoundingClientRect() : null;
    // The hit test runs while the card is still scrolled to the button, because that is the state a finger taps in.
    const laterHit = lr ? (() => { const hit = document.elementFromPoint(Math.round(lr.left + lr.width / 2), Math.round(lr.top + lr.height / 2)); return hit ? (hit === later || later.contains(hit)) : false; })() : false;
    card.scrollTop = 0;
    return { vw: innerWidth, vh: innerHeight, css: { top: cs.top, bottom: cs.bottom, maxHeight: cs.maxHeight, overflowY: cs.overflowY },
      rect: { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) },
      inView: inside(b), sh: card.scrollHeight, ch: card.clientHeight,
      text: (card.querySelector('.rate-after-t') || {}).textContent, stars,
      later: lr ? { w: Math.round(lr.width), h: Math.round(lr.height), inView: inside(lr), reachable: laterHit } : null };
  });
  const rows = [];

  await raise(320, 160);
  const stable = await settle();
  const m = await read();
  assert.ok(!m.missing, 'the rating pill appeared');
  assert.ok(stable, 'the pill held still for four readings');
  assert.equal(m.vh, 160, 'the viewport is 160 CSS px tall (' + m.vh + ')');
  assert.ok(m.inView, 'the whole pill is on screen (' + JSON.stringify(m.rect) + ')');
  assert.ok(m.rect.t >= 4 && m.rect.t <= 20, 'it hangs from the top edge (' + m.rect.t + ', css top ' + m.css.top + ')');
  assert.ok(m.rect.h >= 60, 'and has a real height (' + m.rect.h + ')');
  assert.equal(m.stars.length, 5, 'all five stars are there (' + m.stars.length + ')');
  for (const s of m.stars) assert.ok(s.w >= 30 && s.h >= 30, 'each star is tappable (' + s.w + 'x' + s.h + ')');
  assert.ok(m.later && m.later.inView && m.later.reachable, 'Not now is on screen and tappable (' + JSON.stringify(m.later) + ')');
  const overlap = await p.evaluate(() => {
    const card = document.querySelector('.rate-after281').getBoundingClientRect();
    const ctl = document.querySelector('.music-controls') || document.getElementById('lpVideo');
    if (!ctl) return { none: true };
    const r = ctl.getBoundingClientRect();
    const overlaps = !(card.right <= r.left || r.right <= card.left || card.bottom <= r.top || r.bottom <= card.top);
    return { overlaps, ctlTop: Math.round(r.top), ctlBottom: Math.round(r.bottom), cardBottom: Math.round(card.bottom) };
  });
  // the card can be answered and dismissed at this size, so whatever it covers is covered only until it is
  const answered = await p.evaluate(async () => {
    const card = document.querySelector('.rate-after281');
    const star = card.querySelectorAll('.rate-star')[3];
    star.click();
    await new Promise(r => setTimeout(r, 600));
    return !document.querySelector('.rate-after281');
  });
  assert.ok(answered, 'a star can be tapped and the card goes away at this size');
  rows.push('320x160: pill ' + m.rect.w + 'x' + m.rect.h + ' at ' + m.rect.t + '..' + m.rect.b + ' (content ' + m.sh + ' in ' + m.ch + '), 5 stars, Not now tappable, overlaps player controls: ' + JSON.stringify(overlap) + ', answered with a star');

  await raise(160, 284);
  const s2 = await settle();
  const n = await read();
  assert.ok(!n.missing && s2, '160x284: the pill appeared and held still');
  assert.ok(n.inView, '160x284: the whole pill is on screen (' + JSON.stringify(n.rect) + ')');
  assert.equal(n.stars.length, 5, '160x284: all five stars are there');
  rows.push('160x284: pill ' + n.rect.w + 'x' + n.rect.h + ' at ' + n.rect.t + '..' + n.rect.b);

  await raise(320, 568);
  const s3 = await settle();
  const w = await read();
  assert.ok(!w.missing && s3, '320x568: the pill appeared and held still');
  assert.ok(w.inView, '320x568: the pill is on screen (' + JSON.stringify(w.rect) + ')');
  assert.ok(w.rect.b <= w.vh - 40, '320x568: still anchored above the bottom edge (bottom ' + w.rect.b + ' of ' + w.vh + ')');
  rows.push('320x568: pill ' + w.rect.w + 'x' + w.rect.h + ' at ' + w.rect.t + '..' + w.rect.b + ' (unchanged)');
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the rating pill fits a short screen\n  ' + rows.join('\n  '));
});
