const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {};
  for (let i = 0; i < 7; i++) { const d = new Date(Date.now() - i * 86400000); days[dk(d)] = i === 0 ? 0 : 1800; } // today nothing, six days 30 min
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total: 10800, plays: 6, videos: { dQw4w9WgXcQ: { secs: 10800, plays: 6, title: 'Test video' } }, days, hours: { 21: 10800 } });
  await boot();
  const bars = await p.evaluate(async () => {
    const proto = CanvasRenderingContext2D.prototype;
    let pts = [];
    const ob = proto.beginPath, om = proto.moveTo, oa = proto.arcTo, ol = proto.lineTo, of = proto.fill;
    proto.beginPath = function (...a) { pts = []; return ob.apply(this, a); };
    proto.moveTo = function (x, y) { pts.push([x, y]); return om.call(this, x, y); };
    proto.lineTo = function (x, y) { pts.push([x, y]); return ol.call(this, x, y); };
    proto.arcTo = function (x1, y1, x2, y2, r) { pts.push([x1, y1], [x2, y2]); return oa.call(this, x1, y1, x2, y2, r); };
    const rects = [];
    proto.fill = function (...a) {
      if (pts.length >= 4) {
        const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
        rects.push({ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
      }
      return of.apply(this, a);
    };
    const b = document.getElementById('weekCardBtn');
    if (b) b.click();
    await new Promise((r) => setTimeout(r, 900));
    // the seven day bars: same width, all sitting on the 920 baseline
    const onBase = rects.filter((r) => Math.abs(r.y1 - 920) < 2 && r.x1 - r.x0 > 60);
    return onBase.sort((a, b2) => a.x0 - b2.x0).map((r) => ({ x: Math.round(r.x0), h: Math.round(r.y1 - r.y0) }));
  });
  assert.equal(bars.length, 7, 'seven bars are drawn on the baseline, got ' + JSON.stringify(bars));
  const today = bars[6];
  assert.ok(today.h <= 8, 'the day with nothing watched draws a flat baseline, got ' + today.h + 'px');
  const watched = bars.slice(0, 6);
  assert.ok(watched.every((b) => b.h >= 10), 'the days with watching still draw their bars, got ' + JSON.stringify(watched));
  console.log('PASS the week card draws a flat baseline for a day with nothing watched: ' + JSON.stringify(bars));
});
