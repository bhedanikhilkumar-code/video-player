// Round 10417: another tab's note write does not replace the note someone is typing in this one.
//
// The notes store adopts a write from another tab and repaints the box. When the person is in the box, that repaint
// replaces their half-typed words with the other tab's text - measured: typing "half typed here", then another tab writes
// a note for the same video, and the box reads "from the other tab, second" with the typing gone. Round 10415 fixed the
// same shape in the lyrics box; this is the notes box, where the repaint had no such guard.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({}));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  const box = () => p.evaluate(() => (document.getElementById('noteBox') || {}).value);
  const otherTab = (text) => p.evaluate((t) => {
    const v = JSON.stringify({ vid00000001: t });
    localStorage.setItem('vp-notes.v1', v);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-notes.v1', newValue: v }));
  }, text);

  // Nobody is in the box: the other tab's note arrives and is shown.
  await otherTab('from the other tab');
  await p.waitForTimeout(900);
  assert.equal(await box(), 'from the other tab', 'with nobody typing, the box shows the note another tab wrote: ' + JSON.stringify(await box()));

  // The person is in the box with words half typed: the other tab's write must leave them alone.
  await p.evaluate(() => { const b = document.getElementById('noteBox'); b.focus(); b.value = 'half typed here'; b.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(900);
  await otherTab('from the other tab, second');
  await p.waitForTimeout(900);
  const after = await box();
  assert.equal(after, 'half typed here', 'another tab\'s write leaves the words being typed in this tab alone: ' + JSON.stringify(after));
  assert.deepEqual(errors, []);
  console.log('PASS typing in a note is not clobbered by another tab');
}).catch(e => { console.error(e); process.exitCode = 1; });
