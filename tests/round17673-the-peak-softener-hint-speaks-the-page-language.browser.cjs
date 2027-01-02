// GUARD-BUDGET: 200 s - it boots twice (Hindi, then Gujarati) and reads two sound-card hints.
// Run: node tests/round17673-the-peak-softener-hint-speaks-the-page-language.browser.cjs
// Round 17673 (w9-notes): two hint rows carry the English name "Peak softener" inside their Hindi and Gujarati
// translations - "...बंद करते हैं. Peak softener से पहले; ..." - so a Hindi or Gujarati page shows the English name
// mid-sentence and a reader keeps the page voice for it (WCAG 3.1.2), while the app already has the translated name of
// that control ("तेज़ ध्वनि नरम करें" / "તીવ્ર અવાજ નરમ કરો") and the band card's row uses it. This guard reads the two
// hints in Hindi and in Gujarati and holds that the name is the page's own words.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
const CARDS = [['lowCut557', 'data-lc'], ['crossfeed554', 'data-cf']];

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });

  const open = async (lang) => {
    await boot();
    await p.evaluate((lg) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg, langPick360: true, lowFxHinted: true }));
    }, lang);
    await boot();
    await p.waitForTimeout(2000);
  };

  const read = (cards) => p.evaluate((cards) => cards.map(([id, attr]) => {
    const card = document.getElementById(id);
    if (!card) return { id, missing: true };
    const els = Array.from(card.querySelectorAll('[' + attr + ']')).filter((e) => /Peak softener/.test(e.getAttribute(attr) || ''));
    const el = els[0] || null;
    return { id, found: !!el, text: el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '' };
  }), cards);

  const NAME = { hi: 'तेज़ ध्वनि नरम करें', gu: 'તીવ્ર અવાજ નરમ કરો' };
  const problems = [];
  for (const lang of ['hi', 'gu']) {
    await open(lang);
    const rows = await read(CARDS);
    const script = lang === 'hi' ? /[\u0900-\u097F]/ : /[\u0A80-\u0AFF]/;
    for (const r of rows) {
      if (r.missing || !r.found) { problems.push({ lang, id: r.id, why: 'hint not on the page' }); continue; }
      if (!script.test(r.text)) { problems.push({ lang, id: r.id, why: 'not written in the page script', text: r.text.slice(0, 80) }); continue; }
      if (/Peak softener/.test(r.text)) problems.push({ lang, id: r.id, why: 'the English name is still inside the sentence', text: r.text.slice(0, 110) });
      if (r.text.indexOf(NAME[lang]) < 0) problems.push({ lang, id: r.id, why: 'the page does not name the control in its own words', text: r.text.slice(0, 110) });
    }
  }
  assert.equal(problems.length, 0, 'the peak-softener hint speaks the page language, in Hindi and in Gujarati: ' + JSON.stringify(problems.slice(0, 4)));

  console.log('PASS round17673: the peak-softener hint speaks the page language, in Hindi and in Gujarati');
});
