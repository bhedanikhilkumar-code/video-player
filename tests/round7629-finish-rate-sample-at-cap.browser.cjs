const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (rows, doneCount, lang) => p.evaluate((s) => {
    const hist = [];
    for (let i = 0; i < s.rows; i++) hist.push({ id: 'id' + String(i + 1).padStart(9, '0'), title: 'Vid ' + (i + 1), ts: Date.now() - i * 3600000, done: i < s.doneCount });
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 600 * s.rows, plays: s.rows, firstDay: '2027-05-01', videos: { id000000000: { secs: 600 * s.rows, plays: s.rows, title: 'A' } }, days: { '2027-05-15': 600 * s.rows }, hours: { 9: 600 * s.rows } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist, favs: [], queue: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { rows, doneCount, lang });
  const insight = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 450));
      const e = document.getElementById('statsInsight');
      return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)';
    });
  };
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  await p.setViewportSize({ width: 390, height: 1200 });

  // Four videos, one finished: nothing was dropped, so the sample is exact.
  await seed(4, 1, 'en');
  const small = await insight();
  assert.match(small, /Finish rate: 25% \u00b7 4 started/, 'a short history reports its own sample, got ' + JSON.stringify(small));

  // Twenty rows is the cap: the device may already have dropped the oldest of them.
  await seed(20, 6, 'en');
  const full = await insight();
  // Round 7629: the finish rate divided by the rows still held and named that number as the videos
  // started, so a capped history read as a complete sample.
  assert.match(full, /Finish rate: \d+% \u00b7 at least 20 started/, 'the sample says at least, got ' + JSON.stringify(full));
  assert.ok(!/\u00b7 20 started/.test(full), 'and does not claim exactly twenty, got ' + JSON.stringify(full));

  // The same words in Hindi.
  await seed(20, 6, 'hi');
  const hi = await insight();
  assert.match(hi, /\u0915\u092e \u0938\u0947 \u0915\u092e 20 \u0936\u0941\u0930\u0942 \u0915\u093f\u090f \u0917\u090f/, 'the Hindi sample says at least, got ' + JSON.stringify(hi));
  assert.ok(!/at least/.test(hi), 'with no English left in it, got ' + JSON.stringify(hi));
});
