// Round 14202 (w9-notes): the recently removed bin keeps the three promises it makes, and this pins them.
//
// Nothing drove the bin's promises before this: the panel says "Videos you take out of Favourites or Watch later wait here
// for 30 days", a row says how many days it has left, and Restore says it puts the video back "on top of the list they came
// from". Measured on 2026-12-25 before the guard existed: a 31-day-old entry is dropped at load with its own line, a
// 29-day-old one survives saying "1 day left", Restore lands a favourites removal in favs and not in later, and the button's
// count equals the rows it lists (20 of 21 with the oldest gone, beside the cap sentence).
//
// Three phases, each on its own page: the drop and the countdown, the restore, and the cap. The bin is written by the app
// newest-first (unshift + slice(0, 20)), so a seed is built in that order too - an oldest-first seed reads as if the app
// dropped the newest row, which is my measurement mistake, not the app's.
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), path = require('path');
const root = path.resolve(__dirname, '..');
const DAY = 86400000;
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
const ids = i => 'binA00000' + String(i).padStart(2, '0');
(async () => {
  await new Promise(r => server.listen(8489, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const problems = [];
  async function boot(seed) {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await c.addInitScript(seed);
    const p = await c.newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8489/?cb=r14202' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true);
    await p.waitForTimeout(1200);
    await p.click('#binBtn');
    await p.waitForTimeout(400);
    return { c, p, errs };
  }
  const readPanel = p => p.evaluate(() => {
    const l = document.getElementById('binList');
    const t = id => { const e = document.getElementById(id); return e ? (e.textContent || '').trim() : null; };
    const rows = l ? [...l.querySelectorAll('li,[class*=row]')].map(e => (e.textContent || '').trim().slice(0, 90)) : [];
    return { button: (document.getElementById('binBtn') || {}).textContent.trim(), keep: t('binKeep13060'), cap: t('binCap7363'), drop: t('binDropped9431'), rows };
  });
  try {
    // phase 1: the 30-day rule and the countdown it prints
    const p1 = await boot(() => {
      const now = Date.now(), DAY = 86400000;
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [], queue: [] }));
      localStorage.setItem('vp-bin.v1', JSON.stringify([
        { item: { id: 'binA0000001', title: 'From favourites', dur: 60 }, list: 'favs', at: now - 1000 },
        { item: { id: 'binA0000002', title: 'From watch later', dur: 60 }, list: 'later', at: now - 2000 },
        { item: { id: 'binA0000003', title: 'Aged 29 days', dur: 60 }, list: 'favs', at: now - 29 * DAY },
        { item: { id: 'binA0000004', title: 'Aged 31 days', dur: 60 }, list: 'favs', at: now - 31 * DAY }
      ]));
    });
    const a = await readPanel(p1.p);
    console.log('phase 1 button: ' + JSON.stringify(a.button));
    console.log('phase 1 keep: ' + JSON.stringify(a.keep));
    console.log('phase 1 drop: ' + JSON.stringify(a.drop));
    console.log('phase 1 rows: ' + JSON.stringify(a.rows));
    if (!/\(3\)$/.test(a.button)) problems.push('30 days: the button reads ' + JSON.stringify(a.button) + ' after a 31-day row should have been dropped');
    if (!a.drop || !/keeps 30 days/.test(a.drop)) problems.push('30 days: no line saying the aged row was dropped (read ' + JSON.stringify(a.drop) + ')');
    if (!a.keep || !/wait here for 30 days/.test(a.keep)) problems.push('30 days: the panel does not name the window (read ' + JSON.stringify(a.keep) + ')');
    if (a.rows.some(r => /Aged 31 days/.test(r))) problems.push('30 days: the 31-day-old row is still listed');
    if (!a.rows.some(r => /Aged 29 days/.test(r) && /1 day left/.test(r))) problems.push('30 days: the 29-day-old row is missing or does not say how long it has left');
    if (!a.rows.some(r => /From favourites/.test(r) && /30 days left/.test(r))) problems.push('30 days: a removal made today does not say 30 days left');
    if (p1.errs.length) problems.push('page errors ' + JSON.stringify(p1.errs.slice(0, 2)));

    // phase 2: Restore puts it back in the list it came from, and not in the other one
    const restored = await p1.p.evaluate(() => {
      const l = document.getElementById('binList');
      if (!l) return 'no list';
      const row = [...l.querySelectorAll('li,[class*=row]')].find(e => /From favourites/.test(e.textContent || ''));
      const btn = row && row.querySelector('button');
      if (!btn) return 'no restore button on the favourites row';
      btn.click();
      return 'clicked';
    });
    await p1.p.waitForTimeout(700);
    const state = await p1.p.evaluate(() => ({
      lib: JSON.parse(localStorage.getItem('vp-library.v1') || 'null'),
      bin: JSON.parse(localStorage.getItem('vp-bin.v1') || 'null')
    }));
    console.log('phase 2 restore: ' + restored + ' | favs ' + JSON.stringify((state.lib && state.lib.favs || []).map(x => x.id)) + ' | later ' + JSON.stringify((state.lib && state.lib.later || []).map(x => x.id)));
    if (restored !== 'clicked') problems.push('restore: ' + restored);
    if (!(state.lib && (state.lib.favs || []).some(x => x.id === 'binA0000001'))) problems.push('restore: a favourites removal did not come back into favs');
    if (state.lib && (state.lib.later || []).some(x => x.id === 'binA0000001')) problems.push('restore: a favourites removal was put into Watch later instead');
    if (state.bin && state.bin.some(x => x.item && x.item.id === 'binA0000001')) problems.push('restore: the row stayed in the bin after it came back');
    await p1.c.close();

    // phase 3: the cap, and the count against the rows
    const p3 = await boot(() => {
      const now = Date.now(), items = [];
      for (let i = 0; i < 21; i++) items.push({ item: { id: 'binA00000' + String(i).padStart(2, '0'), title: 'Removed ' + i, dur: 60 }, list: 'favs', at: now - 1000 * (i + 1) });
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [], queue: [] }));
      localStorage.setItem('vp-bin.v1', JSON.stringify(items));
    });
    const c3 = await readPanel(p3.p);
    console.log('phase 3 button: ' + JSON.stringify(c3.button) + ' rows ' + c3.rows.length + ' cap: ' + JSON.stringify(c3.cap));
    if (!/\(20\)$/.test(c3.button)) problems.push('cap: the button reads ' + JSON.stringify(c3.button) + ' with 21 removals');
    if (c3.rows.length !== 20) problems.push('cap: the panel lists ' + c3.rows.length + ' rows against a count of 20');
    if (c3.rows.some(r => /Removed 20 /.test(r))) problems.push('cap: the oldest removal is still listed');
    if (!c3.rows.some(r => /Removed 0 /.test(r))) problems.push('cap: the newest removal is missing');
    if (!c3.cap || !/keeps the last 20 removals/.test(c3.cap)) problems.push('cap: no line naming the 20-removal cap (read ' + JSON.stringify(c3.cap) + ')');
    if (p3.errs.length) problems.push('page errors ' + JSON.stringify(p3.errs.slice(0, 2)));
    await p3.c.close();
  } finally { await browser.close(); await new Promise(r => server.close(r)); }
  if (problems.length) {
    console.error('Round 14202: FAIL - the bin\'s three promises:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the bin drops a 30-day-old removal with its line, restores into the list it came from, and counts the rows it lists');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
