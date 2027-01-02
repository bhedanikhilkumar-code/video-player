// Round 6119 (w2): the colour-vision card's first strength chip said "Light", the same English word as the
// Light theme. The translation table is keyed by the English text and the theme's row is older, so a Hindi
// card showed the strength as "लाइट" (the theme's word, meaning bright) instead of "हल्का" (mild). One
// English word cannot carry two meanings in one table, so the strength chip says Mild and keeps हल्का.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  const read = () => p.evaluate(() => {
    const chips = [...document.querySelectorAll('#cvdStr503 .chip')].filter((b) => b.dataset.s).map((b) => b.textContent.trim());
    const theme = [...document.querySelectorAll('#tlMode538 option')].map((o) => o.textContent.trim());
    return { chips, theme, strengthKeys: [...document.querySelectorAll('#cvdStr503 .chip')].filter((b) => b.dataset.s).map((b) => b.dataset.t) };
  });
  const en = await read();
  assert.deepEqual(en.strengthKeys.slice(0, 3), ['Mild', 'Medium', 'Strong'], 'the strength chips have their own words: ' + JSON.stringify(en.strengthKeys));
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(600);
  const hi = await read();
  assert.equal(hi.chips[0], 'हल्का', 'the Hindi strength chip says mild, not the theme word: ' + hi.chips.join(' / '));
  assert.ok(hi.theme.indexOf('लाइट') >= 0, 'the Light theme keeps its own word: ' + hi.theme.join(' / '));
  await p.evaluate(() => window.__vpSetLangOnce('gu'));
  await p.waitForFunction(() => document.documentElement.lang === 'gu', null, { timeout: 15000 });
  await p.waitForTimeout(600);
  const gu = await read();
  assert.equal(gu.chips[0], 'હળવું', 'the Gujarati strength chip says mild: ' + gu.chips.join(' / '));
  assert.ok(gu.theme.indexOf('લાઇટ') >= 0, 'the Gujarati Light theme keeps its own word: ' + gu.theme.join(' / '));
  console.log('PASS the colour-vision strength chip says mild and the Light theme keeps its word');
});
