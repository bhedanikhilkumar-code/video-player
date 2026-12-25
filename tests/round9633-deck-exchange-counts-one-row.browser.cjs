// Round 9633 (w2): the deck exchange said "skipped 0 ... rows" and "skipped 1 ... rows".
//
// Its status line always carried the skip clause, so a file where nothing was skipped still reported "skipped 0 invalid,
// duplicate or over-limit rows" - a clause about nothing - and a file with one skipped row said "rows". Round 9604 fixed
// the same two shapes in the month recap. The total stays a single count on purpose: naming the three reasons separately
// needs a sentence that reads in three languages, and nothing measured is blocked by the reason rather than the total.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  const status = () => p.evaluate(() => (document.getElementById('dxStatus261').textContent || '').replace(/\s+/g, ' ').trim());
  const pick = async (f) => {
    await p.locator('#dxFile261').setInputFiles(path.join(__dirname, f));
    await p.waitForTimeout(1100);
    return status();
  };
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
    const one = await p.evaluate(() => window.T('Ready to add {a}; skipped 1 invalid, duplicate or over-limit row.').replace('{a}', '2'));
    const none = await p.evaluate(() => window.T('Ready to add {a}.').replace('{a}', '2'));

    assert.equal(await pick('round9633-one-skipped.tsv'), one, lang + ': one skipped row is singular');
    assert.equal(await pick('round9633-none-skipped.tsv'), none, lang + ': and nothing skipped says nothing about skipping');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the deck exchange counts one row and stays quiet about zero');
}).catch((e) => { console.error(e); process.exitCode = 1; });
