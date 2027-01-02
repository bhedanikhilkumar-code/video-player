// Round 12604 (worker 5, tap floor): a chip is 44 wide on a finger, like the app's own move chips already are.
//
// The app's chip floor set min-height 44 under (hover:none) and (pointer:coarse) and left the width to the text, so icon-only
// chips - the rotation and grid chips, the speed and BPM steps, the plain numeric chips - measured 36 to 43 wide. Measured on a
// 390x844 touch screen with the sections open: 23 chips under 44 in width, and a thumb that misses by 4px lands on the
// neighbour. The app contradicts itself here: it already sets min-width 44 for the queue's move chips under exactly this query.
//
// The guard surveys every visible control in the app, not a sample, and names what is short. It holds the chips at 44x44 and
// prints the short controls that are NOT chips as a finding - the calendar's day cells are 30 of those and they are a different
// family with a different fix, so they are reported rather than silently folded into this round.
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

  const open = async (w, h, coarse) => {
    const opts = { viewport: { width: w, height: h }, serviceWorkers: 'block' };
    if (coarse) { opts.hasTouch = true; opts.isMobile = true; }
    const ctx = await br.newContext(opts);
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra', dur: 30 }, { id: 'bbbbbbbbbbb', title: 'Apple', dur: 60 }], favs: [{ id: 'ccccccccccc', title: 'Mango', dur: 90 }], later: [], hist: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false;
      if (window.vpExpandSection) { window.vpExpandSection('library'); window.vpExpandSection('player'); }
      const d = document.getElementById('scBox'); if (d) d.open = true; });
    await p.waitForTimeout(700);
    return { ctx, p };
  };
  const survey = (p) => p.evaluate(() => {
    const shown = (e) => { let n = e; while (n && n.nodeType === 1) { const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false; n = n.parentElement; } return true; };
    const chips = [], others = []; let n = 0;
    for (const e of document.querySelectorAll('button,[role=button]')) {
      const b = e.getBoundingClientRect(); if (!b.width || !b.height) continue;
      if (!shown(e)) continue;
      n++;
      if (b.width >= 44 && b.height >= 44) continue;
      const rec = { id: e.id || (e.className || '').toString().slice(0, 24), w: Math.round(b.width), h: Math.round(b.height) };
      if (e.classList.contains('chip')) chips.push(rec); else others.push(rec);
    }
    const sw = document.documentElement.scrollWidth, cw = document.documentElement.clientWidth;
    return { n, chips, others, sideways: sw > cw + 1 };
  });

  try {
    const a = await open(390, 844, true);
    assert.equal(await a.p.evaluate(() => matchMedia('(pointer:coarse)').matches), true, 'the harness really is a coarse pointer');
    const s = await survey(a.p);
    assert.ok(s.n > 500, 'the survey sees the app\'s controls, it found ' + s.n);
    assert.deepEqual(s.chips, [], 'every chip is at least 44x44 on a finger: ' + JSON.stringify(s.chips.slice(0, 8)));
    assert.equal(s.sideways, false, 'and no chip pushed the page sideways');
    console.log('finding: ' + s.others.length + ' short controls that are not chips - ' + JSON.stringify(s.others.slice(0, 6)));

    // three chips still do their job after the widening
    const sort = a.p.locator('#sortLenQueueBtn');
    await sort.scrollIntoViewIfNeeded(); await sort.click(); await a.p.waitForTimeout(700);
    // Round 17389 (w13): this read #libSayNear, an element that is not on the page any more, and the `|| true` on the
    // assert below hid that: measured, the sort's answer goes to the toast ("Queue sorted: shortest first - tap Undo to
    // put it back.") and #libSayNear does not exist. The answer is read from where the app puts it.
    const say = await a.p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim() : ''; });
    assert.match(say, /Queue sorted/i, 'the sort chip answered: ' + JSON.stringify(say));
    const copy = a.p.locator('#scCopyBtn');
    await a.p.evaluate(() => { const d = document.getElementById('scBox'); if (d) d.open = true; });
    await copy.scrollIntoViewIfNeeded(); await copy.click(); await a.p.waitForTimeout(600);
    const copied = await a.p.evaluate(() => (document.getElementById('scCopyMsg').textContent || '').trim());
    assert.match(copied, /Copied/, 'the copy chip still copies after the widening: "' + copied + '"');
    const dedupe = a.p.locator('#dedupeQueueBtn');
    await dedupe.scrollIntoViewIfNeeded(); await dedupe.click(); await a.p.waitForTimeout(600);
    const dedupeSay = await a.p.evaluate(() => { const e = document.getElementById('libSayNear'); return e ? (e.textContent || '').trim() : ''; });
    assert.ok(dedupeSay.length > 0, 'the dedupe chip answered after the widening: "' + dedupeSay + '"');
    await a.ctx.close();

    // a mouse keeps the compact chip, and the narrowest phone does not scroll sideways
    const b = await open(390, 844, false);
    const h = await b.p.evaluate(() => { const e = document.querySelector('.chip.rot-chip') || document.querySelector('.chip'); return e ? Math.round(e.getBoundingClientRect().width) : null; });
    assert.ok(h !== null && h < 44, 'a mouse keeps the compact chip width, the first chip is ' + h);
    await b.ctx.close();
    const c = await open(320, 568, true);
    const s2 = await survey(c.p);
    assert.deepEqual(s2.chips, [], 'and at 320 no chip is under 44 either: ' + JSON.stringify(s2.chips.slice(0, 6)));
    assert.equal(s2.sideways, false, 'and 320 does not scroll sideways with the wider chips');
    await c.ctx.close();

    // the app's own bigger-target setting keeps working, and the mini dock is not pushed into a sideways scroll by wider chips
    const d = await open(320, 568, true);
    await d.p.evaluate(() => { document.documentElement.classList.add('big-tap'); });
    await d.p.waitForTimeout(400);
    const s3 = await survey(d.p);
    assert.deepEqual(s3.chips, [], 'the bigger-target setting still leaves no chip short: ' + JSON.stringify(s3.chips.slice(0, 6)));
    const mini = await d.p.evaluate(() => {
      const dock = document.getElementById('playerDock'); dock.classList.add('is-mini');
      const row = document.getElementById('miniTools');
      const out = { rowOverflow: row ? row.scrollWidth > row.clientWidth + 1 : false,
                    sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
      dock.classList.remove('is-mini'); document.documentElement.classList.remove('big-tap');
      return out;
    });
    assert.equal(mini.rowOverflow, false, 'the mini dock row does not overflow with the wider chips');
    assert.equal(mini.sideways, false, 'and the page does not scroll sideways in mini mode at 320');
    await d.ctx.close();

    console.log('ok: every chip 44x44 or more on a finger at 390 and 320, a mouse unchanged, three chips still work, big-tap and the mini dock unaffected');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
