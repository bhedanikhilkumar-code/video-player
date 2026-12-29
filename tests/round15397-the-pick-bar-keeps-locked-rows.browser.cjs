// Guard (round 15397): the pick bar is a clean-up, so it must keep locked rows - and say how many it kept.
// Measured on the base: three rows in the queue, the first locked, Pick all, Remove picked -> the queue went empty.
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
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips-off.v1', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], hist: [], queue: [
      { id: 'AAAAAAAAAAA', title: 'Alpha video', dur: 600, pin: true },
      { id: 'BBBBBBBBBBB', title: 'Bravo video', dur: 600 },
      { id: 'CCCCCCCCCCC', title: 'Charlie video', dur: 600 }] }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed'); await ctx.route('**youtube.com/**', dead); await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage(); await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(800);
  const state = () => p.evaluate(() => { const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const t = document.querySelector('#vpToast .vp-toast-text3391');
    return { queue: (lib.queue || []).map((x) => x.id.slice(0, 3) + (x.pin ? '*' : '')).join(','),
      note: t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : '' }; });
  await p.evaluate(() => { const b = document.getElementById('qPickBtn'); if (b) b.click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => { const b = document.getElementById('qPickAllBtn'); if (b) b.click(); }); await p.waitForTimeout(300);
  const before = await state();
  await p.evaluate(() => { const b = document.getElementById('qPickRemoveBtn'); if (b) b.click(); }); await p.waitForTimeout(900);
  const after = await state();
  const lockedKept = after.queue === 'AAA*';
  const saysKept = /pinned video was kept|pinned videos were kept/i.test(after.note);
  console.log('before ' + JSON.stringify(before));
  console.log('after  ' + JSON.stringify(after));
  console.log(lockedKept ? 'GREEN: the locked row stayed' : 'RED: the locked row went with the rest - queue "' + after.queue + '"');
  console.log(saysKept ? 'GREEN: the note says what it kept' : 'RED: the note does not say what it kept');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(lockedKept && saysKept ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });
