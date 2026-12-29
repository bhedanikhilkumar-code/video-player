// Round 6111 fix (w2): the Caption size chip's accessible name was the bare words "Caption size",
// so a screen reader said the same thing for normal, big and biggest, and its aria-pressed could
// not tell big from biggest - both read as pressed. The name now carries the size it is on.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  const name = () => p.evaluate(() => { const b = document.getElementById('ccSizeBtn307'); return b.getAttribute('aria-label') || b.textContent.replace(/\s+/g, ' ').trim(); });
  const seen = [];
  for (let i = 0; i < 3; i++) {
    seen.push(await name());
    await p.evaluate(() => document.getElementById('ccSizeBtn307').click());
    await p.waitForTimeout(120);
  }
  assert.match(seen[0], /normal/i, 'the first size is named: ' + seen[0]);
  assert.match(seen[1], /big\b/i, 'the second size is named: ' + seen[1]);
  assert.match(seen[2], /biggest/i, 'the third size is named: ' + seen[2]);
  assert.equal(new Set(seen).size, 3, 'all three sizes read differently');
  // and the name follows the language
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(400);
  const hi = await name();
  assert.match(hi, /सामान्य/, 'the Hindi name names the size too: ' + hi);
  console.log('PASS the caption size chip says which size it is on');
});
