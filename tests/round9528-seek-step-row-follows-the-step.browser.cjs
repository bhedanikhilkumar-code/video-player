// Round 9528 (w2): the Left / Right row names the seek step, so it has to say the step that is set.
//
// The row is painted from the current step ("10 seconds back / forward"), but three static copies of a different
// sentence were still on disk - the markup, the selector table's row and the Gujarati map - all saying "back / forward
// by your seek step (5, 10, 15 or 30 seconds)". Round 6128's test compares the table with the element and had gone red
// on main because of it. Measured before the change: the element said 10 at the default step, 30 at 30 and 5 at 5,
// in all three languages, so the element was right and the three copies were the drift.
//
// This pins the behaviour that made them drift: the row follows the step, in English, Hindi and Gujarati, and no
// static copy of the sentence is left for the next person to compare against.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const setPrefs = (patch) => p.evaluate((q) => {
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    Object.assign(s, q);
    localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
  }, patch);
  const reload = async () => {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(700);
  };
  const row = () => p.evaluate(() => { const e = document.getElementById('sc2'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null; });

  const STEPS = [5, 10, 30];
  const LANGS = [['en', 'seconds back / forward'], ['hi', 'सेकंड'], ['gu', 'સેકંડ']];
  for (const [lang, word] of LANGS) {
    for (const step of STEPS) {
      await setPrefs({ lang: lang, langPick360: true, seekStep: step });
      await reload();
      const text = await row();
      assert.ok(text, lang + '/' + step + ': the row is on the page');
      assert.ok(text.indexOf(String(step)) >= 0, lang + '/' + step + ': the row names the step that is set ("' + text + '")');
      assert.ok(text.indexOf(word) >= 0, lang + '/' + step + ': and says it in the page\'s language ("' + text + '")');
      assert.ok(text.indexOf('by your seek step') < 0, lang + '/' + step + ': and no longer carries the old fixed sentence');
    }
  }

  // The static copies that drifted are gone: nothing on disk repeats that sentence for this row.
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(src.indexOf('back / forward by your seek step') < 0, 'the old sentence is not left in the markup or the tables');
  assert.deepEqual(errors, []);
  console.log('PASS the Left / Right row follows the seek step in English, Hindi and Gujarati, and no stale copy is left');
}).catch((e) => { console.error(e); process.exitCode = 1; });
