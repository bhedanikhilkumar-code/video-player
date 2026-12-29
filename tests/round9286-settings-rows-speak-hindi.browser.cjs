// Round 9286: the settings and loop rows from the second batch resolve at runtime in Hindi and Gujarati.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const KEYS = ['Speed per file', 'Volume per file', 'Equalizer per file', 'Player view', 'Audio track', 'Already at the end.', 'Already at the start.', 'Could not play', 'Loop start time', 'Loop end time', 'Save this loop as a clip', 'Set the loop start first.'];
  await boot();
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await boot();
  for (const [key, value] of await p.evaluate((k) => k.map((x) => [x, window.T(x)]), KEYS)) {
    assert.notEqual(value, key, 'in Hindi, ' + JSON.stringify(key) + ' is translated (it still reads English)');
    assert.match(value, /[\u0900-\u097F]/, 'in Hindi, ' + JSON.stringify(key) + ' is Devanagari (' + JSON.stringify(value) + ')');
  }
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'gu'; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await boot();
  for (const [key, value] of await p.evaluate((k) => k.map((x) => [x, window.T(x)]), KEYS)) {
    assert.notEqual(value, key, 'in Gujarati, ' + JSON.stringify(key) + ' is translated (it still reads English)');
    assert.match(value, /[\u0A80-\u0AFF]/, 'in Gujarati, ' + JSON.stringify(key) + ' is Gujarati script (' + JSON.stringify(value) + ')');
  }
  console.log('PASS the settings and loop rows resolve in Hindi and in Gujarati on a booted page');
});
