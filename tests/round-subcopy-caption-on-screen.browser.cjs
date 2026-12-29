// Guard: "Copy caption on screen" copies the line a device-file user actually sees.
// Red on the tip: with a device file and its own subtitle file loaded, the overlay shows the line and the chip says
// "Load a subtitle file first." Green with the fix: the same click copies that line.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.env.ROOT || process.cwd();
const FILE = process.env.LP_FILE || '/tmp/w6-files/long120.mp4';
const SUBS = process.env.LP_SUBS || '/tmp/cues14703.vtt';
const fail = (m) => { console.log('FAIL ' + m); process.exitCode = 1; };
(async () => {
  const srv = http.createServer((q, r) => { try { const p = new URL(q.url, 'http://l').pathname.replace(/^\//, ''); const f = p ? path.join(root, p) : path.join(root, 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(20000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(4000);
    await p.setInputFiles('#lpFile', FILE);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 30000 });
    await p.setInputFiles('#subFile314', SUBS);
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
    await p.waitForTimeout(800);
    const st = await p.evaluate(() => {
      const ov = document.getElementById('subOv314'), btn = document.getElementById('lpSubCopy9412');
      const r = btn ? btn.getBoundingClientRect() : null;
      return { ovText: ov ? (ov.textContent || '').trim() : '', ovVis: !!(ov && !ov.hidden && ov.getClientRects().length),
        btn: !!btn, btnVis: !!(btn && btn.getClientRects().length), btnRect: r ? [Math.round(r.width), Math.round(r.height)] : null };
    });
    if (!st.btn || !st.btnVis || !st.btnRect || st.btnRect[0] < 20) { fail('the chip is not on the user path (visible rect ' + JSON.stringify(st.btnRect) + ')'); return; }
    if (!st.ovVis || !st.ovText) { fail('no caption line on screen to copy (overlay vis=' + st.ovVis + ' text="' + st.ovText + '")'); return; }
    console.log('reachable: overlay shows "' + st.ovText + '", chip rect ' + JSON.stringify(st.btnRect));
    await p.evaluate(() => document.getElementById('lpSubCopy9412').click());
    await p.waitForTimeout(600);
    const toast = await p.evaluate(() => { const t = document.getElementById('vpToast'); return (t && !t.hidden) ? t.textContent.trim() : ''; });
    const clip = await p.evaluate(async () => { try { return await navigator.clipboard.readText(); } catch (e) { return 'ERR ' + e.message; } });
    console.log('toast: ' + JSON.stringify(toast) + ' clipboard: ' + JSON.stringify(clip));
    if (/Load a subtitle file first/i.test(toast)) { fail('the chip says "Load a subtitle file first." while the line "' + st.ovText + '" is on screen'); return; }
    if (clip.trim() !== st.ovText) { fail('the clipboard holds ' + JSON.stringify(clip) + ', not the line on screen ' + JSON.stringify(st.ovText)); return; }
    console.log('PASS the line on screen is the line copied');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { fail('threw: ' + (e && e.message)); });
