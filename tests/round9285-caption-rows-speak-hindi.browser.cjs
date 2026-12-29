// Round 9285: the caption rows the batch added are reachable at runtime, not just present in the source.
//
// The guard in round 9278 proves a row exists. This proves the translator finds it on a page that booted in Hindi and
// in Gujarati - the row could be in a table the runtime never loads, and the guard would still be green.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await boot();
  const hi = await p.evaluate(() => ['Subtitles off', 'Embedded subtitles', 'Lyrics in this file', 'From this file', 'Format', 'Save the subtitles as a .vtt file with the timing shift applied.'].map((k) => [k, window.T(k)]));
  for (const [key, value] of hi) {
    assert.notEqual(value, key, 'in Hindi, ' + JSON.stringify(key) + ' is translated (it still reads English)');
    assert.match(value, /[\u0900-\u097F]/, 'in Hindi, ' + JSON.stringify(key) + ' is Devanagari (' + JSON.stringify(value) + ')');
  }
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'gu'; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await boot();
  const gu = await p.evaluate(() => ['Subtitles off', 'Embedded subtitles', 'Lyrics in this file', 'From this file', 'Format'].map((k) => [k, window.T(k)]));
  for (const [key, value] of gu) {
    assert.notEqual(value, key, 'in Gujarati, ' + JSON.stringify(key) + ' is translated (it still reads English)');
    assert.match(value, /[\u0A80-\u0AFF]/, 'in Gujarati, ' + JSON.stringify(key) + ' is Gujarati script (' + JSON.stringify(value) + ')');
  }
  console.log('PASS the caption batch resolves in Hindi and in Gujarati on a booted page');
});
