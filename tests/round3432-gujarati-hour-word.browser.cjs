const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; const total = 4200;
  for (let i = 0; i < 3; i++) days[dk(new Date(Date.now() - i * 86400000))] = 1400;
  const seed = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify(s.st));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { st: { total, plays: 3, videos: { dQw4w9WgXcQ: { secs: total, plays: 3, title: 'Test video' } }, days, hours: { 20: total } }, lang });
    await boot();
  };
  const statsText = () => p.evaluate(() => {
    const ids = ['statsTotal', 'statsInsight', 'statsAvg', 'statsBest', 'statsWeek'];
    return ids.map((id) => { const el = document.getElementById(id); return el && !el.hidden ? el.textContent.trim() : ''; }).join(' | ');
  });
  const cardText = () => p.evaluate(async () => {
    const seen = [];
    const proto = CanvasRenderingContext2D.prototype, of = proto.fillText;
    proto.fillText = function (txt, ...rest) { try { seen.push(String(txt)); } catch (e) {} return of.call(this, txt, ...rest); };
    const b = document.getElementById('monthCardBtn294'); if (b) b.click();
    await new Promise((r) => setTimeout(r, 900));
    return seen.join(' | ');
  });

  await seed('gu');
  const gu = await statsText();
  assert.ok(/કલાક/.test(gu), 'the Gujarati stats name the hour કલાક, got "' + gu + '"');
  assert.ok(!/કલા(?!ક)/.test(gu), 'no Gujarati figure uses the bare કલા, which reads as "art", got "' + gu + '"');
  const guCard = await cardText();
  assert.ok(/કલાક/.test(guCard), 'the Gujarati month card names the hour કલાક, got "' + guCard + '"');
  assert.ok(!/કલા(?!ક)/.test(guCard), 'the Gujarati month card has no bare કલા, got "' + guCard + '"');

  await seed('hi');
  const hi = await statsText();
  assert.ok(/घं/.test(hi) && !/કલા/.test(hi), 'Hindi keeps घं, got "' + hi + '"');
  await seed('en');
  const en = await statsText();
  assert.ok(/hr/.test(en) && !/કલા/.test(en), 'English keeps hr, got "' + en + '"');

  console.log('PASS Gujarati says કલાક for an hour, Hindi and English unchanged');
});
