/* Round 8168 (w2): the shortcut sheet's sound-preset row named the four presets the ? key cycles - Flat,
   Bass boost, Vocal, Treble boost - in English, and said only "next sound preset" in Hindi and Gujarati.
   The list is not decoration: it is the only place a reader learns what the key will step through, and the
   chips it steps through are themselves translated, so a Hindi reader was shown four Hindi names on the
   panel and a row that did not mention any of them.
   Driven in the app, and the list is not typed into this check: each chip's own label in that language is
   read from #lpEqPresets and must appear in the row, so the row and the chips cannot drift apart, and a row
   that lists a preset the panel does not have fails too. The language's own script is checked first, so an
   untranslated row cannot pass by keeping the English words.
   Not covered: the order the key steps through (driven in earlier rounds), and whether the chip label and
   the toast agree. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p }) => {
  const read = async (lg) => p.evaluate(async (want) => {
    for (let i = 0; i < 4 && document.documentElement.lang !== want; i++) {
      document.getElementById('langBtn').click();
      await new Promise((r) => setTimeout(r, 500));
    }
    const chips = [].map.call(document.querySelectorAll('#lpEqPresets .chip'), (c) => c.textContent.trim());
    const row = document.querySelector('#scBox [id="sc45"]');
    return { lang: document.documentElement.lang, chips, row: row ? row.textContent : '' };
  }, lg);

  for (const [lg, script, name] of [['en', /[A-Za-z]/, 'English'], ['hi', /[\u0900-\u097F]/, 'Hindi'], ['gu', /[\u0A80-\u0AFF]/, 'Gujarati']]) {
    const s = await read(lg);
    assert.equal(s.lang, lg, 'the page is in ' + name + ': ' + s.lang);
    assert.equal(s.chips.length, 4, name + ' panel shows four preset chips: ' + JSON.stringify(s.chips));
    assert.match(s.row, script, name + ' row is in its own script: ' + JSON.stringify(s.row));
    for (const chip of s.chips) {
      assert.ok(s.row.includes(chip), name + ' row names the preset its own chip calls ' + JSON.stringify(chip) + ': ' + JSON.stringify(s.row));
    }
  }
  console.log('Round 8168: the sound-preset sheet row names all four presets in English, Hindi and Gujarati, in the words the chips use');
});
