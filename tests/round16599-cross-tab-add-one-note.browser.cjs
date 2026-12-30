// Round NNNNN (w29): two tabs adding the same video in the same instant - one row, one "Added", one "Already".
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));
const ADDED = 'Added 1 video to the queue.';
const ALREADY = 'Already in the queue - nothing new was added.';
const fail = (m) => { console.error('FAIL ' + m); process.exitCode = 1; };
(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const ctx = p.context();
    const b = await ctx.newPage();
    const seed = async () => {
      await p.evaluate(() => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'favrow00001', title: 'fav one', ts: Date.now(), t: 0, dur: 600, done: false }], later: [], hist: [], qcur: 0 }));
      });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1400);
      await b.goto(p.url(), { waitUntil: 'domcontentloaded' });
      await b.waitForTimeout(1400);
      for (const pg of [p, b]) {
        await pg.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
        await pg.evaluate(() => { const c = document.getElementById('vpToastClose'); if (c) c.click(); });
      }
      await p.waitForTimeout(300);
    };
    const note = (pg) => pg.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/[\u200b]/g, '').trim());
    const add = (pg) => pg.evaluate(() => { const r = Array.from(document.querySelectorAll('.lib-item')).find(x => x.dataset.vid === 'favrow00001'); if (!r) return 'no-row'; const btn = Array.from(r.querySelectorAll('button')).find(x => (x.getAttribute('aria-label') || '').indexOf('Add to queue') === 0); if (!btn) return 'no-chip'; btn.click(); return 'clicked'; });
    const queueLen = (pg) => pg.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);

    // the accept case: one tab alone still says "Added 1 video to the queue."
    await seed();
    await add(p);
    await p.waitForTimeout(900);
    if ((await note(p)) !== ADDED) fail('a single add in one tab said "' + (await note(p)) + '" instead of "' + ADDED + '"');
    if ((await queueLen(p)) !== 1) fail('a single add left ' + (await queueLen(p)) + ' rows in the queue');

    // the defect: both tabs add the same video at the same instant
    await seed();
    await Promise.all([add(p), add(b)]);
    await p.waitForTimeout(1100);
    const rows = await queueLen(p);
    const na = await note(p), nb = await note(b);
    if (rows !== 1) fail('two simultaneous adds left ' + rows + ' rows in the queue');
    const both = [na, nb];
    const added = both.filter(x => x === ADDED).length;
    const already = both.filter(x => x === ALREADY).length;
    if (added !== 1 || already !== 1) fail('two simultaneous adds said "' + na + '" and "' + nb + '" - one tab must say "' + ADDED + '" and the other "' + ALREADY + '"');
    console.log('ok ' + JSON.stringify({ rows, na, nb }));
  });
})().catch(e => { console.error('ERR ' + (e && e.stack || e)); process.exit(1); });
