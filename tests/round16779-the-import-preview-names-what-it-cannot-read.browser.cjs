// Round ROUND (w29): the import preview names a list it cannot read instead of dropping it from the dialog.
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));
const fail = (m) => { console.error('FAIL ' + m); process.exitCode = 1; };
const row = (id) => ({ id, title: id, ts: 1798660000000, t: 0, dur: 600, done: false });
const backup = () => ({
  app: 'hd-video-player', version: 2, exportedAt: '2026-12-31T02:00:00.000Z',
  queue: [row('qvid0000001')], favourites: [row('favrow00001')], later: [row('latrow00001')], history: [row('hisrow00001')],
  playlists: [{ name: 'Study', items: [row('plvid000001')] }], settings: { lang: 'en' }
});
(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.evaluate(() => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], qcur: 0 }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1700);
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
    await p.waitForTimeout(300);
    const dialog = () => p.evaluate(() => {
      const vis = (e) => !!e && (e.offsetParent !== null || e.getClientRects().length > 0);
      const d = [...document.querySelectorAll('[role=dialog], dialog[open]')].filter(vis)[0];
      return d ? (d.textContent || '').replace(/\s+/g, ' ').trim() : '';
    });
    const dismiss = async () => {
      await p.evaluate(() => {
        const vis = (e) => !!e && (e.offsetParent !== null || e.getClientRects().length > 0);
        const d = [...document.querySelectorAll('[role=dialog], dialog[open]')].filter(vis)[0];
        if (!d) return;
        const b = [...d.querySelectorAll('button')].find(x => /cancel/i.test(x.textContent || ''));
        if (b) b.click();
      });
      await p.waitForTimeout(700);
    };
    const open = async (obj) => {
      await p.setInputFiles('#libImportFile', { name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)) });
      await p.waitForTimeout(1200);
      return dialog();
    };
    const goodText = await open(backup());
    if (!/Queue \+1/.test(goodText)) fail('a good backup no longer lists its queue in the preview: ' + goodText);
    if (/Could not be read/i.test(goodText)) fail('a good backup was called unreadable in the preview: ' + goodText);
    await dismiss();
    const bad = backup(); bad.queue = 'not a list';
    const badText = await open(bad);
    if (!/Could not be read from this file/i.test(badText)) fail('the preview did not name the unreadable list: ' + badText);
    if (!/Queue/.test(badText)) fail('the preview named no list for the damaged queue: ' + badText);
    console.log('ok ' + JSON.stringify({ good: goodText.slice(0, 90), bad: badText.slice(0, 130) }));
  });
})().catch(e => { console.error('ERR ' + (e && e.stack || e)); process.exit(1); });
