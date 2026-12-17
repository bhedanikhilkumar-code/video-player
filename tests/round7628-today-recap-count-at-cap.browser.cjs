const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = (count, lang) => p.evaluate((s) => {
    const hist = [];
    const t = new Date(2027, 4, 15, 9, 0, 0).getTime();
    for (let i = 0; i < s.count; i++) hist.push({ id: 'id' + String(i + 1).padStart(9, '0'), title: 'Vid ' + (i + 1), ts: t + i * 60000 });
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 600 * s.count, plays: s.count, firstDay: '2027-05-01', videos: { id000000000: { secs: 600 * s.count, plays: s.count, title: 'A' } }, days: { '2027-05-15': 600 * s.count }, hours: { 9: 600 * s.count } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist, favs: [], queue: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { count, lang });
  const recap = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 350));
      document.getElementById('recapBtn').click();
      await new Promise((r) => setTimeout(r, 300));
      return document.getElementById('recapBox').value.split('\n');
    });
  };
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  await p.setViewportSize({ width: 390, height: 1200 });

  // Below the cap: today's own count is exact.
  await seed(3, 'en');
  const small = await recap();
  console.log('recap below the cap: ' + JSON.stringify(small.slice(0, 3)));
  assert.match(small[1], /^Watched: 30 min, 3 videos$/, 'a short day counts exactly, got ' + JSON.stringify(small.slice(0, 3)));

  // Twenty-four videos in one day against a twenty-row history: the oldest four are gone.
  await seed(24, 'en');
  const full = await recap();
  // Round 7628: the day total counted the rows still held and read as if they were the whole day.
  console.log('recap at the 20-row cap: ' + JSON.stringify(full.slice(0, 3)));
  assert.match(full[1], /^Watched: 4 hr, at least 20 videos$/, 'the day total says at least, got ' + JSON.stringify(full.slice(0, 3)));
  assert.ok(!/^Watched: 4 hr, 20 videos$/.test(full[1]), 'and does not claim exactly twenty, got ' + JSON.stringify(full[1]));

  // The same words in Hindi.
  await seed(24, 'hi');
  const hi = await recap();
  console.log('recap at the cap in hi: ' + JSON.stringify(hi.slice(0, 3)));
  assert.match(hi[1], /\u0915\u092e \u0938\u0947 \u0915\u092e 20 \u0935\u0940\u0921\u093f\u092f\u094b/, 'the Hindi total says at least, got ' + JSON.stringify(hi.slice(0, 3)));
  assert.ok(!/at least/.test(hi.join('\n')), 'with no English left in it, got ' + JSON.stringify(hi.slice(0, 3)));
});
