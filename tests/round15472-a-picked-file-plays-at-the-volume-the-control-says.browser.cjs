// GUARD-BUDGET: 120 s - two boots (the second after a reload) with a picked file; measured ~25 s on this box 2026-12-28
// Round w30 (local player volume): a picked file plays at the volume the control says, from the first sound.
//
// Measured on main: the slider and its label say 80%, #lpVideo.volume is 1 - before playing and after playing. Only touching
// the slider applies it (ArrowDown: 79 and 0.79). The control is written from prefs.volume at boot; the picked-file player
// never reads it, so a person who turned the volume down hears the file at full volume while the control says 80%.
//
// The guard holds three things: the file's volume equals the control's value when the file is opened, moving the control moves
// the file's volume, and after a reload the same file again starts at the control's value. It also pins the control's
// accessible name (a <label for="vol">), so the repair cannot quietly take that away.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', async (route) => { const u = route.request().url(); if (u.startsWith(origin)) return route.continue(); return route.abort(); });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    const boot = async () => { await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); await p.waitForTimeout(1000); };
    const pick = async () => {
      await p.setInputFiles('#lpFile', path.join(root, 'tests/fixtures/w17-two-seconds.mp4'));
      await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState > 0; }, null, { timeout: 30000 });
      await p.waitForTimeout(900);
    };
    const read = () => p.evaluate(() => { const v = document.getElementById('lpVideo'); const el = document.getElementById('vol');
      const lab = document.querySelector('label[for="vol"]');
      return { slider: el ? Number(el.value) : null, volume: v ? Math.round(v.volume * 100) / 100 : null,
        labelled: !!lab, labelText: lab ? (lab.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24) : null }; });

    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await boot();
    await pick();
    const a = await read();
    console.log('opened ' + JSON.stringify(a));
    assert.ok(a.slider !== null && a.volume !== null, 'the control and the file are both there: ' + JSON.stringify(a));
    assert.ok(Math.abs(a.slider / 100 - a.volume) <= 0.02, 'the file plays at the volume the control says: ' + JSON.stringify(a));

    // moving the control still moves the file
    await p.evaluate(() => { const el = document.getElementById('vol'); el.focus(); });
    await p.keyboard.press('ArrowDown');
    await p.waitForTimeout(500);
    const b = await read();
    console.log('after ArrowDown ' + JSON.stringify(b));
    assert.ok(Math.abs(b.slider / 100 - b.volume) <= 0.02, 'moving the control moves the file: ' + JSON.stringify(b));
    assert.ok(b.slider < a.slider, 'the control really moved: ' + JSON.stringify(b));

    // after a reload the same file starts at the control's value again
    await p.reload({ waitUntil: 'domcontentloaded' });
    await boot();
    await pick();
    const c = await read();
    console.log('after reload ' + JSON.stringify(c));
    assert.ok(Math.abs(c.slider / 100 - c.volume) <= 0.02, 'after a reload the file starts at the control: ' + JSON.stringify(c));
    assert.equal(c.labelled, true, 'the control keeps its accessible name: ' + JSON.stringify(c));
    console.log('PASS a picked file plays at the volume the control says');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
