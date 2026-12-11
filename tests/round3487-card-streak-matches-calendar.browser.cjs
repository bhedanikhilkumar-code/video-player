const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  // A run of days with one day holding only a fraction of a second in the middle - the calendar,
  // its shaded squares and the month report all treat that day as no watching, so the run is two.
  const days = { [dk(now)]: 900, [dk(new Date(now.getTime() - 86400000))]: 900, [dk(new Date(now.getTime() - 2 * 86400000))]: 0.4, [dk(new Date(now.getTime() - 3 * 86400000))]: 900 };
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total: 2700.4, plays: 4, days, videos: { dQw4w9WgXcQ: { secs: 2700.4, plays: 4, title: 'Test video' } }, hours: { 20: 2700 } });
  await p.setViewportSize({ width: 390, height: 900 });
  await boot();
  const out = await p.evaluate(async () => {
    const c = document.getElementById('actCalCard');
    if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); }
    await new Promise((r) => setTimeout(r, 200));
    const sum = (document.getElementById('acSum') || {}).textContent || '';
    const m = sum.match(/Current streak:\s*(\d+)/);
    const drawn = {};
    const P = CanvasRenderingContext2D.prototype, of = P.fillText;
    for (const btn of ['weekCardBtn', 'monthCardBtn294']) {
      window.__texts = [];
      P.fillText = function (t) { window.__texts.push(String(t)); return of.apply(this, arguments); };
      const b = document.getElementById(btn); if (b) b.click();
      const line = window.__texts.find((t) => /day streak/.test(t));
      drawn[btn] = line || '';
      P.fillText = of;
    }
    return { sum, calendarStreak: m ? Number(m[1]) : null, week: drawn.weekCardBtn, month: drawn.monthCardBtn294 };
  });
  assert.equal(out.calendarStreak, 2, 'the calendar counts two days in a row, got "' + out.sum + '"');
  assert.match(out.week, /^2 day streak$/, 'the week card says the same streak as the calendar, got "' + out.week + '"');
  assert.match(out.month, /^2 day streak$/, 'so does the month card, got "' + out.month + '"');
  console.log('PASS both cards show the calendar streak: ' + out.week);
});
