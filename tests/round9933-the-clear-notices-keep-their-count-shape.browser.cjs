// Round 9933: the count in a clear notice keeps its bracketed shape, in every language, at one and at many.
//
// Round 9932 read this seam's counts and found them clean: the clear notices carry the number in brackets ("All notes
// cleared (1)") rather than inside the sentence, which is round 9382's decision - put the verb first so the count needs
// no agreement - and the zero state speaks in each language's own words. A reading nothing holds stops being true the
// next time someone edits a sentence, so this is the guard: at 1 and at 5, in English, Hindi and Gujarati, the notice
// ends in "(n)" and the sentence before it is the same in both cases, and with nothing saved the empty state is not
// English.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (lang, n) => p.evaluate(({ l, k }) => {
    const notes = {};
    for (let i = 0; i < k; i++) notes['ffff000000' + i] = 'note ' + i;
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify(notes));
  }, { l: lang, k: n });
  const clearAll = async () => {
    await boot();
    await p.waitForTimeout(800);
    await p.evaluate(() => document.getElementById('notesClearAllBtn').click());
    await p.waitForTimeout(900);
    return p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '')
      .replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').replace(/(पहले जैसा करें|પાછું લાવો) \(Alt\+Z\)$/, '').trim());
  };

  for (const lang of ['en', 'hi', 'gu']) {
    await seed(lang, 1);
    const one = await clearAll();
    await seed(lang, 5);
    const many = await clearAll();
    const oneBase = one.replace(/\s*\(\d+\)$/, '');
    const manyBase = many.replace(/\s*\(\d+\)$/, '');
    assert.match(one, /\(1\)$/, lang + ': one note says its count in brackets: ' + JSON.stringify(one));
    assert.match(many, /\(5\)$/, lang + ': five notes say their count in brackets: ' + JSON.stringify(many));
    assert.equal(oneBase, manyBase, lang + ': and the sentence is the same at one and at five (' + JSON.stringify(oneBase) + ' vs ' + JSON.stringify(manyBase) + ')');
    assert.ok(oneBase.length > 0, lang + ': the notice says something before the count');
  }

  // The zero state, in each language's own words.
  const empty = {};
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
    }, lang);
    await boot();
    await p.waitForTimeout(800);
    empty[lang] = await p.evaluate(() => {
      const card = document.getElementById('lyricLibCard377');
      if (card) card.open = true;
      return ((document.getElementById('lyricLibList377') || {}).textContent || '').trim();
    });
  }
  assert.match(empty.en, /No saved lyrics yet/, 'the English empty state: ' + JSON.stringify(empty.en));
  assert.match(empty.hi, /[\u0900-\u097F]/, 'the Hindi empty state is in Hindi: ' + JSON.stringify(empty.hi));
  assert.match(empty.gu, /[\u0A80-\u0AFF]/, 'the Gujarati empty state is in Gujarati: ' + JSON.stringify(empty.gu));
  assert.doesNotMatch(empty.hi, /saved lyrics yet/, 'and neither empty state falls back to English: ' + JSON.stringify(empty.hi));
  assert.doesNotMatch(empty.gu, /saved lyrics yet/, 'and neither empty state falls back to English: ' + JSON.stringify(empty.gu));

  assert.deepEqual(errors, []);
  console.log('PASS the clear notices keep their count shape at one and at five in three languages, and the empty state speaks each language');
}).catch(e => { console.error(e); process.exitCode = 1; });
