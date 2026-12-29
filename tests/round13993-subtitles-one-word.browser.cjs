/* Round 13993 (w11): subtitles are one word in Hindi and in Gujarati, and the app says it two ways.
   Five rows and one long sentence use उपशीर्षक in Hindi and one uses ઉપશીર્ષક in Gujarati, while the rest of the app says
   सबटाइटल (220 occurrences) and સબટાઇટલ (223). One concept, two words, on rows a person reads side by side in the subtitle
   panel: "Subtitles 0.5 seconds earlier" says उपशीर्षक and the row next to it says सबटाइटल.
   This guard asks the card's own T() for the keys that carry the concept, in hi and in gu, and requires the app's word and
   only the app's word. The fixture is a key with no row, which comes back as itself, so the check can fail. */
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');

process.chdir(path.join(__dirname, '..'));

const KEYS = [
  'Subtitles 0.5 seconds earlier',
  'Reset subtitle timing',
  'Subtitles 0.5 seconds later',
  'Subtitles 5 seconds earlier',
  'Subtitles 5 seconds later',
  'Pause and capture both current frames in one labelled PNG. The image uses original video pixels, not picture filters or subtitles. Only local files; nothing is uploaded.',
];
const WORD = { hi: ['सबटाइटल', 'उपशीर्षक'], gu: ['સબટાઇટલ', 'ઉપશીર્ષક'] };
const NOT_A_KEY = 'Some brand new sentence that has no row';

function check({ keys, word, lang }) {
  const bad = [];
  for (const k of keys) {
    const v = String(T(k) == null ? '' : T(k)).trim();
    if (v === k) bad.push(k.slice(0, 40) + ' (no row)');
    else if (v.indexOf(word[1]) >= 0) bad.push(k.slice(0, 40) + ' -> ' + v.slice(0, 60));
    else if (v.indexOf(word[0]) < 0) bad.push(k.slice(0, 40) + ' (neither word) -> ' + v.slice(0, 60));
  }
  return bad;
}

(async () => {
  await harness(async ({ p, boot }) => {
    for (const lang of ['hi', 'gu']) {
      await boot();
      await p.waitForTimeout(800);
      await p.evaluate((l) => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l })); }, lang);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1800);

      const fx = await p.evaluate((n) => String(T(n)).trim() === n, NOT_A_KEY);
      assert.equal(fx, true, 'the fixture: a sentence with no row reads as itself in ' + lang);

      const bad = await p.evaluate(check, { keys: KEYS, word: WORD[lang], lang: lang });
      assert.deepEqual(bad, [], 'under ' + lang + ' a subtitle row says the concept in a second word - use ' + WORD[lang][0] + ', never ' + WORD[lang][1]);
      console.log('round13993: ' + lang + ' - all ' + KEYS.length + ' subtitle rows say ' + WORD[lang][0] + ' and none says ' + WORD[lang][1]);
    }
  });
  console.log('round13993: subtitles are one word in Hindi and in Gujarati');
})().catch((e) => { console.error('round13993 FAIL: ' + (e && e.message)); process.exit(1); });
