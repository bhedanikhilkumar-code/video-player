/* Round (w6): the last five chips the Search everything box could not find by the words printed on them. Measured at
   390x844 with a file open, from the finder census: "Park this video", "Test the alarm sound", "Copy pack link",
   "Moment with the spoken line" and "Copy the list" each reached no row, because the rows for those chips carried
   their own wording. Each row carries the words on the chip now. */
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
  const wants = [
    ['Park this video', 'feat:#parkBtn296'],
    ['Test the alarm sound', 'feat:#alarmTestBtn293'],
    ['Copy pack link', 'feat:#packBtn315'],
    ['Moment with the spoken line', 'feat:#capMomBtn315'],
    ['Copy the list', 'feat:#scCopyBtn'],
    ['Revert edits', 'feat:#noteRevertBtn'],
    ['B = end', 'feat:#abBEndBtn'],
  ];
  for (const [words, key] of wants) {
    const keys = await rank(words);
    console.log(words + ' -> ' + JSON.stringify(keys));
    assert.ok(keys.indexOf(key) >= 0, 'typing the words on the chip finds it (' + words + ' -> ' + JSON.stringify(keys) + ')');
  }
});
