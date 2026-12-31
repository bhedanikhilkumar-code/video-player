// Round NNNNN (w29): the unwatched badge says its minutes are a total, and the rating line names its scope.
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));
const fail = (m) => { console.error('FAIL ' + m); process.exitCode = 1; };
const row = (id, t, dur) => ({ id, title: id, ts: Date.now(), t, dur: dur || 600, done: false });
(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (lib) => {
      await p.evaluate((l) => {
        localStorage.clear(); localStorage.setItem('vp-tour.v1','1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
        localStorage.setItem('vp-library.v1', JSON.stringify(l));
      }, lib);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1500);
      await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
      await p.waitForTimeout(300);
    };
    const badge = () => p.evaluate(() => ((document.getElementById('unwLater280') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    for (const t of [0, 300, 590]) {
      await seed({ queue: [], favs: [], later: [row('latrow00001', t)], hist: [], qcur: 0 });
      const b = await badge();
      if (!/total/i.test(b)) fail('with t=' + t + ' the Watch later badge reads "' + b + '" and does not say the minutes are a total');
    }
    await seed({ queue: [row('qvid0000001', 0), row('qvid0000002', 0)], favs: [row('favrow00001', 0)], later: [row('latrow00001', 0), row('latrow00002', 0)], hist: [row('hisrow00001', 600, 600)], qcur: 0 });
    const rb = await p.evaluate(() => ((document.getElementById('rbCount') || {}).textContent || '').replace(/\s+/g, ' ').trim());
    if (!/history and favourites/i.test(rb)) fail('the rating line reads "' + rb + '" and does not name the lists it counts');
    console.log('ok ' + JSON.stringify({ badge: await badge(), rb }));
  });
})().catch(e => { console.error('ERR ' + (e && e.stack || e)); process.exit(1); });
