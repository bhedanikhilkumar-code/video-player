/* Round 17038 (w19): the copy chip beside the Continue card copies the files the card shows. */
require('./round538-harness.cjs')(async ({ p }) => {
  const assert = require('node:assert/strict');
  const seed = (hist) => p.evaluate((hist) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist }));
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ 'holiday-clip.mp4|94872|1798339170183': { t: 11, a: Date.now() } }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'file:holiday-clip.mp4|94872|1798339170183': { p: 1, t: Math.floor(Date.now() / 1000), d: 30, n: 'holiday-clip.mp4', pf: 'aa11bb22' } }));
  }, hist);
  const boot = async () => {
    await p.reload({ waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(2200);
  };
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  // the card offers only a local file: the copy chip must copy that file, not an empty clipboard
  await seed([]);
  await boot();
  const rows = await p.evaluate(() => (document.getElementById('continueFiles9421') || {}).textContent || '');
  assert.match(rows, /holiday-clip\.mp4/, 'the card is offering the local file: ' + JSON.stringify(rows));
  await p.locator('#contCopyBtn').click({ timeout: 8000 });
  await p.waitForTimeout(900);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => 'ERR'));
  assert.match(String(clip), /holiday-clip\.mp4/, 'the copy holds the file the card shows: ' + JSON.stringify(clip));
  assert.match(String(clip), /left at 0:11/, 'and where it stopped: ' + JSON.stringify(clip));
  assert.match(String(clip), /Pick the file again/, 'and says the file has to be chosen again: ' + JSON.stringify(clip));
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(toast, /copied/i, 'the note says the list was copied: ' + JSON.stringify(toast));
  console.log('the copy chip copies the local file the Continue card shows, with where it stopped');
});
