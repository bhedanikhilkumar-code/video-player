// Round 9641 (w2): the handout's line-count refusal read "This file has 1 lines".
//
// Round 9632 gave that refusal the number it was missing - "This file has {n} lines, so the last line cannot be past
// that" - and the number was filled at paint, which is why the guard passed and the sentence still read wrong: one
// line gave "This file has 1 lines". Hindi said "1 पंक्तियां हैं" and Gujarati "1 પંક્તિઓ છે", the same mistake in
// both. The count has two sentences now, the way the deck exchange and the profiles card already do.
//
// The deck exchange's Gujarati plural row is checked here too: it said "2 ખોટી, બેવડી ... પંક્તિ છોડી" - plural
// adjectives on a singular noun, and different words from the singular row beside it.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  const msg = () => p.evaluate(() => (document.getElementById('hoMsg263').textContent || '').replace(/\s+/g, ' ').trim());
  const past = async (f, l) => {
    await p.fill('#hoFirst263', String(f));
    await p.fill('#hoLast263', String(l));
    await p.evaluate(() => document.getElementById('hoPreview263').click());
    await p.waitForTimeout(350);
    return msg();
  };
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });

    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9641-one-line.vtt'));
    await p.waitForTimeout(900);
    const one = await p.evaluate(() => window.T('This file has 1 line, so the last line cannot be past that.'));
    const got = await past(1, 5);
    assert.equal(got, one, lang + ': a one-line file is asked about in the singular: ' + JSON.stringify(got));
    assert.ok(!/1 line[s]/.test(got), lang + ': and never says "1 lines": ' + JSON.stringify(got));

    await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9618-good-cues.vtt'));
    await p.waitForTimeout(900);
    const many = await p.evaluate(() => window.T('This file has {n} lines, so the last line cannot be past that.').replace('{n}', '2'));
    assert.equal(await past(1, 40), many, lang + ': a two-line file keeps the plural sentence');

    const skipped = await p.evaluate(() => window.T('Ready to add {a}; skipped {b} invalid, duplicate or over-limit rows.').replace('{a}', '2').replace('{b}', '2'));
    if (lang === 'gu') {
      assert.match(skipped, /પંક્તિઓ છોડી/, 'gu: two skipped rows pluralise the noun: ' + JSON.stringify(skipped));
      assert.match(skipped, /અમાન્ય, નકલી/, 'gu: and use the same words as the one-row sentence');
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS the handout counts one line as one line, and the Gujarati plural row pluralises its noun');
}).catch((e) => { console.error(e); process.exitCode = 1; });
