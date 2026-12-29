// Round 12867 (w3-storage): the 40-file cap forgets a file, and its saved positions stay for good.
//
// hideRow removes a file's positions when a person hides it, but the cap that drops the least recently opened file did
// not, so vp-lp-pos.v1 keeps rows for files the shelf no longer lists - nothing reads them and nothing removes them.
//
// The test fills the shelf to 40, gives the oldest file a saved position, then opens one more file so the cap drops the
// oldest, and asks both stores what they hold.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, openSource, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    const hist = {};
    for (let i = 1; i <= 40; i++) hist['file-' + i + '.mp4'] = { p: 1, t: 1000 + i, d: 600 };
    localStorage.setItem('vp-lphist.v1', JSON.stringify(hist));
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({
      'file-1.mp4|v1': { t: 30 },
      'file-40.mp4|v1': { t: 90 }
    }));
  });
  await boot();
  await openSource();
  await p.waitForTimeout(1200);
  const out = await p.evaluate(() => ({
    histKeys: Object.keys(JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}')),
    posKeys: Object.keys(JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}')),
    msg: (document.getElementById('lpRecsMsg505') || {}).textContent || ''
  }));
  assert.equal(out.histKeys.length, 40, 'the shelf still holds its 40 files; it holds ' + out.histKeys.length);
  assert.ok(out.histKeys.indexOf('file-1.mp4') < 0, 'the least recently opened file is the one the cap dropped');
  assert.ok(out.posKeys.indexOf('file-1.mp4|v1') < 0, 'and its saved position went with it; the store holds ' + JSON.stringify(out.posKeys));
  assert.ok(out.posKeys.indexOf('file-40.mp4|v1') >= 0, 'while the position of a file still on the shelf is kept');
  assert.match(out.msg, /dropped off it/, 'and the person is still told which file left the shelf; it reads ' + JSON.stringify(out.msg));
  assert.deepEqual(errors, []);
  console.log('PASS a file the 40-file cap forgets takes its saved positions with it');
}).catch(error => { console.error(error); process.exitCode = 1; });
