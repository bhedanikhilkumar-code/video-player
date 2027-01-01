// GUARD-BUDGET: 200 s - it boots three times (Hindi, Gujarati, English) and walks every text node on the page.
// Run: node tests/round17349-the-whole-page-names-english-in-its-own-language.browser.cjs
// Round 17349 (w16): the wrap that gives an English name inside a Hindi or Gujarati sentence its own language ran over a
// list of card ids, so every host the lists did not name kept the page voice for the names it prints. Measured on the tip
// before this round: the boot view alone carried 44 such runs in Hindi and in Gujarati - "YouTube" seventeen times, "m3u",
// "CSV", "VTT", "Shorts", "PNG", "JSON", "MP3", "WebM", "PiP", "PDF", "OPML", "A-B", "bookmarks.html", "HD Player", and
// "HD Video Player" on a node with no id. A reader reading Hindi reads those names in Hindi phonetics (WCAG 3.1.2).
// This guard holds the property, not a count: on a Hindi page and on a Gujarati page, no run the app cannot say in the
// page's own language is left without a lang of its own, wherever it sits - and the two rules the earlier rounds paid for
// still hold: a run the app CAN translate is never marked English, and an English page carries no span of the wrap's.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');

// This guard reads which runs carry a lang and what they say, and neither changes with the pointer: the fine pass is the
// whole property, so the second pass is skipped here and the harness says so in the log (VP_TEST_POINTER=fine).
process.env.VP_TEST_POINTER = 'fine';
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
    // the cards live inside closed <details>; open them all so the bundle writes them and the hook sees them
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(1500);
  };

  // Every Latin run on the page that a reader would read, split into the two things this lane cares about:
  // bare = the app cannot say it in the page's language and it carries no lang of its own (the defect this round fixes);
  // marked = the app CAN say it in the page's language and it is marked English anyway (round 17119's defect).
  const read = () => p.evaluate(() => {
    const HI = /[\u0900-\u097F]/, GU = /[\u0A80-\u0AFF]/;
    const LATIN = /[A-Za-z][A-Za-z0-9+&'.\-]*(?:\s+[A-Za-z0-9][A-Za-z0-9+&'.\-]*)*/g;
    const SKIP = 'pre,script,style,textarea,code,select,option,title,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"]';
    const T = window.T || ((s) => s);
    const hostOf = (el) => { let n = el; while (n && n !== document.body) { if (n.id) return n.id; n = n.parentElement; } return '(no id)'; };
    const bare = [], marked = [];
    let spans = 0;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    while (w.nextNode()) {
      const node = w.currentNode;
      const t = node.nodeValue || '';
      if (!t.trim()) continue;
      const el = node.parentElement;
      if (!el) continue;
      if (el.closest(SKIP)) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const langEl = el.closest('[lang]');
      const isEn = !!(langEl && (langEl.getAttribute('lang') || '').toLowerCase().startsWith('en'));
      for (const run of t.match(LATIN) || []) {
        if (run.length < 3) continue;
        let tr = run;
        try { tr = T(run); } catch (e) { tr = run; }
        const translatable = tr && tr !== run;
        if (translatable && isEn) marked.push(hostOf(el) + ': ' + run);
        if (!translatable && !isEn) bare.push(hostOf(el) + ': ' + run);
      }
    }
    // the app's own screen-reader labels carry a class; the wrap's spans do not
    spans = document.querySelectorAll('span[lang="en"]:not([class])').length;
    return { bare, marked, spans };
  });

  for (const lang of ['hi', 'gu']) {
    await open(lang);
    let out = await read();
    // the hook sweeps on paint and on every repaint; give it its last sweep before the verdict
    for (let i = 0; i < 12 && out.bare.length > 0; i++) {
      await p.waitForTimeout(500);
      out = await read();
    }
    console.log('ok: ' + lang + ' leaves ' + out.bare.length + ' bare run(s) and marks ' + out.marked.length + ' translatable one(s)');
    assert.equal(out.bare.length, 0,
      'no run the app cannot say in ' + lang + ' is left without a lang of its own, got ' + out.bare.length + ': ' + JSON.stringify(out.bare.slice(0, 6)));
    assert.equal(out.marked.length, 0,
      'a run the app can translate is not marked English on a ' + lang + ' page, got ' + JSON.stringify(out.marked.slice(0, 4)));
  }

  await open('en');
  const en = await read();
  assert.equal(en.spans, 0, 'an English page carries no span of the wrap\'s, got ' + en.spans);
  console.log('ok: an English page carries no wrap span');

  console.log('PASS round17349: the whole page names English in its own language, in Hindi and in Gujarati');
});
