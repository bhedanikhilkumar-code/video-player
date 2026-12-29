// Guard: the captions chip tells the truth about the file that is open. A device file with no captions must not leave the
// chip saying "CC off" as an enabled toggle; it says there are no captions and marks itself disabled.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.env.ROOT || process.cwd();
const fail = (m) => { console.log('FAIL ' + m); process.exitCode = 1; };
(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
    const read = () => p.evaluate(() => { const b = document.getElementById('ccBtn'); const v = document.getElementById('lpVideo');
      return { txt: b ? b.textContent.trim() : null, pressed: b ? b.getAttribute('aria-pressed') : null,
        disabled: b ? b.getAttribute('aria-disabled') : null,
        tracks: v && v.textTracks ? v.textTracks.length : null, src: !!(v && v.currentSrc) }; });
    const before = await read();
    await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 30000 });
    await p.waitForTimeout(1500);
    const after = await read();
    console.log('before ' + JSON.stringify(before) + ' after ' + JSON.stringify(after));
    if (!after.src) { fail('no device file is open'); return; }
    if (after.tracks !== 0) { fail('the fixture carries ' + after.tracks + ' text tracks, so the no-caption case is not what is measured'); return; }
    if (after.txt === 'CC off' && after.disabled !== 'true') { fail('the chip still offers an enabled "CC off" toggle over a file with no captions: ' + JSON.stringify(after)); return; }
    if (after.txt !== 'No captions' || after.disabled !== 'true') { fail('the chip does not say the file has no captions: ' + JSON.stringify(after)); return; }
    console.log('PASS the captions chip reads the file that is open');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { fail('threw: ' + (e && e.message)); });
