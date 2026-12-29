// Guard (round 15364): the sentence a refused second removal leaves must name the wait, not promise an instant press.
// The arm is deliberate (rounds 14416/14450): a press within 900 ms of a removal, with the pointer not moved, does nothing
// so the neighbour that slid under the finger is not taken. The sentence said "press again to take the next one", and
// pressing again in that window was refused again - measured: refused at 0.24 s and 0.36 s, worked at about 1.1 s.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');
const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
function serve() { return new Promise((res, rej) => { const s = http.createServer((q, r) => { try {
  const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'; const f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
  const ext = path.extname(f); r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream'); r.end(fs.readFileSync(f));
} catch (e) { r.statusCode = 500; r.end('err'); } }); s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s)); }); }
(async () => {
  const srv = await serve(); const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1400 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips-off.v1', '1');
    const d = new Date(), t10 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 10, 0, 0).getTime();
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [],
      hist: [{ id: 'AAAAAAAAAAA', title: 'Alpha video', ts: t10, dur: 600 },
             { id: 'BBBBBBBBBBB', title: 'Bravo video', ts: t10 - 1000, dur: 600 },
             { id: 'CCCCCCCCCCC', title: 'Charlie video', ts: t10 - 2000, dur: 600 }] }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed'); await ctx.route('**youtube.com/**', dead); await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage(); await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(700);
  await p.evaluate(() => { const b = document.getElementById('lhHist'); if (b) b.click(); }); await p.waitForTimeout(900);
  const state = () => p.evaluate(() => { const msg = document.getElementById('libListMsg');
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { line: msg ? (msg.innerText || '').replace(/\s+/g, ' ').trim() : '', hist: (lib.hist || []).map((x) => x.id.slice(0, 3)).join(',') }; });
  const press = () => p.evaluate(() => { const row = document.querySelector('#histList > li.lib-item');
    if (!row) return 'no row';
    const b = Array.from(row.querySelectorAll('button')).find((x) => /^Remove:/.test(x.getAttribute('aria-label') || '') || (x.textContent || '').trim() === 'Remove');
    if (!b) return 'no chip'; b.click(); return 'ok'; });
  const p1 = await press(); await p.waitForTimeout(120);
  const first = await state();
  const p2 = await press(); await p.waitForTimeout(150);
  const refused = await state();
  const namesWait = /\bwait\b/i.test(refused.line) && !/press again to take the next one/i.test(refused.line);
  const untouched = refused.hist === 'BBB,CCC';
  console.log('press 1 ' + p1 + ' -> ' + JSON.stringify(first));
  console.log('press 2 ' + p2 + ' -> ' + JSON.stringify(refused));
  console.log(namesWait ? 'GREEN: the refused press is answered with a sentence that names the wait'
                        : 'RED: the refused press is answered with a sentence that promises an instant press - "' + refused.line + '"');
  console.log(untouched ? 'GREEN: the arm still refused the second press (the next row stayed)' : 'RED: the arm let the second press through');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(namesWait && untouched ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });
