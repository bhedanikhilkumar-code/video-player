// Round 9642 (w2): importing one card said "Imported 1 cards".
//
// The deck exchange's toast was written with the plural only - T('Imported {n} cards') - and the count filled in
// afterwards, so a one-card file read "Imported 1 cards". Hindi said "{n} कार्ड लाए" and Gujarati "{n} કાર્ડ લાવ્યા",
// the same mistake in both. Found by rendering every {n} sentence in this lane with a 1 in it and reading the result;
// this was the only one whose caller had no singular branch.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  const toast = () => p.evaluate(() => { const el = document.getElementById('vpToast'); return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : ''; });

  // English, driven through the card with a real one-card file.
  await p.locator('#dxFile261').setInputFiles(path.join(__dirname, 'round9642-one-card.tsv'));
  await p.waitForTimeout(1100);
  await p.evaluate(() => document.getElementById('dxAdd261').click());
  await p.waitForFunction(() => { const el = document.getElementById('vpToast'); return !!el && /Imported/.test(el.textContent || ''); }, null, { timeout: 8000 });
  await p.waitForTimeout(200);
  const said = await toast();
  assert.ok(said.indexOf('Imported 1 card') === 0, 'one card is imported as one card: ' + JSON.stringify(said));
  assert.ok(!/1 cards/.test(said), 'and never says "1 cards": ' + JSON.stringify(said));

  // Hindi and Gujarati, read from the page's own translation of the same two sentences.
  for (const [lang, script] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    const pair = await p.evaluate(() => ({ one: window.T('Imported 1 card'), many: window.T('Imported {n} cards').replace('{n}', '1') }));
    assert.match(pair.one, script, lang + ': the one-card sentence reads in the page language: ' + JSON.stringify(pair.one));
    assert.notEqual(pair.one, pair.many, lang + ': and it is not the plural sentence with a 1 in it');
  }

  assert.deepEqual(errors, []);
  console.log('PASS importing one card says one card');
}).catch((e) => { console.error(e); process.exitCode = 1; });
