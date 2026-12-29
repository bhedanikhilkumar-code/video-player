const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; let total = 0;
  for (let i = 0; i < 7; i++) { const d = new Date(Date.now() - i * 86400000); days[dk(d)] = 1800; total += 1800; }
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, { total, plays: 7, videos: { dQw4w9WgXcQ: { secs: total, plays: 7, title: 'Test video' } }, days, hours: { 21: total } });
  await boot();
  const out = await p.evaluate(async () => {
    const seen = [];
    const proto = CanvasRenderingContext2D.prototype, of = proto.fillText;
    proto.fillText = function (txt, ...rest) { try { seen.push(String(txt)); } catch (e) {} return of.call(this, txt, ...rest); };
    const b = document.getElementById('weekCardBtn');
    if (b) b.click();
    await new Promise((r) => setTimeout(r, 900));
    const want = [];
    for (let off = 6; off >= 0; off--) want.push(new Date(Date.now() - off * 86400000).toLocaleDateString('en-US', { weekday: 'short' }));
    return { seen, want };
  });
  assert.ok(out.seen.length, 'the week card drew text');
  const missing = out.want.filter((w) => out.seen.indexOf(w) === -1);
  assert.deepEqual(missing, [], 'the week card labels every day with its own name (' + out.want.join(' ') + '), missing ' + JSON.stringify(missing) + ' from ' + JSON.stringify(out.seen));
  console.log('PASS the week card labels the seven days ' + out.want.join(' '));
});
