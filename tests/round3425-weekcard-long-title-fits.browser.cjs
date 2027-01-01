const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 7; i++) { const d = new Date(Date.now() - i * 86400000); days[dk(d)] = 3600; total += 3600; }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 7, videos: { dQw4w9WgXcQ: { secs: total, plays: 7, title: 'Ek bahut lamba video title jo do line me aata hai aur footer tak pahunch jata hai' } }, days, hours: { 21: total } });
  await boot();
  const out = await p.evaluate(async () => {
    const drawn = [];
    const proto = CanvasRenderingContext2D.prototype, of = proto.fillText;
    proto.fillText = function (txt, x, y, ...rest) { try { drawn.push({ t: String(txt), y: y }); } catch (e) {} return of.call(this, txt, x, y, ...rest); };
    const b = document.getElementById('weekCardBtn'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 900));
    return drawn;
  });
  const footIdx = out.findIndex((d) => /Made on this device/.test(d.t));
  assert.ok(footIdx > 0, 'the card drew its footer line');
  const footerY = out[footIdx].y;
  const mostIdx = out.findIndex((d) => /Most watched/.test(d.t));
  assert.ok(mostIdx > 0, 'the card drew the Most watched heading');
  const titleLines = out.slice(mostIdx + 1, footIdx);
  assert.ok(titleLines.length >= 1, 'the title was drawn, got ' + JSON.stringify(titleLines));
  const tooLow = titleLines.filter((d) => d.y > footerY - 60);
  assert.deepEqual(tooLow.map((d) => d.t + ' at ' + d.y), [], 'every title line stays clear of the footer at y=' + footerY);
  console.log('PASS the long title stays above the footer: ' + JSON.stringify(titleLines.map((d) => d.y)));
});
