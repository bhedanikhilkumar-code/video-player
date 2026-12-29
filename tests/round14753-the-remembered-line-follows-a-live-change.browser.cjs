// GUARD-BUDGET: 90 s - two page loads and one reload on this box in the lane's own runs at 2026-12-27 02:3x.
// Round 14753 (lane queue): the "Remembered for this video" line follows a live change.
//
// Measured on the tip (2026-12-27, app-1.app-1.7884f32611.js): with a video open and per-video volume on, dragging the volume to
// 40% wrote the video's own memory (vp-vmem.v1 held vol 40) and the line stayed hidden; with the line already saying
// "vol 40%", dragging to 20% and turning CC on left it saying "vol 40%" while the store held vol 20 and cc on. The
// app's own redraw of the same line says "CC on - vol 20%", so the words were right and the line was stale: nothing
// redrew it when the memory changed, only a video load or a language switch did.
//
// The guard changes the remembered values through the app's own controls (the volume slider, the CC chip) and reads
// the line each time, then reloads and checks the line still names what the store holds.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  const tries = [process.env.VP_PLAYWRIGHT, 'playwright', '/tmp/gatedeps/node_modules/playwright', '/tmp/vbr-fast/node_modules/playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) {} }
  throw new Error('playwright not found - set VP_PLAYWRIGHT to the playwright package this box has');
})();
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const VID = 'dQw4w9WgXcQ';

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 1280, height: 1400 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);

    const open = async () => {
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.evaluate(() => {
        localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ volume: 80, pvVol: true, cc: false }));
      });
      await p.goto(origin + '/?v=' + 'dQw4w9WgXcQ' + '&g=' + Date.now(), { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
      await p.waitForTimeout(1200);
    };
    const line = () => p.evaluate(() => {
      const e = document.getElementById('vmemNote');
      return e ? { hidden: e.hidden, text: (e.textContent || '').replace(/\s+/g, ' ').trim() } : null;
    });
    const waitLine = (re) => p.waitForFunction((src) => {
      const e = document.getElementById('vmemNote');
      return !!e && !e.hidden && new RegExp(src).test((e.textContent || '').replace(/\s+/g, ' '));
    }, re.source, { timeout: 9000 }).then(() => true).catch(() => false);
    const drag = async (v) => {
      await p.evaluate((v) => { const s = document.getElementById('vol'); s.value = String(v); s.dispatchEvent(new Event('input', { bubbles: true })); }, v);
      await p.waitForTimeout(500);
    };
    const store = () => p.evaluate((id) => {
      const m = JSON.parse(localStorage.getItem('vp-vmem.v1') || '{}');
      return m[id] || null;
    }, VID);

    await open();
    assert.deepEqual(await line(), { hidden: true, text: '' }, 'nothing is remembered yet, so the line is silent');

    // 1. the volume the person picks is remembered for this video, and the line says so at once
    await drag(40);
    assert.equal((await store() || {}).vol, 40, 'the volume is written to the video\'s memory');
    assert.ok(await waitLine(/vol 40%/), 'the line names the remembered volume: ' + JSON.stringify(await line()));

    // 2. a second change on a line that is already showing a value
    await drag(20);
    assert.equal((await store() || {}).vol, 20, 'the second volume is written');
    assert.ok(await waitLine(/vol 20%/), 'the line follows the second change: ' + JSON.stringify(await line()));

    // 3. CC joins the same line, on and off
    await p.evaluate(() => document.getElementById('ccBtn').click());
    await p.waitForTimeout(500);
    assert.equal((await store() || {}).cc, true, 'CC is remembered for this video');
    assert.ok(await waitLine(/CC on/), 'the line says CC on: ' + JSON.stringify(await line()));
    assert.match((await line()).text, /vol 20%/, 'and keeps the volume it already named');
    await p.evaluate(() => document.getElementById('ccBtn').click());
    await p.waitForTimeout(500);
    assert.equal((await store() || {}).cc, false, 'CC off is remembered too');
    const off = await line();
    assert.ok(!/CC on/.test(off.text) && /vol 20%/.test(off.text), 'CC off leaves the line naming only the volume: ' + JSON.stringify(off));

    // 4. after a reload the line still names what the store holds
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    assert.ok(await waitLine(/vol 20%/), 'after the reload the line names the remembered volume: ' + JSON.stringify(await line()));
    const after = await line();
    assert.ok(!/CC on/.test(after.text), 'and not the CC it no longer holds: ' + JSON.stringify(after));
    console.log('ok - line ' + JSON.stringify(after.text));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
