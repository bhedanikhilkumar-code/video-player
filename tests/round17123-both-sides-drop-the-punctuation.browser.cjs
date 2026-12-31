/* Round (w6): round 17103 taught the search to drop punctuation from the query, and the rows still carried it, so a
   query with a slash in it matched nothing. Measured at 390x844 with a file open on the tree that landed 17103:
   "Favourite on / off" - one of the actions the own-key select offers - returned no row at all, while "Speed: next
   step" worked. Both sides are normalised the same way now. */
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
  const wants = [
    ['Favourite on / off', 'feat:#xkAct280'],
    ['Subtitles on / off', 'feat:#xkAct280'],
    ['Speed: next step', 'feat:#xkAct280'],
    ['Add to favourites', 'feat:#favBtn'],
    ['Loaded video or queue', 'feat:#alarmSrcSel292'],
  ];
  for (const [words, key] of wants) {
    const keys = await rank(words);
    console.log(words + ' -> n=' + keys.length + ' first=' + (keys[0] || ''));
    assert.ok(keys.indexOf(key) >= 0, 'a query with punctuation in it still finds its row (' + words + ' -> ' + JSON.stringify(keys.slice(0, 4)) + ')');
  }
});
