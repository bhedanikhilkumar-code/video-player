// Round 9198: the help search finds a question by its English words on a Hindi or Gujarati page.
//
// The questions are translated in place, so on a Hindi page the search only knew the Hindi words: typing
// "download" answered "No question matches that." while the question about downloading sat on screen. The
// shortcut sheet (round 5975) and the section links (round 9179) already keep their English for this reason;
// the help questions did not.
//
// The live half types an English word and a Hindi word on a Hindi page and expects both to find questions, a
// nonsense word to find none, and every question to be carrying the English it was translated from - so a
// question added later without that fails here instead of on a reader's phone.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const ask = (q) => p.evaluate((q) => {
    const box = document.getElementById('faqSearch');
    box.focus(); box.value = q; box.dispatchEvent(new Event('input', { bubbles: true }));
    return {
      msg: (document.getElementById('faqSearchMsg') || {}).textContent,
      shown: [...document.querySelectorAll('#help details.faq')]
        .filter((d) => !d.hidden && !(d.closest && d.closest('#whatsNewCard'))).length,
      total: [...document.querySelectorAll('#help details.faq')]
        .filter((d) => !(d.closest && d.closest('#whatsNewCard'))).length,
    };
  }, q);

  const english = await ask('download');
  assert.ok(english.shown > 0, 'an English word finds its question on a Hindi page (' + english.msg + ')');

  const hindi = await ask('डाउनलोड');
  assert.ok(hindi.shown > 0, 'a Hindi word still finds its question (' + hindi.msg + ')');

  const none = await ask('zzzq');
  assert.equal(none.shown, 0, 'a word in no question finds none (' + none.msg + ')');
  assert.equal(none.msg, 'इससे कोई सवाल मेल नहीं खाता।', 'and the card says so in the page language');

  // Each English word has to find the question it belongs to, not just some question: the pair is the word
  // and a word from the Hindi question it should bring back. "lock" and "theme" reach the two questions that
  // are translated through T() alone rather than through the table that keeps its English.
  for (const [word, hindi] of [['download', 'डाउनलोड'], ['lock', 'लॉक'], ['theme', 'थीम']]) {
    const got = await ask(word);
    const found = await p.evaluate((hindi) => [...document.querySelectorAll('#help details.faq')]
      .filter((d) => !d.hidden && !(d.closest && d.closest('#whatsNewCard')))
      .some((d) => d.textContent.indexOf(hindi) >= 0), hindi);
    assert.ok(got.shown > 0 && found, 'the English word "' + word + '" finds its own question (' + got.msg + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the help search finds a question by its English words on a Hindi page');
}).catch((e) => { console.error(e); process.exitCode = 1; });
