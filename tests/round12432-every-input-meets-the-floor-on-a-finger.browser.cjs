// Round 12432 (worker 5, tap floor): on a finger, every input honours the 44px the chips already honour.
//
// The app's chip floor is 44px under (hover:none) and (pointer:coarse); its input floor was 40 (round 336 fix 2), so a text box
// or select sharing a row with a chip stood 4px shorter and a thumb had 40px to hit. Round 12417 raised one input - the queue
// filter - by id, which made it the odd one out among ~130. The floor rule is lifted now, so this guard holds the class, not
// one control: no visible text box or select is under 44 on a finger, three representative ones still take typing, and a mouse
// keeps the compact 40px floor.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  const open = async (coarse) => {
    const opts = { viewport: { width: 390, height: 844 }, serviceWorkers: 'block' };
    if (coarse) { opts.hasTouch = true; opts.isMobile = true; }
    const ctx = await br.newContext(opts);
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra', dur: 30 }, { id: 'bbbbbbbbbbb', title: 'Apple', dur: 60 }], favs: [], later: [], hist: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false;
      if (window.vpExpandSection) { window.vpExpandSection('library'); window.vpExpandSection('player'); } });
    await p.waitForTimeout(500);
    return { ctx, p };
  };
  const survey = (p) => p.evaluate(() => {
    const out = [];
    for (const e of document.querySelectorAll('input,select')) {
      const t = (e.type || e.tagName).toLowerCase();
      if (['checkbox', 'radio', 'range', 'file', 'color', 'hidden'].includes(t)) continue;
      const r = e.getBoundingClientRect(); if (!r.height) continue;
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') continue;
      out.push({ id: e.id || e.className, h: Math.round(r.height), type: t });
    }
    return out;
  });

  try {
    const a = await open(true);
    assert.equal(await a.p.evaluate(() => matchMedia('(pointer:coarse)').matches), true, 'the harness really is a coarse pointer');
    const list = await survey(a.p);
    assert.ok(list.length > 20, 'the survey sees the app\'s inputs, it found ' + list.length);
    const short = list.filter((x) => x.h < 44);
    assert.deepEqual(short, [], 'no visible text box or select is under 44 px on a finger: ' + JSON.stringify(short.slice(0, 6)));

    // three representative boxes still take typing
    const box = a.p.locator('#qFilter297');
    await box.scrollIntoViewIfNeeded(); await box.fill('apple'); await a.p.waitForTimeout(600);
    const rows = await a.p.evaluate(() => [...document.querySelectorAll('#queueList .lib-item')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-vid')));
    assert.deepEqual(rows, ['bbbbbbbbbbb'], 'the queue filter still filters after the lift: ' + JSON.stringify(rows));
    await box.fill('');           // clear the queue filter first, so the library search counts the whole library
    await a.p.waitForTimeout(400);
    const lib = a.p.locator('#libSearch');
    await lib.scrollIntoViewIfNeeded(); await lib.fill('zebra'); await a.p.waitForTimeout(600);
    assert.match(await a.p.evaluate(() => (document.getElementById('libSearchMsg').textContent || '').trim()), /Showing \d+ of/,
      'the library search still finds what it is given');
    const sc = a.p.locator('#scFind');
    await a.p.evaluate(() => { const d = document.getElementById('scBox'); if (d) d.open = true; });
    await sc.scrollIntoViewIfNeeded(); await sc.fill('queue'); await a.p.waitForTimeout(600);
    const scRows = await a.p.evaluate(() => [...document.querySelectorAll('#scBox [id^=sc]')].filter((e) => /^sc\d+$/.test(e.id) && e.getClientRects().length).length);
    assert.ok(scRows > 0, 'the shortcut finder still filters after the lift, it left ' + scRows + ' rows');
    await a.ctx.close();

    const b = await open(false);
    assert.equal(await b.p.evaluate(() => matchMedia('(pointer:coarse)').matches), false, 'the second harness really is a fine pointer');
    const list2 = await survey(b.p);
    const forty = list2.filter((x) => x.h === 40).length;
    assert.ok(forty > 20, 'a mouse keeps the compact 40 px floor, ' + forty + ' of ' + list2.length + ' inputs are 40');
    assert.equal(list2.filter((x) => x.id === 'qFilter297')[0].h, 40, 'and the queue filter is 40 again with a mouse, not the odd one out');
    assert.equal(list2.filter((x) => x.id === 'wordIn271')[0].h, 40, 'and the word-in pill, whose inline height this round removed, takes the floor like every other box: 40 with a mouse');
    await b.ctx.close();

    console.log('ok: ' + list.length + ' inputs at 44+ on a finger, ' + forty + ' at 40 with a mouse, three still filter');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
