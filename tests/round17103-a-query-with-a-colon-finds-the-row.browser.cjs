/* Round (w6): a query carrying punctuation found nothing in the Search everything box. Measured at 390x844 with a file
   open: the own-key select offers "Speed: next step" and "Sleep timer: next step", and typing either returned no row at
   all - the colon stayed in the query and no row's words carry it. Punctuation separates words, it is not one. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1000);
  await p.locator('#lpFile').setInputFiles({ name: 'Owned steps.wav', mimeType: 'audio/wav', buffer: require('./round590-opening.test.cjs')() });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(600);
  const rank = async (text) => {
    await p.keyboard.press('Control+k');
    await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });
    const keys = await p.evaluate((q) => {
      const i = document.getElementById('vpPalIn');
      i.value = q; i.dispatchEvent(new Event('input', { bubbles: true }));
      return window.__vpPalRank9112 ? window.__vpPalRank9112() : [];
    }, text);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(200);
    return keys;
  };
  for (const words of ['Speed: next step', 'Sleep timer: next step']) {
    const keys = await rank(words);
    console.log(words + ' -> n=' + keys.length);
    assert.ok(keys.indexOf('feat:#xkAct280') >= 0, 'the option the select offers, typed with its colon, finds the select (' + words + ' -> ' + JSON.stringify(keys.slice(0, 4)) + ')');
  }
  // the same words without the punctuation reach the same row, so the fix is the punctuation and not the words
  const plain = await rank('Speed next step');
  console.log('Speed next step -> n=' + plain.length);
  assert.ok(plain.indexOf('feat:#xkAct280') >= 0, 'and without the colon it still finds it: ' + JSON.stringify(plain.slice(0, 4)));
  // a query with no punctuation behaves as before
  const fav = await rank('Add to favourites');
  assert.ok(fav.indexOf('feat:#favBtn') >= 0, 'Add to favourites still finds its chip: ' + JSON.stringify(fav.slice(0, 4)));
});
