// Guard (round pending): the key a removal note names must undo in the window right after a reload.
// The note says "Still undoable after the reload - press Alt+Z to undo", but the offer that makes the key work is raised
// 2.6 s after DOMContentLoaded, so a person who presses straight after the reload gets silence.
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
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], hist: [],
      queue: [{ id: 'AAAAAAAAAAA', title: 'Alpha video', dur: 600 }, { id: 'BBBBBBBBBBB', title: 'Bravo video', dur: 600 },
              { id: 'CCCCCCCCCCC', title: 'Charlie video', dur: 600 }, { id: 'DDDDDDDDDDD', title: 'Delta video', dur: 600 }] }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed'); await ctx.route('**youtube.com/**', dead); await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage(); await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(500);
  const state = () => p.evaluate(() => { const sp = document.querySelector('#vpToast .vp-toast-text3391');
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { queue: (lib.queue || []).map((x) => x.id.slice(0, 3)).join(','), note: sp ? (sp.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 60) : '' }; });
  const removed = await p.evaluate(() => { const row = document.querySelector('#queueList > li');
    const b = row && Array.from(row.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Remove');
    if (!b) return 'no chip'; b.click(); return 'clicked'; });
  await p.waitForTimeout(1200);
  const beforeReload = await state();
  await p.reload({ waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  // press as soon as the app is up: that is the moment a person who just read the note would press
  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(1500);
  const after = await state();
  const ok = after.queue === 'AAA,BBB,CCC,DDD';
  console.log('remove chip: ' + removed);
  console.log('before reload ' + JSON.stringify(beforeReload));
  console.log('press right after the reload, +1.5s ' + JSON.stringify(after));
  console.log(ok ? 'GREEN: the key undid the removal in the window right after the reload'
                 : 'RED: the key did nothing in the window right after the reload - queue "' + after.queue + '", note "' + after.note + '"');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(ok ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });
