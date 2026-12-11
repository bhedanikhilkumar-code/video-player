// Round 8330 (worker 4): with a clip loaded, the floating mini player sat on top of the control the keyboard had just
// focused. Measured before the fix at 390x844 with every <details> open: 1,399 tab stops, 429 of them covered at the
// centre of their visible part, and every one of the 429 by the mini player - video#lpVideo 284, div.lpMiniBar447 70,
// button#lpMiniBack447 59, div#lpViewWrap.lpMini447 14, button#lpMiniClose447 2.
//
// The scan presses Tab from the top of the page and, for each stop, hit-tests the centre of the part of the control
// that is actually inside the viewport. That detail matters: hit-testing the clamped rect centre read 428 false
// positives on the first pass, because a control half outside the viewport was probed at a point outside itself.
//
// Row 1: no tab stop is covered by the mini player.
// Row 2: the named controls that were covered before are covered now zero times (a named sample, so the fix is proved
//        against the ones that were actually broken rather than against whatever the new sample happens to contain).
// Row 3: the mini player's own controls stay in the tab order and are not covered by anything outside it - the fix must
//        not buy one surface's visibility with another surface's reachability.
const assert = require('node:assert');

const MINI = 'video#lpVideo, .lpMini447, .lpMiniBar447, #lpMiniBack447, #lpMiniClose447';

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' })); });
  await p.goto(origin + '?cb=r8330', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.documentElement.classList.add('low-fx'); document.querySelectorAll('details').forEach((d) => { d.open = true; }); window.scrollTo(0, 0); });
  await p.waitForTimeout(600);

  const stops = [];
  for (let i = 0; i < 1400; i++) {
    await p.keyboard.press('Tab');
    const info = await p.evaluate((miniSel) => {
      const e = document.activeElement;
      if (!e || e === document.body) return null;
      const r = e.getBoundingClientRect();
      const nm = (n) => n ? n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\s+/)[0] : '') : 'none';
      const ix0 = Math.max(0, r.left), iy0 = Math.max(0, r.top), ix1 = Math.min(innerWidth, r.right), iy1 = Math.min(innerHeight, r.bottom);
      if (ix1 - ix0 <= 0 || iy1 - iy0 <= 0) return { el: nm(e), off: true };
      const hit = document.elementFromPoint((ix0 + ix1) / 2, (iy0 + iy1) / 2);
      const covered = !!(hit && hit !== e && !e.contains(hit) && !hit.contains(e));
      const byMini = covered ? !!hit.closest(miniSel) : false;
      const room = getComputedStyle(document.documentElement).getPropertyValue('--vp-mini-h').trim();
      return { el: nm(e), id: e.id, covered, byMini, by: covered ? nm(hit) : null, inMini: !!e.closest(miniSel), room: parseFloat(room) || 0 };
    }, MINI);
    if (info) stops.push(info);
  }

  const covered = stops.filter((s) => s.covered);
  const byMini = covered.filter((s) => s.byMini);
  assert.ok(stops.length > 1200, 'expected the full tab order, measured ' + stops.length + ' stops');
  assert.deepStrictEqual(byMini.slice(0, 12).map((s) => s.el + ' by ' + s.by), [], 'tab stops hidden behind the mini player');

  const named = ['summary#appendTitle443', 'div#lpSeekBar', 'button#cmBuild552', 'button#tellFriendBtn'];
  const namedCovered = covered.filter((s) => named.some((n) => s.el.startsWith(n.split('#')[0] + '#' + n.split('#')[1])));
  assert.deepStrictEqual(namedCovered.map((s) => s.el + ' by ' + s.by), [], 'the controls that were covered before are covered again');

  const miniStops = stops.filter((s) => s.inMini);
  assert.ok(miniStops.length >= 2, 'the mini player\'s own controls left the tab order: ' + miniStops.length);
  const miniCoveredByOutside = covered.filter((s) => s.inMini && !s.byMini);
  assert.deepStrictEqual(miniCoveredByOutside.map((s) => s.el + ' by ' + s.by), [], 'a mini player control is covered by something outside it');

  const room = Math.max(...stops.map((s) => s.room));
  // the rule that made it work, printed so a green run cannot hide a mechanism that never engaged
  assert.ok(room > 100, 'the mini player room never reached the page (--vp-mini-h max ' + room + 'px), so the scroll padding was inert');
  console.log('PASS round8330: --vp-mini-h reached ' + room + 'px (html scroll-padding-bottom ' + (room + 12) + 'px) | '
    + stops.length + ' tab stops, ' + byMini.length + ' behind the mini player, '
    + covered.length + ' covered by anything, ' + miniStops.length + ' mini player stops still reachable');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
