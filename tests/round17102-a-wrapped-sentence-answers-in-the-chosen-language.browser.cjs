// Round 17102 (w29): a sentence that another pass wrapped in lang="en" still answers in the chosen language.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const read = () => p.evaluate(() => { const e = document.querySelector('.listen-limit'); return e ? e.textContent.trim() : null; });
  const en = await read();
  assert.ok(en && /^Screen-off YouTube playback/.test(en), 'the sentence is on the page in English: ' + JSON.stringify(en && en.slice(0, 40)));
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForFunction(() => { const e = document.querySelector('.listen-limit'); return e && /[\u0900-\u097F\u0A80-\u0AFF]/.test(e.textContent); }, null, { timeout: 12000 }).catch(() => {});
    const got = await read();
    assert.ok(got && /[\u0900-\u097F\u0A80-\u0AFF]/.test(got), 'the sentence answers in ' + lg + ': ' + JSON.stringify(got && got.slice(0, 40)));
    assert.ok(got && !/^Screen-off YouTube playback/.test(got), 'and it is not the English sentence in ' + lg);
  }
  assert.deepEqual(errors, []);
  console.log('PASS the listen card sentence follows the chosen language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
