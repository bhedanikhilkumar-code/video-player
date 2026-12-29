/* Round 8537: on the month card the accent and the step below it read as the same highlight.

   The card's day cells ramp from dim to bright white by share of the best day, and the best day itself
   is drawn in the theme accent. The ramp topped out at 0.95 alpha white, so the day just below the best
   was almost white - at 390px it read as a second highlight, and a person saw three marked days under a
   line that named two. Measured at the cell centres: the accent was 127,210,191 and the next step down
   was within 55 of it, while the card's own background is 94,85,125.

   The ramp keeps its shape and its meaning - more watching still looks stronger than less - and now runs
   0.30 to 0.60 alpha, which leaves the accent as the only saturated cell. Measured after: accent
   127,210,191, the step just below 178,180,196 (59 apart, and grey where the accent is teal), the mid
   steps 155,153,177 and 142,148,168, and an untouched day 94,85,125. The strings are untouched: the
   line already named the two tied best days. */
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const at = '2027-05-15T20:30:00';
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = (n) => { const d = new Date(at); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return dk(d); };
  await p.clock.install({ time: new Date(at) });
  await p.addInitScript(() => {
    window.__cards = [];
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function () { try { window.__cards.push(this); } catch (e) {} return orig.apply(this, arguments); };
  });

  const days = { [ago(0)]: 900, [ago(1)]: 900, [ago(2)]: 880, [ago(3)]: 450, [ago(4)]: 300 };
  const total = 3430;
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await p.evaluate((a) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: a.total, plays: 8, firstDay: a.first, videos: { aaaaaaaaaaa: { secs: a.total, plays: 8, title: 'Alpha' } }, days: a.days, hours: { 20: a.total } }));
  }, { days, total, first: ago(4) });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.evaluate(() => { window.__cards = []; const b = document.getElementById('monthCardBtn294'); if (b) b.click(); });
  await p.waitForTimeout(800);

  const px = await p.evaluate(() => {
    const cv = (window.__cards || [])[0]; if (!cv) return null;
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    const cols = 6, gapc = 14, rows = Math.ceil(30 / cols), gridTop = 640, gridBottom = 1076, gridL = 130, gridR = W - 130;
    const cell = Math.max(40, Math.floor(Math.min((gridR - gridL - (cols - 1) * gapc) / cols, (gridBottom - gridTop - (rows - 1) * gapc) / rows)));
    const gx = gridL + Math.round((gridR - gridL - (cols * cell + (cols - 1) * gapc)) / 2);
    const at = (i) => { const col = i % cols, rowi = Math.floor(i / cols); const x = gx + col * (cell + gapc) + Math.round(cell / 2), y = gridTop + rowi * (cell + gapc) + Math.round(cell / 2); const d = ctx.getImageData(x, y, 1, 1).data; return [d[0], d[1], d[2]]; };
    // days[] runs oldest to newest, so index 29 is today and 24 is the untouched day.
    return { maxToday: at(29), maxYest: at(28), near: at(27), mid: at(26), low: at(25), zero: at(24) };
  });
  assert.ok(px, 'the month card drew no canvas');

  const dist = (a, b) => Math.round(Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2));
  const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const detail = JSON.stringify({ px, accentVsNear: dist(px.maxToday, px.near), accentVsMid: dist(px.maxToday, px.mid) });

  assert.deepEqual(px.maxToday, px.maxYest, 'both days at the top should carry the accent: ' + detail);
  assert.ok(dist(px.maxToday, px.near) >= 40, 'the accent and the step below it are too close: ' + detail);
  assert.ok(dist(px.maxToday, px.mid) >= 40, 'the accent and a mid step are too close: ' + detail);
  assert.ok(lum(px.near) > lum(px.mid) && lum(px.mid) > lum(px.low) && lum(px.low) > lum(px.zero), 'the ramp stopped climbing with the watching: ' + detail);
  assert.ok(dist(px.near, px.mid) >= 8, 'the two nearest non-max steps are indistinguishable: ' + detail);

  console.log('RAMP ' + detail);
  console.log('PASS 8537: the accent stands apart from the step below it on the month card, and the ramp still climbs with the watching');
});
