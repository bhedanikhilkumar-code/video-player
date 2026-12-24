/* Round 8167 (w2): the shortcut sheet's subtitle-file row names the five formats it accepts in English -
   .srt / .vtt / .ass / .ssa / .lrc - and the Hindi and Gujarati rows named only the action. A reader in
   either language learned less than an English reader from the same row, which is the defect round 218 fixed
   for the English chip: the row has to say what it takes.
   Driven in the app: the sheet's own row element is read after switching language through #langBtn, so this
   checks the words a reader actually gets, not the table. Each language is checked for its own script first,
   so an untranslated row cannot pass by keeping the English list.
   Not covered: whether the player really accepts all five (the file input's accept list and the parser do,
   and earlier rounds drove them), and the #scHelpOverlay copy of the row, which is built from the same
   tables. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const FORMATS = ['.srt', '.vtt', '.ass', '.ssa', '.lrc'];
  const rowIn = async (lg) => p.evaluate(async (want) => {
    for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
      document.getElementById('langBtn').click();
      await new Promise((r) => setTimeout(r, 500));
    }
    const row = document.querySelector('#scBox [id="sc41"]');
    return { lang: document.documentElement.lang, text: row ? row.textContent : '' };
  }, lg);

  for (const [lg, script, name] of [['en', /[A-Za-z]/, 'English'], ['hi', /[\u0900-\u097F]/, 'Hindi'], ['gu', /[\u0A80-\u0AFF]/, 'Gujarati']]) {
    const row = await rowIn(lg);
    assert.equal(row.lang, lg, 'the page is in ' + name + ': ' + row.lang);
    assert.match(row.text, script, name + ' row is in its own script: ' + JSON.stringify(row.text));
    for (const f of FORMATS) {
      assert.ok(row.text.includes(f), name + ' row names ' + f + ': ' + JSON.stringify(row.text));
    }
  }
  console.log('Round 8167: the subtitle-file sheet row lists all five formats in English, Hindi and Gujarati');
});
