/* Round 9704 (w2): one Hindi row answered with a Gurmukhi virama, and every static check was blind to it.

   The mix-volume slider's label is written in the table as a computed value:

       "Mix volume": ["\u092e\u093f\u0915\u094d\u0938 \u0906\u0935\u093e\u091c\u093c \u0a38\u0a4d\u0924\u0930".replace("\u0a38","\u0938"), "\u0aae...\u0ab8\u0acd\u0aa4\u0ab0"]

   The Hindi text was typed with Gurmukhi letters in the middle of a Devanagari word, and a .replace() patches the letter
   ਸ back to स at runtime. It does not patch the virama: the row answers "मिक्स आवाज़ स੍तर" with U+0A4D, a Gurmukhi mark
   inside a Devanagari cluster, so the word renders broken. Measured by asking the app's own T() for all 12,589 keys in a
   page booted in Hindi: exactly one answer carried a character from another Indic block, and it was this one.

   Why nothing saw it: the value is an expression, not a literal, so every checker that reads the table's text skips the
   row - round 373 sees the key and is satisfied, round 9022 reads rows through literals, and the build's language-pack
   splitter cannot serialise the value so it leaves the row inline while its neighbours move into the pack. The three
   computed rows in the table are the only three rows that never moved.

   So this asks the app instead of reading the table: it boots in Hindi and in Gujarati, asks T() for every key the page
   contains, and requires every answer to be written in the language it was asked for - Devanagari for Hindi, Gujarati for
   Gujarati - with no character from the other Indic blocks. A key that T() answers with itself is a key with no row and
   is not this test's business; round 373 owns that. */
const harness = require('./round538-harness.cjs');
const page = require('./page-source.cjs')();

// Every key the page contains, found by the shape a row has. A key that is not a row comes back from T() unchanged and
// is skipped, so a false key costs nothing.
const keys = [...new Set([...page.matchAll(/"((?:\\.|[^"\\]){2,300})"\s*:\s*\[/g)].map((m) => { try { return JSON.parse('"' + m[1] + '"'); } catch (e) { return null; } }).filter(Boolean))];
const BLOCKS = {
  hi: [[0x0980, 0x09ff], [0x0a00, 0x0a7f], [0x0a80, 0x0aff]], // Bengali, Gurmukhi, Gujarati
  gu: [[0x0900, 0x097f], [0x0980, 0x09ff], [0x0a00, 0x0a7f]], // Devanagari, Bengali, Gurmukhi
};

harness(async ({ p, boot }) => {
  const bad = [];
  for (const lang of ['hi', 'gu']) {
    await p.evaluate((l) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true })); }, lang);
    await boot();
    const hits = await p.evaluate(([ks, blocks]) => {
      const out = [];
      for (const k of ks) {
        let v; try { v = window.T ? window.T(k) : k; } catch (e) { continue; }
        if (typeof v !== 'string' || v === k) continue;
        const f = [...v].filter((ch) => { const c = ch.codePointAt(0); return blocks.some((b) => c >= b[0] && c <= b[1]); });
        if (f.length) out.push({ k: k, v: v, f: f.map((c) => c + ' U+' + c.codePointAt(0).toString(16)) });
      }
      return out;
    }, [keys, BLOCKS[lang]]);
    for (const h of hits) bad.push({ lang, ...h });
  }
  if (bad.length) {
    for (const b of bad) console.error('round 9704: in ' + b.lang + ' the row ' + JSON.stringify(b.k.slice(0, 60)) + ' answers ' + JSON.stringify(b.v.slice(0, 60)) + ' - ' + b.f.join(' ') + ' is another Indic block\'s character inside this language\'s text');
    process.exit(1);
  }
  console.log('round 9704: ' + keys.length + ' keys asked in Hindi and in Gujarati, every answer is written in the language it was asked for');
});
