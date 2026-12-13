const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const day = dk(new Date());
  const seed = async (lang, plays) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3600, plays: s.plays, videos: { a: { secs: 3600, plays: s.plays, title: 'Vid' } }, days: { [s.day]: 3600 }, hours: { 20: 3600 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang, plays, day });
    await boot();
    return p.evaluate(() => ({ ins: document.getElementById('statsInsight').textContent, tot: document.getElementById('statsTotal').textContent }));
  };
  for (const lang of ['hi', 'gu']) {
    const r = await seed(lang, 60);
    assert.ok(!/\d+x\)/.test(r.ins), lang + ' most replayed must not use "60x", got "' + r.ins + '"');
    // Round 9029: the total line names the source of its play count (round 8825), so the count word is
    // no longer the one straight after the number - "60 YouTube बार" - and the old slice read "YouTube".
    // The word to match is the one the line uses for the count itself.
    // Round 9030: same guard as round 3442 - a total line without the source word fails with a sentence
    // rather than a null dereference.
    const src = r.tot.match(/YouTube (\S+)/);
    assert.ok(src, lang + ' total line names the source of its play count ("YouTube <count word>"), got ' + JSON.stringify(r.tot));
    const word = [src[1]];
    assert.ok(word.some((w) => r.ins.includes('60 ' + w)), lang + ' insight reuses the total line word, got "' + r.ins + '" vs "' + r.tot + '"');
  }
  const en = await seed('en', 60);
  assert.match(en.ins, /Vid \(60 plays\)/, 'EN reads plays, got "' + en.ins + '"');
});
