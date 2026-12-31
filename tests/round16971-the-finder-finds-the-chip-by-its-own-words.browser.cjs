/* Round (w6): the Search everything box could not find two chips by the words printed on them. Measured at 390x844
   with a file open: typing "Add to favourites" returned nothing at all, and typing "Save this moment" returned only
   "Save a moment from your own key" - never the chips that say those words. The finder's rows for those chips were the
   effects anchored on them ("Save pop", "Moment comet", "Rename a saved moment"), whose words are the effect's name.
   Each chip has a row with its own words now, and those rows are the finder's own: the What's new card does not list
   them, because nothing new happened - the control was always there, the search just could not see it. */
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
    const keys = await p.evaluate((t) => {
      const i = document.getElementById('vpPalIn');
      i.value = t; i.dispatchEvent(new Event('input', { bubbles: true }));
      return window.__vpPalRank9112 ? window.__vpPalRank9112().slice(0, 6) : [];
    }, text);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(200);
    return keys;
  };

  for (const [words, key] of [['Add to favourites', 'feat:#favBtn'], ['Save this moment', 'feat:#markAddBtn'], ['Save study sheet', 'feat:#studySheetBtn']]) {
    const keys = await rank(words);
    console.log(words + ' -> ' + JSON.stringify(keys));
    assert.ok(keys.indexOf(key) >= 0, 'typing the words on the chip finds it (' + words + ' -> ' + JSON.stringify(keys) + ')');
  }

  // These rows are the finder's own: nothing new happened, so the What's new card must not list them.
  const wnew = await p.evaluate(() => (window.__vpWnewOrderCheck3285 ? window.__vpWnewOrderCheck3285().raw : []));
  console.log('WNEW ' + JSON.stringify(wnew.slice(0, 12)));
  for (const name of ['Add to favourites', 'Save this moment', 'Save study sheet (.md)']) {
    assert.equal(wnew.indexOf(name), -1, 'the finder row is not a What\'s new entry (' + name + ')');
  }
});
