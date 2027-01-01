// Round 9772 (w2): thirteen sentences the app shows in Hindi and Gujarati were never translated.
//
// Found by asking the running app rather than by reading the table: every T() literal in index.html was passed to
// window.T() with the language set to hi and then gu, and these thirteen came back unchanged in both. Units and brand
// names are not in the list on purpose - "YouTube", "BPM" and "RMS (dBFS)" are the same word in all three languages.
//
// The list is read from the running app, so a row that exists but is attached to the wrong key still fails here.
const assert = require('node:assert/strict');

const SENTENCES = [
  'Your file: {name}',
  'This chip appears when Watch later holds more than 30 videos - it folds the long list.',
  '{n} could not be marked: history keeps the newest {cap} videos.',
  'Peak hours',
  'each',
  'By month',
  '(so far)',
  'Bookmarks file saved: ',
  'Volume {n}%',
  'Previous video',
  'Chapter {t} is past the end of this file, so it plays from the end.',
  'No shortcut matches that. Try another key or word.',
];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['hi', 'gu']) {
    await p.evaluate((l) => {
      const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      s.lang = l; s.langPick360 = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    const stillEnglish = await p.evaluate((arr) => arr.filter((x) => window.T(x) === x), SENTENCES);
    assert.deepEqual(stillEnglish, [], lang + ': every one of these sentences is translated');
    // A row that keeps the placeholders is not enough: the sentence around them has to be the language's own.
    const latin = await p.evaluate((arr) => arr.filter((x) => /[A-Za-z]{3}/.test(window.T(x).replace(/\{[a-z]+\}/g, ''))), SENTENCES);
    assert.deepEqual(latin, [], lang + ': and none of them is left in English around its placeholders');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the thirteen sentences speak Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });
