// Round 9287: the shortcut-help and copy rows from the third batch resolve at runtime in Hindi and Gujarati.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const KEYS = ['1 result', '{n} results', 'Copy the list', 'Copy the shortcut list', 'Copy the keyboard shortcut list as text', 'There is no shortcut list to copy.', 'Could not copy the list. Select it and copy it yourself.', 'No shortcut matches that.', 'There is no error to copy.', 'This row cannot be pinned.', 'Pin not added - 8 is the most. Unpin one to make room.', 'Takes you to the control.'];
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
  console.log('PASS the shortcut-help and copy rows resolve in Hindi and in Gujarati on a booted page');
});
