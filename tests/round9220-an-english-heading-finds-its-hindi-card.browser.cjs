// Round 9220: the English name of a card finds it on a Hindi page.
//
// The finder indexes each card by the heading the page draws, which on a Hindi or Gujarati page is that
// language's words. A reader who knows a card by its English name - from a screenshot, a friend, an older
// version - typed it and got nothing, while the same words found it on an English page. Round 9179 closed this
// for the section links; the card rows added in 9215 opened it again for headings.
//
// The test reads the headings off the page rather than carrying them, types the English name of one the page
// translates, and requires a row labelled with the heading the page is drawing - so it can only pass when both
// languages reach the same card. The Hindi heading still finding itself is asserted beside it, so a fix that
// simply dropped the translated label would fail here too.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const headings = await p.evaluate(() => [...new Set([...document.querySelectorAll('h2, h3, h4')]
    .filter((h) => !h.closest('#vpPal'))
    .map((h) => h.textContent.replace(/\s+/g, ' ').replace(/[★☆📌]/g, '').trim())
    .filter((t) => t && t.length >= 3 && t.length <= 60))]);
  const hindi = headings.filter((t) => /[\u0900-\u097F]/.test(t));
  assert.ok(hindi.length > 20, 'the Hindi page draws Hindi headings: ' + hindi.length + ' of ' + headings.length);

  await p.keyboard.down('Control'); await p.keyboard.press('k'); await p.keyboard.up('Control');
  await p.waitForTimeout(400);
  const ask = (q) => p.evaluate((q) => {
    const box = document.getElementById('vpPalIn');
    box.focus(); box.value = q; box.dispatchEvent(new Event('input', { bubbles: true }));
    return [...document.querySelectorAll('.vp-pal-item')].filter((x) => !x.hidden)
      .map((x) => x.textContent.replace(/\s+/g, ' ').replace(/[★☆📌]/g, '').trim());
  }, q);

  // The chapters card: "Chapters" in English, "अध्याय" on this page.
  assert.ok(hindi.indexOf('\u0905\u0927\u094d\u092f\u093e\u092f') >= 0, 'the page draws the chapters card heading in Hindi');
  const byEnglish = await ask('Chapters');
  assert.ok(byEnglish.indexOf('\u0905\u0927\u094d\u092f\u093e\u092f') >= 0,
    'typing the English heading finds the card the page draws in Hindi (' + JSON.stringify(byEnglish.slice(0, 4)) + ')');
  const byHindi = await ask('\u0905\u0927\u094d\u092f\u093e\u092f');
  assert.ok(byHindi.indexOf('\u0905\u0927\u094d\u092f\u093e\u092f') >= 0,
    'and the Hindi heading still finds it (' + JSON.stringify(byHindi.slice(0, 4)) + ')');
  console.log('PASS the English heading finds its Hindi card, and the Hindi heading still does');
});
