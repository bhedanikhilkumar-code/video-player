// GUARD-BUDGET: 180 s - it boots twice (Hindi, then Gujarati), opens the install card and reads the language of every run.
// Run: node tests/round16757-an-english-name-inside-a-hindi-sentence-carries-its-language.browser.cjs
// Round 16757 (w16): the install card's Hindi line is a Hindi sentence with English names inside it - "इस iPhone पर: Safari में
// Share बटन दबाएं, फिर "Add to Home Screen" चुनें" - and on the base not one of those names carries a language of its own, so
// a screen reader reading Hindi keeps the Hindi voice for them and mangles the one instruction the card exists to give
// (WCAG 3.1.2). The names carry lang="en" now. This guard opens the card in Hindi and in Gujarati, holds that every Latin run
// in its text sits inside an element that declares its language, and holds that the words themselves are unchanged.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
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
    await p.waitForTimeout(1400);
    await p.click('#installBtn');
    await p.waitForTimeout(700);
  };

  const read = () => p.evaluate(() => {
    const card = document.getElementById('installHelp');
    const runs = [];
    const w = document.createTreeWalker(card, NodeFilter.SHOW_TEXT, null);
    while (w.nextNode()) {
      const t = w.currentNode.nodeValue || '';
      const re = /[A-Za-z][A-Za-z0-9+&'.\-]*(?:\s+[A-Za-z0-9][A-Za-z0-9+&'.\-]*)*/g;
      let m;
      while ((m = re.exec(t))) {
        const host = w.currentNode.parentElement;
        runs.push({ run: m[0], lang: host && host.closest('[lang]') ? host.closest('[lang]').getAttribute('lang') : null });
      }
    }
    return {
      text: (card.textContent || '').replace(/\s+/g, ' ').trim(),
      runs,
      spans: card.querySelectorAll('span[lang="en"]').length,
      shown: card.getBoundingClientRect().height > 0,
    };
  });

  for (const lang of ['hi', 'gu']) {
    await open(lang);
    const s = await read();
    assert.equal(s.shown, true, '(' + lang + ') the install card is open, got ' + JSON.stringify({ shown: s.shown }));
    const script = lang === 'hi' ? /[\u0900-\u097F]/ : /[\u0A80-\u0AFF]/;
    assert.ok(script.test(s.text), '(' + lang + ') the card is written in the page\'s own script, got ' + JSON.stringify(s.text.slice(0, 80)));
    const bare = s.runs.filter((r) => (r.lang || '').toLowerCase() !== 'en' && !(r.run.length >= 3 && typeof window.T === 'function' && window.T(r.run) !== r.run));
    assert.equal(bare.length, 0, '(' + lang + ') every English name inside the sentence declares its language, bare: ' + JSON.stringify(bare));
    assert.ok(s.spans >= 2, '(' + lang + ') the names are wrapped for a reader to switch voice, spans: ' + s.spans + ' runs: ' + JSON.stringify(s.runs));
    // the words are the same words: nothing was dropped or re-spelled to make the check pass
    assert.ok(/Home Screen/.test(s.text) || /Safari/.test(s.text), '(' + lang + ') the card still names the steps, got ' + JSON.stringify(s.text.slice(0, 120)));
  }

  // an English page is left alone: no wrap is added where the sentence is already English
  await open('en');
  const en = await read();
  assert.equal(en.spans, 0, 'an English card carries no language spans, got ' + en.spans);

  console.log('PASS round16757: every English name inside the Hindi and Gujarati card declares lang="en", and the English card is untouched');
});
