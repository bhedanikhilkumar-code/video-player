/* Round 8169 (w2): the shortcut sheet's subtitle-size row named the three sizes the Insert key steps
   through - Small, Medium, Large - in English, and said only "next subtitle size" in Hindi and Gujarati. The
   sizes are the app's own names: the picker renders them through T(), so a Hindi reader saw three Hindi size
   chips under the video and a sheet row that named none of them.
   Driven in the app, with the list read off the picker: each #lpSubSizes chip's own label in that language is
   read and must appear in the row, so the sheet cannot carry a second rendering of the same names, and a row
   naming a size the picker does not offer fails too. The language's own script is checked first, so an
   untranslated row cannot pass by keeping the English words.
   Not covered: that the Insert key steps in that order (driven in earlier rounds), and the toast the key shows,
   which prints the chip's own label. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const read = async (lg) => p.evaluate(async (want) => {
    for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
      document.getElementById('langBtn').click();
      await new Promise((r) => setTimeout(r, 500));
    }
    const chips = [].map.call(document.querySelectorAll('#lpSubSizes .chip'), (c) => c.textContent.trim());
    const row = document.querySelector('#scBox [id="sc46"]');
    return { lang: document.documentElement.lang, chips, row: row ? row.textContent : '' };
  }, lg);

  for (const [lg, script, name] of [['en', /[A-Za-z]/, 'English'], ['hi', /[\u0900-\u097F]/, 'Hindi'], ['gu', /[\u0A80-\u0AFF]/, 'Gujarati']]) {
    const s = await read(lg);
    assert.equal(s.lang, lg, 'the page is in ' + name + ': ' + s.lang);
    assert.equal(s.chips.length, 3, name + ' picker offers three sizes: ' + JSON.stringify(s.chips));
    assert.match(s.row, script, name + ' row is in its own script: ' + JSON.stringify(s.row));
    for (const chip of s.chips) {
      assert.ok(s.row.includes(chip), name + ' row names the size its own picker calls ' + JSON.stringify(chip) + ': ' + JSON.stringify(s.row));
    }
  }
  console.log('Round 8169: the subtitle-size sheet row names all three sizes in English, Hindi and Gujarati, in the words the picker uses');
});
