// Round 9288: the last four rows resolve at runtime, and the guard's exception list is empty.
//
// After this round every string the app passes to its translator has a row, so the list in
// tests/round9278-missing-i18n-rows.json is empty and the guard becomes a plain rule: a new T() string with no row
// fails. This test proves the last four resolve on a booted page in both languages.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const KEYS = ['Drill ended - the ladder is off and the speed went back to {n}x.', 'The length is not known yet - play a moment, then set B.', 'The length is not known yet - play a moment, then try again.', '{name} could not be played'];
  const allow = JSON.parse(fs.readFileSync(path.join(__dirname, 'round9278-missing-i18n-rows.json'), 'utf8')).keys;
  assert.deepEqual(allow, [], 'the exception list is empty - every translated string has a row (' + allow.length + ' left)');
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
  console.log('PASS the last four rows resolve in Hindi and in Gujarati, and the exception list is empty');
});
