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
  assert.ok(hiOne.text.indexOf('1 \u0926\u093f\u0928 \u091f\u094d\u0930\u0948\u0915 \u0915\u093f\u092f\u093e') > 0, 'Hindi agrees for one day, got "' + hiOne.text + '"');
  const guOne = await run('gu', one);
  assert.ok(guOne.text.indexOf('1 \u0aa6\u0abf\u0ab5\u0ab8 \u0a9f\u0acd\u0ab0\u0ac5\u0a95 \u0aa5\u0aaf\u0ac7\u0ab2\u0acb') > 0, 'Gujarati agrees for one day, got "' + guOne.text + '"');
  const enOne = await run('en', one);
  assert.ok(enOne.text.indexOf('1 day tracked') > 0, 'English is unchanged for one day, got "' + enOne.text + '"');
  const hiMany = await run('hi', many);
  assert.ok(hiMany.text.indexOf('5 \u0926\u093f\u0928 \u091f\u094d\u0930\u0948\u0915 \u0915\u093f\u090f') > 0, 'Hindi keeps the plural for five days, got "' + hiMany.text + '"');
  const guMany = await run('gu', many);
  assert.ok(guMany.text.indexOf('5 \u0aa6\u0abf\u0ab5\u0ab8 \u0a9f\u0acd\u0ab0\u0ac5\u0a95 \u0aa5\u0aaf\u0ac7\u0ab2\u0abe') > 0, 'Gujarati keeps the plural for five days, got "' + guMany.text + '"');
  const enMany = await run('en', many);
  assert.ok(enMany.text.indexOf('5 days tracked') > 0, 'English plural is unchanged, got "' + enMany.text + '"');
});
