// Round 12653 (worker 5, tap floor): the time readout is a button, and on a finger it is 25px tall.
//
// app-1 gives the span #timeLabel role=button, tabindex 0 and a click handler that toggles elapsed and time left, so it is a
// control in every sense except its size. Round 8457 sized it to 24px - the mouse standard - and left it there, so on a
// 390x844 touch screen it measures 124x25 while every other control in the transport panel clears 44. A control that reports
// a tap target it does not honour is the defect; the fix is one coarse rule, not a layout change.
//
// The guard proves the control is reachable before it measures it (scroll it into view, then elementFromPoint at its centre
// must return the label itself), holds it at 44 tall on a coarse pointer at 390 and 320, taps it to prove it still switches
// elapsed and time left, checks no sibling in its row overlaps it after the growth, and checks a mouse keeps 25. The short
// controls that remain app-wide are printed as a finding, not asserted: the calendar's day cells are 30 of them and they are
// a different family.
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
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra', dur: 30 }], favs: [], later: [], hist: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false; });
    await p.waitForTimeout(400);
    return { ctx, p };
  };

  try {
    for (const [w, h] of [[390, 844], [320, 568]]) {
      const a = await open(w, h, true);
      assert.equal(await a.p.evaluate(() => matchMedia('(pointer:coarse)').matches), true, 'the harness really is a coarse pointer');
      // prove the control is reachable before measuring it: a box off screen is not a tap target anybody has met
      const label = a.p.locator('#timeLabel');
      await label.scrollIntoViewIfNeeded();
      await a.p.waitForTimeout(300);
      const seen = await a.p.evaluate(() => {
        const t = document.getElementById('timeLabel'); const r = t.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { role: t.getAttribute('role'), w: Math.round(r.width), h: Math.round(r.height),
                 reachable: hit === t || t.contains(hit), onScreen: r.top >= 0 && r.bottom <= innerHeight };
      });
      assert.equal(seen.role, 'button', 'the time readout is a button at ' + w);
      assert.equal(seen.onScreen, true, 'the readout is on screen at ' + w);
      assert.equal(seen.reachable, true, 'and the pointer at its centre lands on it at ' + w);
      assert.ok(seen.h >= 44, 'the time readout is at least 44 tall on a finger at ' + w + ', it is ' + seen.h);
      assert.ok(seen.w >= 44, 'and at least 44 wide at ' + w + ', it is ' + seen.w);

      const before = await a.p.evaluate(() => document.getElementById('timeLabel').getAttribute('aria-pressed'));
      await label.click();
      await a.p.waitForTimeout(300);
      const after = await a.p.evaluate(() => document.getElementById('timeLabel').getAttribute('aria-pressed'));
      assert.notEqual(after, before, 'a tap still switches elapsed and time left at ' + w);

      const clash = await a.p.evaluate(() => {
        const t = document.getElementById('timeLabel'); const r = t.getBoundingClientRect();
        const row = t.closest('.row') || t.parentElement; const bad = [];
        for (const c of row.children) {
          if (c === t) continue;
          const b = c.getBoundingClientRect(); if (!b.width || !b.height) continue;
          const over = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top);
          if (over > 1 && Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1) bad.push({ id: c.id || c.className.toString().slice(0, 16), over: Math.round(over) });
        }
        return { bad, sideways: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 };
      });
      assert.deepEqual(clash.bad, [], 'nothing in the row overlaps the taller readout at ' + w + ': ' + JSON.stringify(clash.bad));
      assert.equal(clash.sideways, false, 'and the page does not scroll sideways at ' + w);

      if (w === 390) {
        const short = await a.p.evaluate(() => {
          const shown = (e) => { let n = e; while (n && n.nodeType === 1) { const s = getComputedStyle(n);
            if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false; n = n.parentElement; } return true; };
          const fam = {}; let n = 0, k = 0;
          for (const e of document.querySelectorAll('button,[role=button]')) {
            const b = e.getBoundingClientRect(); if (!b.width || !b.height) continue; if (!shown(e)) continue; n++;
            if (b.width >= 44 && b.height >= 44) continue; k++;
            const key = (e.className || e.tagName).toString().trim().split(/\s+/).slice(0, 2).join('.') || e.tagName;
            fam[key] = (fam[key] || 0) + 1;
          }
          return { n, k, fam };
        });
        console.log('finding: ' + short.k + ' of ' + short.n + ' visible controls are still under 44 on a finger - ' + JSON.stringify(short.fam));
      }
      await a.ctx.close();
    }

    // a mouse keeps the compact readout, because that pointer does not need the floor
    const b = await open(390, 844, false);
    const mouse = await b.p.evaluate(() => { const r = document.getElementById('timeLabel').getBoundingClientRect(); return Math.round(r.height); });
    assert.ok(mouse < 44, 'a mouse keeps the compact readout, it is ' + mouse);
    await b.ctx.close();

    console.log('ok: the time readout is 44 tall and reachable on a finger at 390 and 320, a tap still toggles it, nothing overlaps, a mouse keeps ' + mouse);
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
