const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (rows, doneCount, lang) => p.evaluate((s) => {
    const hist = [];
    for (let i = 0; i < s.rows; i++) hist.push({ id: 'id' + String(i + 1).padStart(9, '0'), title: 'Vid ' + (i + 1), ts: Date.now() - i * 3600000, done: i < s.doneCount });
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 600 * s.rows, plays: s.rows, firstDay: '2027-05-01', videos: { id000000000: { secs: 600 * s.rows, plays: s.rows, title: 'A' } }, days: { '2027-05-15': 600 * s.rows }, hours: { 9: 600 * s.rows } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist, favs: [], queue: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { rows, doneCount, lang });
  const line = async () => {
    await boot();
    return p.evaluate(async () => {
      const e = document.getElementById('histFinLine');
      return e && !e.hidden ? e.textContent.replace(/\s+/g, ' ').trim() : '(hidden)';
    });
  };
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  await p.setViewportSize({ width: 390, height: 1200 });

  // Four videos, two finished: nothing was dropped, so the pair is exact.
  await seed(4, 2, 'en');
  assert.equal(await line(), '2 / 4 finished', 'a short history reports its own pair');

  // Twenty rows is the cap: the device may already have dropped older ones.
  await seed(20, 2, 'en');
  const full = await line();
  // Round 7630: the denominator named the rows still held as every video started, so a capped
  // history read as a complete sample - the same overreach rounds 7627-7629 fixed beside it.
  assert.equal(full, '2 / at least 20 finished', 'the sample says at least, got ' + JSON.stringify(full));

  // The same words in Hindi.
  await seed(20, 2, 'hi');
  const hi = await line();
  assert.match(hi, /\u0915\u092e \u0938\u0947 \u0915\u092e 20/, 'the Hindi sample says at least, got ' + JSON.stringify(hi));
  assert.ok(!/at least/.test(hi), 'with no English left in it, got ' + JSON.stringify(hi));
});
