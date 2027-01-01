// GUARD-BUDGET: 90 s - one boot, one video, two chip presses on this box at 2026-12-27 03:1x.
// Round 14779 (lane queue): the remembered line follows the per-video volume switch.
//
// Measured on the tip (2026-12-27, app-1.BUNDLE): per-video volume on, video open, volume 40 - the line read
// "Remembered for this video: vol 40%". Pressing #pvVolBtn said "Per-video volume off - one volume for every video."
// and the line went on reading "Remembered for this video: vol 40%" right beside it: the switch turned the memory off
// and nothing redrew the line, so the card claimed a remembered volume the app would no longer apply. It stayed wrong
// through a volume change and through two video switches until the memory was turned on again.
//
// The guard presses the app's own chip and reads the line: with the memory off the line must name no volume, and with
// it on again the line must name the volume the slider is on.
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
    const p = await br.newPage({ viewport: { width: 1280, height: 1400 } }); p.setDefaultTimeout(30000);
    const snap = () => p.evaluate(() => {
      const e = document.getElementById('vmemNote');
      const v = document.getElementById('vol');
      const text = e && !e.hidden ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '';
      const m = /vol (\d+)%/.exec(text);
      return { text, named: m ? Number(m[1]) : null, slider: v ? Number(v.value) : null,
        chip: (document.getElementById('pvVolBtn') || {}).getAttribute ? document.getElementById('pvVolBtn').getAttribute('aria-pressed') : null,
        toast: (document.getElementById('vpToast') || {}).textContent || '' };
    });

    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ volume: 80, pvVol: true }));
    });
    await p.goto(origin + '/?v=dQw4w9WgXcQ&g=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const e = document.getElementById('pvVolBtn'); if (e && e.getAttribute('aria-pressed') !== 'true') e.click(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const s = document.getElementById('vol'); s.value = '40'; s.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(800);
    const on = await snap();
    assert.equal(on.named, 40, 'setup: with the memory on the line names the remembered 40%: ' + JSON.stringify(on));

    // memory off through the app's own chip
    await p.evaluate(() => document.getElementById('pvVolBtn').click());
    await p.waitForTimeout(900);
    const off = await snap();
    assert.equal(off.chip, 'false', 'the chip is off: ' + JSON.stringify(off));
    assert.match(off.toast, /Per-video volume off/, 'and says what that means: ' + JSON.stringify(off.toast));
    assert.equal(off.named, null, 'with the memory off the line names no remembered volume: ' + JSON.stringify(off));

    // and back on: the line names the volume the slider is on
    await p.evaluate(() => document.getElementById('pvVolBtn').click());
    await p.waitForTimeout(900);
    const back = await snap();
    assert.equal(back.chip, 'true', 'the chip is on again: ' + JSON.stringify(back));
    assert.equal(back.named, back.slider, 'with the memory on the line names the volume in play: ' + JSON.stringify(back));
    console.log('ok - off ' + JSON.stringify(off.text) + ' | back on ' + JSON.stringify(back.text));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
