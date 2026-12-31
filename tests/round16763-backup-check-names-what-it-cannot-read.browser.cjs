// Round ROUND (w29): Check a backup names a section it could not read instead of calling the file good.
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));
const fail = (m) => { console.error('FAIL ' + m); process.exitCode = 1; };
const row = (id) => ({ id, title: id, ts: 1798660000000, t: 0, dur: 600, done: false });
const good = () => ({
  app: 'hd-video-player', version: 2, exportedAt: '2026-12-31T02:00:00.000Z',
  queue: [row('qvid0000001')], favourites: [row('favrow00001')], later: [row('latrow00001')], history: [row('hisrow00001')],
  playlists: [{ name: 'Study', items: [row('plvid000001')] }], settings: { lang: 'en' }
});
(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
    await p.waitForTimeout(400);
    const msg = () => p.evaluate(() => { const e = document.getElementById('libBackupMsg'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
    const check = async (obj) => {
      await p.evaluate(() => { const e = document.getElementById('libBackupMsg'); if (e) e.textContent = ''; });
      await p.setInputFiles('#libCheckFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(typeof obj === 'string' ? obj : JSON.stringify(obj)) });
      await p.waitForTimeout(900);
      return msg();
    };
    const okText = await check(good());
    if (!/Looks good/i.test(okText)) fail('a good backup was not called good: ' + okText);
    for (const label of ['Queue', 'Favourites', 'Watch later', 'History', 'Playlists']) {
      if (!new RegExp(label + '\\s+1').test(okText)) fail('a good backup did not name ' + label + ' with its count: ' + okText);
    }
    const badQueue = good(); badQueue.queue = 'not a list';
    const badQueueText = await check(badQueue);
    if (/Looks good/i.test(badQueueText)) fail('a backup whose queue is not a list was still called good: ' + badQueueText);
    if (!/Could not be read/i.test(badQueueText) || !/Queue/.test(badQueueText)) fail('the damaged queue was not named: ' + badQueueText);
    const badMoments = good(); badMoments.moments = ['not', 'a', 'map'];
    const badMomentsText = await check(badMoments);
    if (/Looks good/i.test(badMomentsText)) fail('a backup whose moments are not a map was still called good: ' + badMomentsText);
    if (!/Moments/.test(badMomentsText)) fail('the damaged moments were not named: ' + badMomentsText);
    const junk = await check('{"app":"hd-video-player","queue":[{"id":"abc');
    if (!/could not be read/i.test(junk)) fail('a truncated file was not refused: ' + junk);
    console.log('ok ' + JSON.stringify({ ok: okText.slice(0, 90), badQueue: badQueueText.slice(0, 110), badMoments: badMomentsText.slice(0, 90) }));
  });
})().catch(e => { console.error('ERR ' + (e && e.stack || e)); process.exit(1); });
