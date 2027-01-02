// Guard: a chip that spells its state in its text says the same thing to a screen reader. Every visible chip whose text ends
// in ": on" or ": off" must carry aria-pressed, and the two must agree - so a chip cannot say "off" while announcing a
// pressed toggle, or keep a state in text only.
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
    await p.waitForTimeout(1500);
    await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 30000 });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 3; v.play().catch(() => {}); });
    await p.waitForTimeout(1000);
    const res = await p.evaluate(() => {
      const bad = [], missing = []; let seen = 0;
      for (const b of document.querySelectorAll('button,[role=button]')) {
        if (!b.getClientRects().length) continue;
        const txt = (b.textContent || '').trim();
        const m = /: (on|off)$/i.exec(txt);
        if (!m) continue;
        seen++;
        const word = m[1].toLowerCase(), pressed = b.getAttribute('aria-pressed');
        const id = b.id || ('.' + String(b.className).split(' ')[0]);
        if (pressed === null) { missing.push(id + ' | ' + txt.slice(0, 44)); continue; }
        if ((word === 'on') !== (pressed === 'true')) bad.push(id + ' | ' + txt.slice(0, 44) + ' | aria-pressed=' + pressed);
      }
      return { seen, bad, missing };
    });
    if (res.seen < 20) { fail('only ' + res.seen + ' state chips were on screen, so this sweep proves nothing'); return; }
    console.log('reachable: ' + res.seen + ' chips spell their state in text');
    if (res.missing.length) { fail(res.missing.length + ' state chip(s) keep the state in text only: ' + res.missing.slice(0, 4).join(' ; ')); return; }
    if (res.bad.length) { fail(res.bad.length + ' chip(s) disagree with their aria-pressed: ' + res.bad.slice(0, 4).join(' ; ')); return; }
    console.log('PASS every state chip says the same thing in text and to a screen reader');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { fail('threw: ' + (e && e.message)); });
