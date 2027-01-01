// Round 99920 (w3): the channel list, the per-channel speed and a star rating are in the backup.
const fs = require('node:fs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    try {
      if (sessionStorage.getItem('__seedc99920')) return;
      sessionStorage.setItem('__seedc99920', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-tips-off.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], later: [], queue: [], favs: [{ id: 'F7AAAAAAAA1', title: 'Fav one', dur: 600, ts: Date.now() - 30000 }] }));
      localStorage.setItem('vp-chans.v1', JSON.stringify([{ n: 'Chan One', u: 'https://www.youtube.com/@chanone' }]));
      localStorage.setItem('vp-chanspeed.v1', JSON.stringify({ 'https://www.youtube.com/@chanone': 1.5 }));
      localStorage.setItem('vp-rate.v1', JSON.stringify({ F7AAAAAAAA1: 4 }));
    } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(1600);
  const [download] = await Promise.all([p.waitForEvent('download', { timeout: 25000 }), p.click('#libExport')]);
  const file = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.deepEqual(file.channels, [{ n: 'Chan One', u: 'https://www.youtube.com/@chanone' }], 'the channel list is in the file: ' + JSON.stringify(file.channels));
  assert.equal(file.chanSpeeds['https://www.youtube.com/@chanone'], 1.5, 'the channel speed is in the file: ' + JSON.stringify(file.chanSpeeds));
  assert.equal(file.ratings.F7AAAAAAAA1, 4, 'the star rating is in the file: ' + JSON.stringify(file.ratings));
  const msg = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  assert.match(msg, /Channels included: 1/, 'and the line counts the channel: ' + msg);
  assert.match(msg, /Ratings included: 1/, 'and the rating: ' + msg);
  assert.deepEqual(errors, []);
  console.log('PASS channels, channel speeds and ratings are in the backup');
}).catch(error => { console.error(error); process.exitCode = 1; });
