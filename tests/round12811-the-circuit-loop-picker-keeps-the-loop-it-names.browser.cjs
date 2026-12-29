// Round 12811 (playlists lane): the Practice circuit's loop picker remembered the chosen loop as a position in the video's
// saved-loop list, so another tab saving those loops made the card name - and Add loop add - a different loop than the one
// chosen. This guard picks a loop, reverses the list from another tab, repaints, and requires the picker to still name it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const vid = 'aaaaaaaaaaa';
  await p.evaluate((vid) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-practice-loops.v1', JSON.stringify({ [vid]: [
      { name: 'First', a: 1, b: 5 }, { name: 'Second', a: 10, b: 20 } ] }));
  }, vid);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate((vid) => { document.getElementById('linkInput').value = 'https://youtu.be/' + vid; document.getElementById('loadBtn').click(); }, vid);
  await p.waitForTimeout(1500);
  const read = () => p.evaluate(() => {
    const s = document.getElementById('circuitPick421');
    if (!s) return { missing: true };
    return { shown: s.selectedOptions[0] ? s.selectedOptions[0].textContent.trim() : '', opts: Array.prototype.slice.call(s.options).map(o => o.textContent.trim()) };
  });
  const paint = () => p.evaluate(() => { const d = document.getElementById('circuit421'); d.open = false; d.open = true; });
  await paint();
  await p.waitForTimeout(400);
  console.log('OPENED: ' + JSON.stringify(await read()));
  const picked = await p.evaluate(() => {
    const s = document.getElementById('circuitPick421');
    const o = Array.prototype.slice.call(s.options).filter(x => /^Second/.test(x.textContent.trim()))[0];
    if (!o) return 'no Second option';
    s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true }));
    return o.textContent.trim();
  });
  console.log('PICKED: ' + JSON.stringify(picked) + ' -> ' + JSON.stringify(await read()));
  const otherTab = (vid) => p.evaluate((vid) => {
    const next = JSON.stringify({ [vid]: [{ name: 'Second', a: 10, b: 20 }, { name: 'First', a: 1, b: 5 }] });
    localStorage.setItem('vp-practice-loops.v1', next);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-practice-loops.v1', newValue: next }));
  }, vid);
  await otherTab(vid);
  await p.waitForTimeout(900);
  await paint();
  await p.waitForTimeout(400);
  const after = await read();
  console.log('AFTER: ' + JSON.stringify(after));
  assert.ok(/^Second/.test(after.shown), 'the picker still names the loop that was chosen: it names ' + JSON.stringify(after.shown));
});
