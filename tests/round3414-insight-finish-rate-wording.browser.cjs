const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = {}; days[dk(new Date())] = 3600;
  await p.evaluate((s) => {
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [
      { id: 'aaaaaaaaaaa', t: 100, d: 600, done: true },
      { id: 'bbbbbbbbbbb', t: 120, d: 600, done: false },
      { id: 'ccccccccccc', t: 200, d: 600, done: false },
      { id: 'ddddddddddd', t: 300, d: 600, done: false }
    ] }));
  }, { total: 3600, plays: 3, videos: { dQw4w9WgXcQ: { secs: 3600, plays: 3, title: 'Test video' } }, days, hours: { 21: 3600 } });
  await boot();
  const text = await p.evaluate(() => { const el = document.getElementById('statsInsight'); return el ? el.textContent : null; });
  assert.ok(text && /Finish rate/.test(text), 'the insights line names the finish rate, got ' + JSON.stringify(text));
  assert.match(text, /Finish rate: 25% · 4 started/, 'it reads "25% · 4 started" - one finished out of four started - got "' + text + '"');
  assert.ok(!/1\/4 started/.test(text), 'it does not read "1/4 started", which says one was started, got "' + text + '"');
  console.log('PASS the finish rate reads "25% - 4 started", not "1/4 started"');
});
