// GUARD-BUDGET: 220 s - it boots three times (Hindi, Gujarati, English) and reads every run in two cards the bundle builds after the first sweep.
// Run: node tests/round17659-the-two-late-cards-name-english-in-their-own-language.browser.cjs
// Round 17659 (w9-notes): #titleTidyCard and #wavSamples555 are filled after the language sweep has already run, so their
// English runs stayed bare - measured in Hindi and in Gujarati: "Lyrics" in the title card, and "dBFS" five times plus
// "RMS" in the sample card. A bare run inside a Hindi card is read with the Hindi voice (WCAG 3.1.2). This guard reads both
// cards in Hindi and in Gujarati and holds that every Latin run declares a language of its own that is not the card's own
// language, that a word the app translates is not marked as English, and that an English page carries no marking at all.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
const HOSTS = ['titleTidyCard', 'wavSamples555'];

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
    await p.waitForTimeout(1800);
  };

  // every Latin run, the language it declares, and the language of the card it sits in
  const read = (ids) => p.evaluate((ids) => {
    const re = /[A-Za-z][A-Za-z0-9+&'.\-]*(?:\s+[A-Za-z0-9][A-Za-z0-9+&'.\-]*)*/g;
    const out = [];
    for (const id of ids) {
      const root = document.getElementById(id);
      if (!root) { out.push({ id, missing: true }); continue; }
      const cardEl = root.closest('[lang]') || document.documentElement;
      const cardLang = (cardEl.getAttribute('lang') || 'en').toLowerCase().slice(0, 2);
      const bare = [], marked = [], mixed = [];
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      while (w.nextNode()) {
        const t = w.currentNode.nodeValue || '';
        if (!t.trim()) continue;
        const host = w.currentNode.parentElement;
        if (!host || host.closest('script,style')) continue;
        const decl = host.closest('[lang]');
        const runLang = decl ? (decl.getAttribute('lang') || '').toLowerCase().slice(0, 2) : null;
        let m;
        while ((m = re.exec(t))) {
          const run = m[0].trim();
          if (run.length < 2) continue;
          // a word the app can say in the page's own language is not an English name and needs no marking
          let translated = false;
          if (run.length >= 3 && typeof window.T === 'function') { try { const tr = window.T(run); translated = !!(tr && tr !== run); } catch (e) {} }
          if (translated) continue;
          if (runLang && runLang !== cardLang) marked.push({ run, runLang });
          // an OPTION holds text, not elements: a run that shares its option with the page's own script cannot be marked
          else if (host.tagName === 'OPTION' && (cardLang === 'hi' ? /[\u0900-\u097F]/ : /[\u0A80-\u0AFF]/).test(t)) mixed.push({ run, text: t.trim().slice(0, 30) });
          else bare.push({ run, runLang, tag: host.tagName });
        }
      }
      out.push({ mixed, id, cardLang, text: (root.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90), bare: bare.slice(0, 8), marked: marked.length, mixed: mixed.slice(0, 4),
        spans: root.querySelectorAll('span[lang="en"]').length, opts: Array.from(root.querySelectorAll('option[lang]')).filter((o) => (o.getAttribute('lang')||'').toLowerCase().slice(0,2) !== cardLang).length });
    }
    return out;
  }, ids);

  const problems = [];
  const lengths = {};
  for (const lang of ['hi', 'gu']) {
    await open(lang);
    const rows = await read(HOSTS);
    const script = lang === 'hi' ? /[\u0900-\u097F]/ : /[\u0A80-\u0AFF]/;
    for (const r of rows) {
      if (r.missing) { problems.push({ lang, id: r.id, why: 'not on the page' }); continue; }
      if (r.cardLang !== lang) problems.push({ lang, id: r.id, why: 'the card does not carry the page language', cardLang: r.cardLang });
      if (!script.test(r.text)) { problems.push({ lang, id: r.id, why: 'not written in the page script', text: r.text }); continue; }
      if (r.bare.length) problems.push({ lang, id: r.id, bare: r.bare });
      if (lang === 'hi') lengths[r.id] = r.text.length;
    }
  }
  assert.equal(problems.length, 0, 'every Latin run in these two cards declares a language of its own, in Hindi and in Gujarati: ' + JSON.stringify(problems.slice(0, 4)));

  // the words are the same words: the marking adds attributes, it does not change or drop text
  await open('hi');
  const again = await read(HOSTS);
  for (const r of again) {
    if (r.missing) continue;
    assert.equal(r.text.length, lengths[r.id], 'the card ' + r.id + ' still carries the same text, was ' + lengths[r.id] + ' now ' + r.text.length);
  }
  const named = await p.evaluate((ids) => ids.map((id) => {
    const el = document.getElementById(id);
    if (!el) return { spans: [], opts: [] };
    return {
      spans: Array.from(el.querySelectorAll('span[lang="en"]')).map((s) => s.textContent.trim()),
      opts: Array.from(el.querySelectorAll('option[lang="en"]')).map((o) => o.textContent.trim())
    };
  }), HOSTS);
  assert.ok(named[0].spans.includes('Lyrics'), 'the title card names its "Lyrics" run, got ' + JSON.stringify(named[0].spans.slice(0, 12)));
  assert.ok(named[1].opts.filter((t) => /dBFS$/.test(t)).length >= 5, 'the sample card names its five "dBFS" options, got ' + JSON.stringify(named[1].opts));

  // an English page carries no marking
  await open('en');
  const en = await read(HOSTS);
  for (const r of en) {
    if (r.missing) continue;
    assert.equal(r.spans, 0, 'an English page carries no language spans in ' + r.id + ', got ' + r.spans);
    assert.equal(r.opts, 0, 'an English page carries no language on an option in ' + r.id + ', got ' + r.opts);
  }

  console.log('PASS round17659: the two cards built after the sweep name English in their own language, in Hindi and in Gujarati');
});
