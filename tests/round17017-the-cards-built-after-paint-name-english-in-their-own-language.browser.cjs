// GUARD-BUDGET: 220 s - it boots three times (Hindi, Gujarati, English) and reads three cards the bundle fills after paint.
// Run: node tests/round17017-the-cards-built-after-paint-name-english-in-their-own-language.browser.cjs
// Round 17017 (w16): three cards are filled by the bundle after the first paint and carry English inside Hindi or Gujarati
// sentences - the background help body ("YouTube Premium"), the voice card (the keys "pause", "play", "next", "previous")
// and the WAV sample card ("WAV", "MiB", "RIFF WAV") - and on the base not one of those runs declares a language, so a
// reader keeps the Hindi voice for them (WCAG 3.1.2). The wrap is a hook, not markup, because the bundle rewrites these
// cards after paint. This guard reads all three in Hindi and in Gujarati and holds that every Latin run in them sits inside
// an element that declares English, that the words themselves are unchanged, and that an English page is left alone.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
const HOSTS = ['backgroundHelp-body', 'voiceCard269', 'wavSamples555'];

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
        if (!host || host.closest('script,style')) continue;
        const lang = host.closest('[lang]') ? host.closest('[lang]').getAttribute('lang') : null;
        let m;
        while ((m = re.exec(t))) {
          const run = m[0].trim();
          if (run.length < 2) continue;
          if (lang === 'en') wrapped.push(run);
          else if (!(run.length >= 3 && typeof window.T === 'function' && window.T(run) !== run)) bare.push({ run, lang, where: (host.className || host.tagName || '').toString().slice(0, 24) });
        }
      }
      out.push({ id, text: text.slice(0, 80), len: text.length, bare, wrapped: wrapped.length, spans: root.querySelectorAll('span[lang="en"]').length });
    }
    return out;
  }, hosts);

  const problems = [];
  const words = {};
  for (const lang of ['hi', 'gu']) {
    await open(lang);
    const rows = await read(HOSTS);
    const script = lang === 'hi' ? /[\u0900-\u097F]/ : /[\u0A80-\u0AFF]/;
    for (const r of rows) {
      if (r.missing) { problems.push({ lang, id: r.id, why: 'not on the page' }); continue; }
      if (!script.test(r.text)) { problems.push({ lang, id: r.id, why: 'not written in the page script', text: r.text }); continue; }
      if (r.bare.length) problems.push({ lang, id: r.id, bare: r.bare.slice(0, 6) });
      if (!r.spans) problems.push({ lang, id: r.id, why: 'not one run declares English', text: r.text });
      if (lang === 'hi') words[r.id] = r.len;
    }
  }
  assert.equal(problems.length, 0, 'every Latin run in these three cards declares lang="en", in Hindi and in Gujarati: ' + JSON.stringify(problems.slice(0, 4)));

  // the words are the same words: the wrap adds spans, it does not change or drop text
  await open('hi');
  const again = await read(HOSTS);
  for (const r of again) {
    if (r.missing) continue;
    assert.equal(r.len, words[r.id], 'the card ' + r.id + ' still carries the same text after the wrap, was ' + words[r.id] + ' now ' + r.len);
  }
  const runs = await p.evaluate((ids) => ids.map((id) => { const el = document.getElementById(id); return el ? Array.from(el.querySelectorAll('span[lang="en"]')).map((s) => s.textContent).slice(0, 8) : []; }), HOSTS);
  assert.ok(runs.some((list) => list.some((t) => /YouTube|Premium/.test(t))), 'the help body names its English words, got ' + JSON.stringify(runs));
  assert.ok(runs.some((list) => list.some((t) => /pause|play|next|previous/.test(t))), 'the voice card names its keys, got ' + JSON.stringify(runs));

  // an English page carries no wrap
  await open('en');
  const en = await read(HOSTS);
  const spans = en.reduce((n, r) => n + (r.spans || 0), 0);
  assert.equal(spans, 0, 'an English page carries no language spans, got ' + spans);

  console.log('PASS round17017: the three cards built after paint name English in their own language, in Hindi and in Gujarati');
});
