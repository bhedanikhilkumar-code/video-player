// Round 9114: the info card's rating row is five .rate-star buttons inside .info-text, styled in the card's own
// block: a 24px glyph with 2px 3px of padding, so each star is a 28x28 target on every phone. Round 9102 put a
// 44px floor under the after-finishing pill's stars, a different family, and left these alone.
//
// The row resolves its video from the thumbnail's src, so the test points #infoThumb at a YouTube thumbnail and
// lets the row's own MutationObserver pick the id up, the way a loaded video does. The property: every star is at
// least 44x44, inside the card, and the thing under its own centre; pressing the fifth records a five-star rating.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

  const open = async (w, h) => {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => {
      // the card is brought up the way the app's own showInfo does it: unhidden, and its thumbnail pointed at a
      // real thumbnail address so the rating row's MutationObserver resolves the video id
      const card = document.getElementById('infoCard');
      if (card) card.hidden = false;
      const t = document.getElementById('infoThumb');
      if (t) t.setAttribute('src', 'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg');
    });
    await p.waitForTimeout(700);
    await p.evaluate(() => {
      const card = document.getElementById('infoCard');
      if (card) card.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
    await p.waitForTimeout(600);
  };
  const read = () => p.evaluate(() => {
    const card = document.getElementById('infoCard');
    const row = document.getElementById('rateRow');
    if (!card || !row) return { missing: true };
    const cb = card.getBoundingClientRect();
    const rb = row.getBoundingClientRect();
    const inside = (r) => r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5;
    const stars = [].slice.call(row.querySelectorAll('.rate-star')).map((s) => {
      const r = s.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return {
        n: Number(s.dataset.n), w: Math.round(r.width), h: Math.round(r.height),
        t: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right),
        inView: inside(r), own: hit ? (hit === s || s.contains(hit)) : false,
        inCard: r.left >= cb.left - 0.5 && r.right <= cb.right + 0.5,
        pressed: s.getAttribute('aria-pressed')
      };
    });
    return {
      vw: innerWidth, vh: innerHeight,
      card: { t: Math.round(cb.top), b: Math.round(cb.bottom), w: Math.round(cb.width), h: Math.round(cb.height), inView: inside(cb) },
      row: { t: Math.round(rb.top), h: Math.round(rb.height), w: Math.round(rb.width), inView: inside(rb) },
      stars, txt: (document.getElementById('rateTxt') || {}).textContent
    };
  });

  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => localStorage.removeItem('vp-rate.v1'));
  await open(390, 844);

  const m = await read();
  assert.ok(!m.missing, 'the info card and its rating row are there');
  assert.equal(m.stars.length, 5, 'all five stars are there (' + m.stars.length + ')');
  for (const s of m.stars) {
    assert.ok(s.w >= 44 && s.h >= 44, 'star ' + s.n + ' is at least 44x44 (' + s.w + 'x' + s.h + ')');
    assert.ok(s.inView, 'star ' + s.n + ' is on screen (' + JSON.stringify(s) + ')');
    assert.ok(s.inCard, 'star ' + s.n + ' is inside the card (' + s.l + '..' + s.r + ' in ' + m.card.t + '..' + m.card.b + ')');
    assert.ok(s.own, 'star ' + s.n + ' is the thing under its own centre');
  }
  assert.ok(m.row.inView, 'the rating row is on screen (' + JSON.stringify(m.row) + ')');
  const gap = m.stars.slice(1).map((s, i) => s.l - m.stars[i].r);
  assert.ok(Math.max.apply(null, gap) < 44, 'the stars sit next to each other, not scattered across the card (' + JSON.stringify(gap) + ')');

  // pressing the fifth records a five-star rating
  const fifth = m.stars[4];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: Math.round(fifth.l + fifth.w / 2), y: Math.round(fifth.t + fifth.h / 2) }] });
  await p.waitForTimeout(70);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await p.waitForTimeout(700);
  const after = await read();
  const stored = await p.evaluate(() => localStorage.getItem('vp-rate.v1'));
  assert.ok(after.stars.every((s) => s.pressed === 'true'), 'all five stars read as pressed after a five-star press (' + JSON.stringify(after.stars.map((s) => s.pressed)) + ')');
  assert.deepEqual(JSON.parse(stored || '{}'), { dQw4w9WgXcQ: 5 }, 'the rating is stored as five (' + stored + ')');

  // a narrow phone keeps the floor and the stars wrap instead of overflowing the card
  await open(320, 568);
  const n = await read();
  assert.equal(n.stars.length, 5, '320x568: all five stars are there (' + n.stars.length + ')');
  for (const s of n.stars) {
    assert.ok(s.w >= 44 && s.h >= 44, '320x568: star ' + s.n + ' is at least 44x44 (' + s.w + 'x' + s.h + ')');
    assert.ok(s.inCard, '320x568: star ' + s.n + ' stays inside the card (' + s.l + '..' + s.r + ')');
    assert.ok(s.inView, '320x568: star ' + s.n + ' is on screen (' + s.t + ')');
    assert.ok(s.own, '320x568: star ' + s.n + ' is the thing under its own centre');
  }
  assert.ok(n.row.inView, '320x568: the rating row is on screen (' + JSON.stringify(n.row) + ')');

  console.log('round 9114: 390x844 stars ' + JSON.stringify(m.stars.map((s) => s.w + 'x' + s.h)) + ', row ' + m.row.w + ' wide in a ' + m.card.w + ' card, gaps ' + JSON.stringify(gap));
  console.log('  press five: stored ' + stored + ', pressed ' + JSON.stringify(after.stars.map((s) => s.pressed)) + ', label "' + after.txt + '"');
  console.log('  320x568 stars ' + JSON.stringify(n.stars.map((s) => s.w + 'x' + s.h)) + ' at tops ' + JSON.stringify(n.stars.map((s) => s.t)) + ', row ' + n.row.w + ' wide in a ' + n.card.w + ' card');
  assert.deepEqual(errors, [], 'no page errors: ' + errors.join(' | '));
});
