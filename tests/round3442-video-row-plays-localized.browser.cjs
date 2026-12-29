const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = async (lang) => {
    await p.evaluate((l) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 7320, plays: 13, videos: { a: { secs: 7260, plays: 12, title: 'Big' }, b: { secs: 60, plays: 1, title: 'Small' } }, days: {}, hours: {} }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
    }, lang);
    await boot();
    return p.evaluate(() => ({ rows: [...document.querySelectorAll('#statsList > *')].map((x) => x.textContent), tot: document.getElementById('statsTotal').textContent }));
  };
  for (const lang of ['hi', 'gu']) {
    const r = await seed(lang);
    // Round 9029: same as round 3441 - the play count now reads "60 YouTube बार", so the word after the
    // number is the source, not the count. The regex that expected the count word to sit against the
    // separator returned null and the test crashed instead of reporting.
    // Round 9030: this used to index the match straight away, so a total line it did not recognise threw
    // "Cannot read properties of null" - a crash that reads like a broken page and tells the next person
    // nothing. It names what it looked for and what it found, the way round 3441 fails.
    const src = r.tot.match(/YouTube (\S+)/);
    assert.ok(src, lang + ' total line names the source of its play count ("YouTube <count word>"), got ' + JSON.stringify(r.tot));
    const word = src[1];
    assert.ok(r.rows.every((t) => !/\dx\b/.test(t)), lang + ' rows must not use "Nx", got ' + JSON.stringify(r.rows));
    assert.ok(r.rows[0].includes('12 ' + word), lang + ' row reuses the total line word "' + word + '", got ' + JSON.stringify(r.rows));
  }
  const en = await seed('en');
  assert.ok(/12 plays/.test(en.rows[0]) && /1 play\b/.test(en.rows[1]), 'EN rows read plays, got ' + JSON.stringify(en.rows));
});
