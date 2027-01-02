// GUARD-BUDGET: 200 s - it boots twice (Hindi, then Gujarati) and reads the language of every run in eight hint cards.
// Run: node tests/round16895-the-english-names-in-the-hint-cards-carry-their-language.browser.cjs
// Round 16895 (w16): the hint cards under the player are Hindi or Gujarati sentences with English product names inside them -
// "YouTube", "PiP", "KB", "TSV", "Space/Enter/Escape" - and on the base not one of those names declares a language, so a
// screen reader reading Hindi keeps the Hindi voice for them and mangles the names the card is teaching (WCAG 3.1.2).
// The names carry lang="en" now. This guard reads eight of those cards in Hindi and in Gujarati and holds that every Latin
// run in them sits inside an element that declares English, that the words themselves are unchanged, and that an English
// page is left alone.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
const HOSTS = ['lpPipHint', 'ytTakeCard', 'offlineShelf432', 'dlSitesYt', 'linkHint', 'lpQueueHint', 'switchCard431', 'deckExchange261'];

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
    await p.waitForTimeout(1500);
  };

  const read = (hosts) => p.evaluate((ids) => {
    const re = /[A-Za-z][A-Za-z0-9+&'.\-]*(?:\s+[A-Za-z0-9][A-Za-z0-9+&'.\-]*)*/g;
    const out = [];
    for (const id of ids) {
      const root = document.getElementById(id);
      if (!root) { out.push({ id, missing: true }); continue; }
      const text = (root.textContent || '').replace(/\s+/g, ' ').trim();
      const bare = [], wrapped = [];
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      while (w.nextNode()) {
        const t = w.currentNode.nodeValue || '';
        if (!t.trim()) continue;
        const host = w.currentNode.parentElement;
        const lang = host && host.closest('[lang]') ? host.closest('[lang]').getAttribute('lang') : null;
        let m;
        while ((m = re.exec(t))) {
          const run = m[0].trim();
          if (run.length < 2) continue;
          if (lang === 'en') wrapped.push(run);
          else if (!(run.length >= 3 && typeof window.T === 'function' && window.T(run) !== run)) bare.push({ run, lang });
        }
      }
      out.push({ id, text: text.slice(0, 60), len: text.length, bare, wrapped: wrapped.length });
    }
    return out;
  }, hosts);

  const problems = [];
  for (const lang of ['hi', 'gu']) {
    await open(lang);
    const rows = await read(HOSTS);
    const script = lang === 'hi' ? /[\u0900-\u097F]/ : /[\u0A80-\u0AFF]/;
    for (const r of rows) {
      if (r.missing) continue;
      if (!script.test(r.text)) continue;               // a card that is not written in the page's script has nothing to switch
      if (r.bare.length) problems.push({ lang, id: r.id, bare: r.bare.slice(0, 6) });
    }
  }
  assert.equal(problems.length, 0, 'every English name inside these Hindi and Gujarati cards declares lang="en", bare: ' + JSON.stringify(problems.slice(0, 4)));

  // the words are still the words: the Hindi card that names YouTube still names YouTube
  await open('hi');
  const hi = await read(['lpPipHint', 'dlSitesYt', 'linkHint']);
  const all = hi.map((r) => r.text).join(' | ');
  assert.ok(/YouTube/.test(all), 'the cards still name YouTube, got ' + JSON.stringify(all.slice(0, 120)));

  // an English page carries no wrap
  await open('en');
  const en = await read(HOSTS);
  const spans = await p.evaluate((ids) => ids.reduce((n, id) => { const el = document.getElementById(id); return n + (el ? el.querySelectorAll('span[lang="en"]').length : 0); }, 0), HOSTS);
  assert.equal(spans, 0, 'an English page carries no language spans, got ' + spans);

  console.log('PASS round16895: every English name inside the eight hint cards declares lang="en", in Hindi and in Gujarati');
});
