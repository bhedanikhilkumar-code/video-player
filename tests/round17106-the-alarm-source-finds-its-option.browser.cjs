/* Round (w6): the alarm's "plays" select offers "Loaded video or queue" and the Search everything box could not find it
   by those words - the row for that select said "Alarm plays" with keywords about playlists and bhajans, never the
   option's own words. Measured at 390x844 with a file open, from the finder census. */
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
  for (const words of ['Loaded video or queue', 'Loaded video']) {
    const keys = await rank(words);
    console.log(words + ' -> n=' + keys.length);
    assert.ok(keys.indexOf('feat:#alarmSrcSel292') >= 0, 'the option the alarm select offers finds it (' + words + ' -> ' + JSON.stringify(keys.slice(0, 4)) + ')');
  }
  const fav = await rank('Add to favourites');
  assert.ok(fav.indexOf('feat:#favBtn') >= 0, 'Add to favourites still finds its chip');
});
