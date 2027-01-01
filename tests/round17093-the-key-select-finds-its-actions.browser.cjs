/* Round (w6): the Search everything box could not find the "your own key" select by the actions it offers. Measured at
   390x844 with a file open: typing "Mute", "Full screen", "Sleep timer: next step" or "Music mode on / off" - four of the
   eighteen actions that select can be bound to - reached no row at all, so a person who read the option could not search
   for it. One row names the select and carries the words of every action it offers. */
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
      return window.__vpPalRank9112 ? window.__vpPalRank9112() : [];
    }, text);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(200);
    return keys;
  };
  for (const words of ['Mute', 'Full screen', 'Sleep timer', 'Music mode on / off', 'Copy link']) {
    const keys = await rank(words);
    console.log(words + ' -> n=' + keys.length + ' has=' + (keys.indexOf('feat:#xkAct280') >= 0));
    assert.ok(keys.indexOf('feat:#xkAct280') >= 0, 'the action the select offers finds the select (' + words + ' -> ' + JSON.stringify(keys) + ')');
  }
  // a chip row from the earlier rounds still answers to its own words
  const fav = await rank('Add to favourites');
  assert.ok(fav.indexOf('feat:#favBtn') >= 0, 'Add to favourites still finds its chip: ' + JSON.stringify(fav));
});
