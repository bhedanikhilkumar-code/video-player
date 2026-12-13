/* Round 6128 (w2): the selector table holds a second copy of the text - the words it puts back when
   the language changes - and nothing compared that copy with the element it paints. It drifted in
   both directions: the Left / Right shortcut row grew from 5 seconds to 10 in the list while the
   table still said 5, and on the Hindi and Gujarati side five rows had fallen behind the markup -
   the fade labels lost their "1 min", "Copy error" still carried the English word "error" in both
   languages, "Saved playlists" was missing its गई / કરેલી, and the download status line had drifted
   into different postpositions. The table is what a reader sees after switching language, so every
   one of those is visible.
   One entry is exempt: the queue mode message is built from the queue's own state, so a fixed
   sentence cannot match it. That entry is asserted below so it cannot grow.

   Two notes for whoever extends this:
   - The comparison is asymmetric on purpose. The table stores markup ("<b>Left / Right</b>") and an
     element's textContent never does, so tags come off the table side only. Stripping tags from both
     sides looks harmless and is not: once "&lt; / &gt;" is decoded it reads as a tag, the sc14 row
     loses its "< / >" and the row fails as a false positive. Decode after stripping, table side only.
   - window.__vpSetLangOnce('en') is a no-op - it returns early when the code is not one of the
     non-English languages - so English is checked first, before any switch, and there is no way back
     to it in the same page. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, origin }) => {
  await boot();
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const triples = [...src.matchAll(/\[\s*"(#[A-Za-z0-9_\-\.]+)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g)]
    .map((m) => [m[1], JSON.parse('"' + m[2] + '"'), JSON.parse('"' + m[3] + '"')]);
  const guMap = new Map([...src.matchAll(/"(#[A-Za-z0-9_\-\.]+)"\s*:\s*"((?:[^"\\]|\\.)*)"/g)].map((m) => [m[1], JSON.parse('"' + m[2] + '"')]));
  assert.ok(triples.length > 500, 'the selector table should be there: ' + triples.length);

  const compare = (rows) => p.evaluate((rows) => {
    const dec = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
    const want = (s) => dec(String(s || '').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
    const got = (el) => (el.textContent || el.getAttribute('placeholder') || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
    const out = [];
    for (const [sel, text] of rows) {
      const el = document.querySelector(sel);
      if (!el) { out.push([sel, want(text), '(no element)']); continue; }
      const now = got(el);
      if (now !== want(text)) out.push([sel, want(text), now]);
    }
    return out;
  }, rows);

  const DYNAMIC = ['#queueModeMsg'];
  const check = (label, diffs) => {
    const real = diffs.filter((d) => !DYNAMIC.includes(d[0]));
    const dyn = diffs.filter((d) => DYNAMIC.includes(d[0])).map((d) => d[0]);
    assert.deepEqual(dyn, DYNAMIC, label + ': the dynamic entry changed: ' + JSON.stringify(dyn));
    if (real.length) {
      console.error('FAIL: ' + real.length + ' selector rows hold ' + label + ' the element no longer shows:');
      real.forEach((d) => console.error(' - ' + d[0] + ' table: ' + JSON.stringify(d[1]) + ' element: ' + JSON.stringify(d[2])));
      throw new Error('selector table ' + label + ' drifted from the elements');
    }
  };

  // English first: there is no way back to it once a language is set
  const enRows = triples.map(([s, en]) => [s, en]);
  check('English', await compare(enRows));

  for (const [lang, pick] of [['hi', (t) => [t[0], t[2]]], ['gu', (t) => [t[0], guMap.get(t[0])]]]) {
    await p.evaluate((l) => window.__vpSetLangOnce(l), lang);
    await p.waitForTimeout(700);
    const rows = triples.map(pick);
    assert.equal(rows.filter((r) => r[1] === undefined || r[1] === null).length, 0, 'every selector has a ' + lang + ' row');
    check(lang, await compare(rows));
  }
  console.log('Round 6128 selector table: ' + triples.length + ' rows match their element in English, Hindi and Gujarati, ' + DYNAMIC.length + ' dynamic entry exempt');
});
