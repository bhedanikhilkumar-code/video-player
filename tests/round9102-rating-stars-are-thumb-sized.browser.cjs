// Round 9102: the rating card's five stars measured 28x28 - a 24px glyph with 2px 3px padding - on every phone.
// Round 9101 gave them 44x44 at the narrow and short sizes only, which left the size most people hold with a tap
// target below the 44px a thumb needs. Each star is now a 44x44 target with the glyph centred, and the row may
// wrap where five of them no longer fit the card.
// The property this asserts: every star is at least 44x44, inside the card, and the thing under its own centre;
// pressing the fifth one records a five-star rating. The run prints the measured sizes.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c,errors}) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  // The card is raised by the player's own state feed for a video in favourites with no rating yet, and curId is
  // only set on the video path - so the test opens a library row, then sends the state a finished video sends.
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
  const read = () => p.evaluate(() => {
    const card = document.querySelector('.rate-after281');
    if (!card) return { missing: true };
    const b = card.getBoundingClientRect();
    const inside = (r) => r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.right <= innerWidth + 0.5;
    const stars = [].slice.call(card.querySelectorAll('.rate-star')).map(x => {
      // a star below the fold of a scrolling card is reached by scrolling, not by being outside the card
      card.scrollTop = Math.max(0, x.offsetTop - 8);
      const r = x.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { w: Math.round(r.width), h: Math.round(r.height), inCard: r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5,
        inView: inside(r), reachable: hit ? (hit === x || x.contains(hit)) : false };
    });
    card.scrollTop = 0;
    return { vw: innerWidth, vh: innerHeight, rect: { t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) },
      inView: inside(b), stars };
  });
  const rows = [];

  for (const [w, h] of [[390, 844], [320, 568], [160, 284], [320, 160]]) {
    await raise(w, h);
    const m = await read();
    assert.ok(!m.missing, w + 'x' + h + ': the rating card appeared');
    assert.ok(m.inView, w + 'x' + h + ': the card is on screen (' + JSON.stringify(m.rect) + ')');
    assert.equal(m.stars.length, 5, w + 'x' + h + ': five stars (' + m.stars.length + ')');
    for (const s of m.stars) {
      assert.ok(s.w >= 44 && s.h >= 44, w + 'x' + h + ': every star is at least 44x44 (' + s.w + 'x' + s.h + ')');
      assert.ok(s.inCard, w + 'x' + h + ': every star sits inside the card');
      assert.ok(s.inView, w + 'x' + h + ': and on screen');
      assert.ok(s.reachable, w + 'x' + h + ': and is the thing under its own centre');
    }
    rows.push(w + 'x' + h + ': card ' + m.rect.w + 'x' + m.rect.h + ', stars ' + m.stars.map(s => s.w + 'x' + s.h).join(' '));
    if (w === 390) {
      // pressing the fifth star records a five-star rating - the proof the target works, not just that it is big
      await p.locator('.rate-after281 .rate-star').nth(4).click({ timeout: 5000 });
      await p.waitForTimeout(600);
      const rated = await p.evaluate(() => {
        const m = JSON.parse(localStorage.getItem('vp-rate.v1') || '{}');
        return { card: !!document.querySelector('.rate-after281'), value: m['dQw4w9WgXcQ'] };
      });
      assert.equal(rated.value, 5, '390x844: pressing the fifth star records a five (' + JSON.stringify(rated) + ')');
      assert.equal(rated.card, false, '390x844: and the card goes away');
      rows.push('390x844: fifth star pressed, rating stored as 5, card gone');
    }
  }
  assert.deepEqual((errors || []).filter(e => /error/i.test(String(e))), [], 'no page errors');
  console.log('PASS the rating stars are thumb-sized\n  ' + rows.join('\n  '));
});
