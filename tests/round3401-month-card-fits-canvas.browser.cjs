const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {};
  let total = 0;
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.now() - i * 86400000);
    const secs = i === 7 ? 7200 : (i % 4 === 0 ? 3600 : 900);
    days[dk(d)] = secs; total += secs;
  }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 30, videos: { dQw4w9WgXcQ: { secs: total, plays: 30, title: 'Test video' } }, days, hours: { 20: 4000 } });
  await boot();
  await p.evaluate(() => {
    window.__card = { w: 0, h: 0, corners: [], texts: [] };
    const P = CanvasRenderingContext2D.prototype;
    const oa = P.arcTo, of = P.fillText;
    P.arcTo = function (x1, y1, x2, y2, r) { window.__card.corners.push([x2, y2, y2 - y1]); return oa.apply(this, arguments); };
    P.fillText = function (t, x, y) { window.__card.texts.push([String(t), x, y]); return of.apply(this, arguments); };
    const og = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function () { const c = og.apply(this, arguments); window.__card.w = this.width; window.__card.h = this.height; return c; };
    document.getElementById('monthCardBtn294').click();
  });
  const card = await p.evaluate(() => window.__card);
  const W = card.w, H = card.h;
  assert.equal(W, 1080);
  assert.equal(H, 1350);
  const cells = card.corners.filter((c) => c[2] >= 40 && c[2] <= 200);
  assert.ok(cells.length >= 30, 'thirty day cells were drawn, got ' + cells.length);
  const outside = cells.filter(([x, y]) => y > H - 1 || x > W - 1);
  assert.deepEqual(outside, [], 'every day cell is drawn inside the card');
  const bestT = card.texts.find(([t]) => t.indexOf('Best day') === 0);
  assert.ok(bestT, 'the best day line is drawn');
  assert.ok(bestT[2] <= H - 40, 'the best day line sits inside the card, y=' + bestT[2]);
  const foot = card.texts.find(([t]) => t.indexOf('Made on this device') > -1);
  assert.ok(foot, 'the footer line is drawn');
  const gridBottom = Math.max.apply(null, cells.map((c) => c[1]));
  assert.ok(foot[2] >= gridBottom + 20, 'the footer sits below the day grid, footer y=' + foot[2] + ' grid bottom=' + gridBottom);
  console.log('PASS the month card fits its canvas');
});
