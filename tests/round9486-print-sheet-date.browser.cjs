// Round 9486 (w2): the printed sheet's date names its month.
//
// The print sheet printed a bare numeric date in US order - "12/13/2026" in English - and it was the only surface in
// the app that did: every other date line names the month ("13 Dec", "13 दिस॰"). A day under 13 in that shape reads
// as either the month or the day, and this is the one copy a person keeps or hands to someone else.
//
// The check builds the sheet through the app's own hook and reads the date line in all three languages.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const dateLine = () => p.evaluate(() => {
    if (typeof window.__vpPrintBuild !== 'function') return null;
    window.__vpPrintBuild();
    const sheet = document.getElementById('printSheet');
    const first = sheet ? sheet.querySelector('p') : null;
    return first ? first.textContent.trim() : null;
  });

  const en = await dateLine();
  assert.ok(en, 'the sheet builds and has a date line');
  assert.ok(/[A-Za-z]/.test(en), 'en: the date names its month (' + en + ')');
  assert.ok(!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(en), 'en: the date is not a bare numeric date (' + en + ')');
  assert.ok(/\d{4}/.test(en), 'en: the year is there (' + en + ')');

  for (const lang of ['hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    const got = await dateLine();
    assert.ok(got && !/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(got), lang + ': the date is not a bare numeric date (' + got + ')');
    assert.ok(got && /\d{4}/.test(got), lang + ': the year is there (' + got + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the printed sheet names its month in English, Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });
