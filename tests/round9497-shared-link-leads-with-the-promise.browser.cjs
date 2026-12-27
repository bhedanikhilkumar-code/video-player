// Round 9497 (w2): the two descriptions a stranger reads first still opened with the old parts list.
//
// The line under the app's name now says what the app is for (round 9496), but the two descriptions that travel
// without the page - the search result's description and the preview card a shared link shows - still read "Paste
// a YouTube link and play it here with HD quality, speed, loop, queue and favourites". For most people that
// preview is the first sentence they ever read about this app, so it should carry the same promise first and the
// feature words only after it.
//
// This test holds both descriptions to the promise the page itself makes: each must open with the same sentence
// as the line under the app's name, and any feature words must come after it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(400);

  const page = await p.evaluate(() => ({
    line: (document.querySelector('.brand p') || {}).textContent.replace(/\s+/g, ' ').trim(),
    search: (document.querySelector('meta[name="description"]') || {}).content || '',
    preview: (document.querySelector('meta[property="og:description"]') || {}).content || '',
  }));
  assert.ok(page.line, 'the page has the line under its name');
  const promise = page.line.replace(/\.$/, '');

  // The disagreement this round is about: both descriptions opened with the parts list instead.
  for (const [which, text] of [['search description', page.search], ['link preview', page.preview]]) {
    assert.ok(text, 'the ' + which + ' is on the page');
    assert.ok(text.indexOf(promise) === 0, 'the ' + which + ' opens with the same promise as the page (' + text.slice(0, 90) + ')');
  }
  // The feature words are still allowed, after the promise.
  for (const [which, text] of [['search description', page.search], ['link preview', page.preview]]) {
    const at = text.indexOf('HD quality');
    assert.ok(at > text.indexOf(promise), which + ': the feature words come after the promise (' + text + ')');
  }
  assert.ok(/No ads of its own/.test(page.preview), 'the preview keeps the one claim of its own it had (' + page.preview + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the search description and the link preview both open with what the app is for');
}).catch((e) => { console.error(e); process.exitCode = 1; });
