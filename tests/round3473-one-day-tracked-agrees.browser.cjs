const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const one = {}; one[dk(now)] = 900;
  const many = {}; for (let i = 0; i < 5; i++) many[dk(new Date(now.getTime() - i * 86400000))] = 900;
  const run = async (lang, days) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 6000, plays: 4, firstDay: Object.keys(s.days).sort()[0], videos: { aaaaaaaaaaa: { secs: 6000, plays: 4, title: 'A' } }, days: s.days, hours: { 21: 6000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang });
    await p.setViewportSize({ width: 360, height: 900 });
    await boot();
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(350);
    return p.evaluate(() => { const e = document.getElementById('statsSince'); return { text: e.textContent.trim(), hidden: e.hidden }; });
  };
  const hiOne = await run('hi', one);
  assert.ok(!hiOne.hidden && hiOne.text, 'the since line shows, got ' + JSON.stringify(hiOne));
  assert.ok(hiOne.text.indexOf('\u0926\u0947\u0916\u0928\u0947 \u0935\u093e\u0932\u093e 1 \u0926\u093f\u0928') > 0, 'Hindi says one day with watching, got "' + hiOne.text + '"');
  const guOne = await run('gu', one);
  assert.ok(guOne.text.indexOf('\u0a9c\u0acb\u0ab5\u0abe\u0aa8\u0acb 1 \u0aa6\u0abf\u0ab5\u0ab8') > 0, 'Gujarati says one day with watching, got "' + guOne.text + '"');
  const enOne = await run('en', one);
  assert.match(enOne.text, / 1 day with watching$/, 'English says exactly "1 day with watching", got "' + enOne.text + '"');
  const hiMany = await run('hi', many);
  assert.ok(hiMany.text.indexOf('\u0926\u0947\u0916\u0928\u0947 \u0935\u093e\u0932\u0947 5 \u0926\u093f\u0928') > 0, 'Hindi says five days with watching, got "' + hiMany.text + '"');
  const guMany = await run('gu', many);
  assert.ok(guMany.text.indexOf('\u0a9c\u0acb\u0ab5\u0abe\u0aa8\u0abe 5 \u0aa6\u0abf\u0ab5\u0ab8') > 0, 'Gujarati says five days with watching, got "' + guMany.text + '"');
  const enMany = await run('en', many);
  assert.match(enMany.text, / 5 days with watching$/, 'English plural says days with watching, got "' + enMany.text + '"');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS one tracked day and five tracked days agree with their words: "'
    + enOne.text.trim() + '" and "' + enMany.text.trim() + '"');
});
