// Round 13109 (w3-storage): a file the shelf forgets takes the app's own notes with it, and keeps what the person made.
//
// When the Recommended shelf forgot a file - the 40-file cap dropping the least recently opened, or a person hiding the row
// - it deleted the saved place and nothing else. The app's own notes about a file it no longer lists stayed for good: the
// per-file speed, volume and EQ, the heat map, and the rotation, picture, zoom, speed, per-video and A/B memories. The two
// stores that hold work the person made by hand - the practice loop and the chapter list - stay, on purpose: a cap filling up
// and a hide are statements about the shelf's display, not about destroying what someone made.
//
// The guard seeds both kinds for two files, drives the cap with a 41st open and the hide through the same function the row
// uses, and asks what the device holds: the forgotten file's observed rows are gone from all ten stores, the other file's
// rows are untouched, and the loop and the chapters are still there for both.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const OBSERVED = ['vp-lpspeeds.v1', 'vp-lpvols.v1', 'vp-lpeqs.v1', 'vp-hot288.v1', 'vp-vmem.v1', 'vp-abmem.v1',
    'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1', 'vp-speedmem.v1'];
  const MADE = ['vp-lploops.v1', 'vp-chapters.v1'];
  const seed = () => p.evaluate((stores) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    const hist = {};
    for (let i = 1; i <= 40; i++) hist['file' + i + '.webm'] = { p: 1, t: 1000 + i, d: 600 };
    localStorage.setItem('vp-lphist.v1', JSON.stringify(hist));
    const rows = {};
    ['file1.webm|11|111', 'file2.webm|22|222'].forEach((k) => { rows[k] = { v: 1 }; });
    stores.forEach((k) => localStorage.setItem(k, JSON.stringify(rows)));
  }, OBSERVED.concat(MADE));

  const read = () => p.evaluate((stores) => {
    const out = {};
    stores.forEach((k) => {
      let m = {};
      try { m = JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { m = {}; }
      out[k] = Object.keys(m).sort();
    });
    return out;
  }, OBSERVED.concat(MADE));

  await seed();
  await boot();

  // Case 1: the cap. A 41st open forgets file1, the least recently opened.
  await p.evaluate(() => { for (let i = 0; i < 1; i++) window.__vpLpHistNote505('file41.webm', 600); });
  await p.waitForTimeout(400);
  const afterCap = await read();
  OBSERVED.forEach((k) => {
    assert.deepEqual(afterCap[k], ['file2.webm|22|222'],
      'the cap takes the observed note for the file it forgot out of ' + k + ' and leaves the other file; it holds ' + JSON.stringify(afterCap[k]));
  });
  MADE.forEach((k) => {
    assert.deepEqual(afterCap[k], ['file1.webm|11|111', 'file2.webm|22|222'],
      'the cap leaves what the person made alone in ' + k + '; it holds ' + JSON.stringify(afterCap[k]));
  });

  // Case 2: the hide path, through the same function the row's button calls.
  const hid = await p.evaluate(() => window.__vpForgetObserved13109('file2.webm'));
  assert.ok(hid >= 1, 'the hide path reports what it removed (' + hid + ')');
  const afterHide = await read();
  OBSERVED.forEach((k) => {
    assert.deepEqual(afterHide[k], [], 'the hide path takes the observed note out of ' + k + '; it holds ' + JSON.stringify(afterHide[k]));
  });
  MADE.forEach((k) => {
    assert.deepEqual(afterHide[k], ['file1.webm|11|111', 'file2.webm|22|222'],
      'the hide path leaves what the person made alone in ' + k + '; it holds ' + JSON.stringify(afterHide[k]));
  });
  assert.deepEqual(errors, []);
  console.log('PASS a forgotten file takes the ten observed notes with it, by the cap and by a hide, and the loop and the '
    + 'chapters stay for both files');
}).catch(error => { console.error(error); process.exitCode = 1; });
