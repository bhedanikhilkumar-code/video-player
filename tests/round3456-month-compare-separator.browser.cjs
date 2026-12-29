const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const now = new Date();
  const run = async (lang) => {
    const days = {};
    // this month: the first 5 days, last month: the same 5 days
    for (let i = 1; i <= 5; i++) {
      days[dk(new Date(now.getFullYear(), now.getMonth(), i))] = 1200;
      days[dk(new Date(now.getFullYear(), now.getMonth() - 1, i))] = 1200;
    }
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 6000, plays: 5, videos: { dQw4w9WgXcQ: { secs: 6000, plays: 5, title: 'T' } }, days: s.days, hours: { 21: 6000 } }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { days, lang });
    await boot();
    return p.evaluate(() => { const e = document.getElementById('statsMonthCmp'); return { text: e.textContent, hidden: e.hidden }; });
  };
  const en = await run('en');
  assert.ok(!en.hidden && en.text, 'the comparison line shows, got ' + JSON.stringify(en));
  const parts = en.text.split(' \u00b7 ');
  assert.equal(parts.length, 3, 'the line has three parts (change, day range, time), got "' + en.text + '"');
  assert.ok(/ 1-\d+$/.test(parts[1]), 'the middle part is the day range alone, got "' + parts[1] + '"');
  assert.equal(parts[2], '1 hr 40 min');
  const hi = await run('hi');
  assert.equal(hi.text.split(' \u00b7 ').length, 3, 'Hindi has the same separator, got "' + hi.text + '"');
  assert.ok(/ 1-\d+$/.test(hi.text.split(' \u00b7 ')[1]), 'Hindi day range stands alone, got "' + hi.text + '"');
  const gu = await run('gu');
  assert.equal(gu.text.split(' \u00b7 ').length, 3, 'Gujarati has the same separator, got "' + gu.text + '"');
  assert.ok(/ 1-\d+$/.test(gu.text.split(' \u00b7 ')[1]), 'Gujarati day range stands alone, got "' + gu.text + '"');
  assert.ok(/^[^·]+$/.test(gu.text.split(' \u00b7 ')[2]), 'Gujarati time stands alone, got "' + gu.text + '"');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the Gujarati month comparison keeps its three parts apart: "' + gu.text.trim() + '"');
});
