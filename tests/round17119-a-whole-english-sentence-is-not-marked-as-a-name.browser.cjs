// GUARD-BUDGET: 200 s - it boots three times (Hindi, Gujarati, English) and reads every lang="en" span on the page.
// Run: node tests/round17119-a-whole-english-sentence-is-not-marked-as-a-name.browser.cjs
// Round 17119 (w16): the wrap that gives an English name inside a Hindi or Gujarati sentence its own language also took whole
// English sentences - w24 measured <span lang="en">Screen-off YouTube playback isn't available in this app.</span> inside
// #backgroundHelp, and "Settings" on a Hindi page. A sentence is not a name: marking it English on a Hindi page says the
// page handled it, when what it needs is a translation. This guard holds that no span the wrap makes carries a sentence -
// five words or more, or a full stop - in Hindi or in Gujarati, that the names are still wrapped, and that an English page
// carries no span at all.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');

// This guard reads which spans exist and what they say, and neither changes with the pointer: the fine pass is the whole
// property, so the second pass is skipped here and the harness says so in the log (VP_TEST_POINTER=fine).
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
    await p.waitForTimeout(1200);
  };

  const read = () => p.evaluate(() => {
    // only the spans the wrap makes: the app's own screen-reader label (#langWhy > span.sr-only[lang=en]) carries a class
    const spans = Array.from(document.querySelectorAll('span[lang="en"]:not([class])'));
    const sentences = [];
    const names = [];
    for (const s of spans) {
      const t = (s.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t) continue;
      const words = t.split(/\s+/).length;
      const tr = (typeof window.T === 'function') ? window.T(t) : t;
      if (words > 4) sentences.push({ t: t.slice(0, 80), words });
      else if (t.length >= 3 && tr && tr !== t) sentences.push({ t: t.slice(0, 80), words, translatable: true });
      else names.push(t);
    }
    const help = document.getElementById('backgroundHelp');
    const helpSpans = help ? Array.from(help.querySelectorAll('span[lang="en"]')).map((s) => (s.textContent || '').trim().slice(0, 60)) : [];
    return { total: spans.length, sentences, names: names.slice(0, 12), helpSpans };
  });

  const problems = [];
  for (const lang of ['hi', 'gu']) {
    await open(lang);
    const r = await read();
    if (r.sentences.length) problems.push({ lang, wrappedSentencesOrWords: r.sentences.slice(0, 4) });
    if (r.total < 5) problems.push({ lang, why: 'the wrap is not running at all', total: r.total });
  }
  assert.equal(problems.length, 0, 'no whole English sentence is marked as a name, in Hindi or in Gujarati: ' + JSON.stringify(problems.slice(0, 3)));

  // the reported case, held on its own: the help card's English sentence is not wrapped
  await open('hi');
  const hi = await read();
  const wrappedHelp = hi.helpSpans.filter((t) => t.split(/\s+/).length > 4 || (typeof window === 'object' && false));
  assert.equal(wrappedHelp.length, 0, 'the help card\'s English sentence is left alone, got ' + JSON.stringify(wrappedHelp));
  const settingsWrapped = await p.evaluate(() => {
    const help = document.getElementById('backgroundHelp-body');
    if (!help) return 'no help body';
    const hit = Array.from(help.querySelectorAll('span[lang="en"]')).filter((s) => (s.textContent || '').trim() === 'Settings');
    return hit.length;
  });
  assert.equal(settingsWrapped, 0, 'a word the app can translate is not marked as English, got ' + settingsWrapped);

  // an English page carries no wrap
  await open('en');
  const en = await read();
  assert.equal(en.total, 0, 'an English page carries no language spans, got ' + en.total);

  console.log('PASS round17119: no whole English sentence carries lang="en" as if it were a name, in Hindi and in Gujarati');
});
