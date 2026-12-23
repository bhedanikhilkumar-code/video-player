const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const mk = (n) => 'id' + String(n).padStart(9, '0');
  const seed = (perDay, lang) => p.evaluate((s) => {
    const hist = [], days = {};
    let n = 0;
    for (let d = 0; d < s.perDay.length; d++) {
      const t = new Date(2027, 4, 15 - d, 20, 0, 0).getTime();
      for (let i = 0; i < s.perDay[d]; i++) { n++; hist.push({ id: 'id' + String(n).padStart(9, '0'), title: 'Vid ' + n, ts: t + i * 60000 }); }
      days[['2027-05-15', '2027-05-14', '2027-05-13', '2027-05-12'][d]] = 600 * s.perDay[d];
    }
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 600 * n, plays: n, firstDay: '2027-05-01', videos: { id000000000: { secs: 600 * n, plays: n, title: 'A' } }, days, hours: { 20: 600 * n } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist, favs: [], queue: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true, badgesSeed: true, badges: {} }));
  }, { perDay, lang });
  const recap = async () => {
    await boot();
    return p.evaluate(async () => {
      const b = document.getElementById('statsBtn'); if (b) b.click();
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      await new Promise((r) => setTimeout(r, 350));
      document.getElementById('wrecapBtn').click();
      await new Promise((r) => setTimeout(r, 300));
      return document.getElementById('wrecapBox').value.split('\n');
    });
  };
  await p.clock.install({ time: new Date('2027-05-15T12:00:00') });
  await p.setViewportSize({ width: 390, height: 1200 });

  // Below the cap: nothing was dropped, so the counts stay exact.
  await seed([2, 0, 0, 0], 'en');
  const small = await recap();
  assert.match(small[1], /^Watched: 20 min, 2 videos$/, 'a short history counts exactly, got ' + JSON.stringify(small.slice(0, 3)));
  assert.match(small[3], /- 20 min, 2 videos$/, 'and so does its day, got ' + JSON.stringify(small.slice(2, 5)));

  // At the cap (20 rows kept): the day lists and the week total can only be a lower bound.
  await seed([6, 6, 6, 6], 'en');
  const full = await recap();
  // Round 7627: the recap printed "20 videos" and "6 videos" for a day while the device had already
  // dropped the oldest rows, so the counts read as if nothing was missing.
  assert.match(full[1], /^Watched: 4 hr, at least 20 videos$/, 'the week total says at least, got ' + JSON.stringify(full.slice(0, 3)));
  assert.match(full[3], /- 1 hr, at least 6 videos$/, 'the newest day says at least, got ' + JSON.stringify(full.slice(2, 5)));
  assert.ok(full.some((l) => /at least 2 videos$/.test(l)), 'the trimmed day says at least, got ' + JSON.stringify(full.slice(-4)));

  // Hindi carries the same words, not the English ones.
  await seed([6, 6, 6, 6], 'hi');
  const hi = await recap();
  assert.match(hi[1], /\u0915\u092e \u0938\u0947 \u0915\u092e 20 \u0935\u0940\u0921\u093f\u092f\u094b/, 'the Hindi total says at least, got ' + JSON.stringify(hi.slice(0, 3)));
  assert.ok(!/at least/.test(hi.join('\n')), 'with no English left in it, got ' + JSON.stringify(hi.slice(0, 3)));
});
