// Round 13144 (w19): the review card's picker announces the pick sentence in the language the page is in, before anyone
// opens the card.
//
// The rows for this sentence exist in Hindi and Gujarati, and the picker only read them when the card was opened and the
// fill ran - so on a page switched to Hindi or Gujarati the closed card's picker still announced "Pick a video", while
// every other select on the page re-labelled itself. A translation nothing reads is a missing one. The guard compares the
// label with the sentence the app itself answers in that language rather than with a literal, and it reads the picker
// with the card shut, because that is the state the two whole-page guards found it in.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'picklbl0001', title: 'A video name' }], later: [], hist: [] }));
  });
  await boot();
  await p.waitForTimeout(900);
  const label = (id) => p.evaluate((i) => { const s = document.getElementById(i); return s ? s.getAttribute('aria-label') : null; }, id);
  const place = (id) => p.evaluate((i) => { const s = document.getElementById(i); return s && s.options.length ? s.options[0].textContent : null; }, id);
  const names = (id) => p.evaluate((i) => { const s = document.getElementById(i); return s ? Array.from(s.options).slice(1).map((o) => o.textContent) : []; }, id);
  const tIn = (k) => p.evaluate((x) => window.T(x), k);
  const shut = () => p.evaluate(() => { const c = document.getElementById('reviewCard'); return c ? c.open : 'no card'; });

  const en = await tIn('Pick a video');
  assert.equal(await shut(), false, 'the review card is shut, which is the state the picker has to be right in');
  assert.equal(await label('rvPick'), en, 'the closed card\'s picker announces the pick sentence on a fresh English page: ' + JSON.stringify(await label('rvPick')));

  for (const lang of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction((l) => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lang, { timeout: 15000 });
    await p.waitForTimeout(900);
    const want = await tIn('Pick a video');
    assert.notEqual(want, en, 'the app answers the pick sentence in ' + lang + ': ' + JSON.stringify(want));
    assert.equal(await shut(), false, 'the card is still shut after the switch, so this is the label nobody has opened the card to get');
    const got = await label('rvPick');
    assert.equal(got, want, 'the closed card\'s picker announces the pick sentence in ' + lang + ', not the English one: ' + JSON.stringify(got));
    const td = await label('tdPick');
    if (td !== null) assert.equal(td, want, 'the today picker, once it has a label, announces the same sentence in ' + lang + ': ' + JSON.stringify(td));
  }

  // and the picker's own placeholder, built when the card opens, is the same sentence - with the names beside it left alone
  await p.click('#reviewCard summary');
  await p.waitForTimeout(600);
  const want = await tIn('Pick a video');
  assert.equal(await place('rvPick'), want, 'the picker the card builds shows the pick sentence in the page\'s language: ' + JSON.stringify(await place('rvPick')));
  assert.deepEqual(await names('rvPick'), ['A video name'], 'the video names beside it are names, not sentences, and stay as they are: ' + JSON.stringify(await names('rvPick')));
  console.log('PASS the closed review card\'s picker announces the sentence the app answers in each language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
