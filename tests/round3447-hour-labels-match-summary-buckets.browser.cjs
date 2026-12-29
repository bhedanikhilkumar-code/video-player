const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 3600;
  const hours = { 6: 600, 13: 600, 18: 600, 20: 600, 21: 600, 23: 600 };
  const read = async (lang) => {
    await p.evaluate((s) => {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3600, plays: 2, videos: { a: { secs: 3600, plays: 2, title: 'Test video' } }, days: s.days, hours: s.hours }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: s.lang, langPick360: true, lowFxHinted: true }));
    }, { lang, days, hours });
    await boot();
    return p.evaluate(() => [...document.querySelectorAll('#statsHours .stats-hour i')].map((i) => i.title));
  };
  const hi = await read('hi');
  // 5-10 pm is the evening bucket in the summary line, so 8 pm and 9 pm are evening, 11 pm is night.
  assert.match(hi[20], /^शाम/, 'Hindi 8 pm is evening like the summary, got "' + hi[20] + '"');
  assert.match(hi[21], /^शाम/, 'Hindi 9 pm is evening, got "' + hi[21] + '"');
  assert.match(hi[23], /^रात/, 'Hindi 11 pm is night, got "' + hi[23] + '"');
  assert.match(hi[13], /^दोपहर/, 'Hindi 1 pm is afternoon, got "' + hi[13] + '"');
  assert.match(hi[6], /^सुबह/, 'Hindi 6 am is morning, got "' + hi[6] + '"');
  const gu = await read('gu');
  assert.ok(gu[20].includes('સાંજે') && !gu[20].includes('રાત'), 'Gujarati 8 pm is evening, got "' + gu[20] + '"');
  assert.ok(gu[23].includes('રાતે'), 'Gujarati 11 pm is night, got "' + gu[23] + '"');
  // A pass that prints nothing cannot be told from a stub, so it says what it measured.
  console.log('PASS the hour labels follow the summary buckets in Gujarati: 8 pm reads "' + gu[20].trim()
    + '", 11 pm reads "' + gu[23].trim() + '"');
});
