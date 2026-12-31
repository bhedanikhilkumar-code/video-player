// Round 9459 (w2): the Watch later fold chip is the one finder result a person can press and learn nothing
// from - it only exists once Watch later holds more than 30 videos, and the finder answered every missing
// target with the same "This one shows up only when it can be used." Its two siblings in the code (the
// undo-import chip and the mini-player chips) already say why they are missing; this one now says when it
// appears and what it does, in English, Hindi and Gujarati.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const jumpTo = async (query) => {
    await p.keyboard.press('Control+k');
    await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return d && d.open; }, null, { timeout: 10000 });
    await p.evaluate((q) => {
      const i = document.getElementById('vpPalIn');
      i.value = q; i.dispatchEvent(new Event('input', { bubbles: true }));
    }, query);
    await p.waitForTimeout(250);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(500);
    return await p.evaluate(() => {
      const t = document.getElementById('vpToast');
      return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
    });
  };

  await boot();
  const en = await jumpTo('watch later fold');
  assert.match(en, /more than 30 videos/, 'the fold entry says when it appears (' + en + ')');
  assert.ok(!/shows up only when it can be used/.test(en), 'and not the generic line (' + en + ')');
  assert.match(en, /folds the long list/, 'and what it does (' + en + ')');

  // The same words in the app's other two languages, from the same pick.
  for (const [lang, re] of [['hi', /\u092c\u093e\u0926 \u092e\u0947\u0902 \u0926\u0947\u0916\u0947\u0902/], ['gu', /\u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93/]]) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    // The palette matches a row by the words it shows, so each language is asked for its own label.
    const label = await p.evaluate(() => window.T('Watch later fold'));
    const said = await jumpTo(label);
    assert.match(said, /30/, lang + ': the note keeps the number (' + said + ')');
    assert.match(said, re, lang + ': and is written in this language (' + said + ')');
    assert.ok(!/more than 30 videos/.test(said), lang + ': not left in English (' + said + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the Watch later fold finder entry says when the chip appears, in three languages');
}).catch((e) => { console.error(e); process.exitCode = 1; });
