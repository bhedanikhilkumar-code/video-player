// Guard (round 15382): the playlist row's remove chip must take the same 900 ms arm as every other removal chip.
// Measured on the base: three videos in a playlist, two presses 60 ms apart on the first row's chip, and two videos left
// (AAA,BBB,CCC -> CCC) with nothing said - the row that slid up under the finger was taken.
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
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1500 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips-off.v1', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [
      { id: 'AAAAAAAAAAA', title: 'Alpha video', dur: 600 },
      { id: 'BBBBBBBBBBB', title: 'Bravo video', dur: 600 },
      { id: 'CCCCCCCCCCC', title: 'Charlie video', dur: 600 }] }]));
  } catch (e) {} });
  const dead = (r) => r.abort('failed'); await ctx.route('**youtube.com/**', dead); await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage(); await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(700);
  await p.evaluate(() => { const b = document.getElementById('lhPlaylists'); if (b) b.click(); }); await p.waitForTimeout(900);
  const opened = await p.evaluate(() => { const c = document.querySelector('.plv-chip'); if (!c) return 'no chip'; c.click(); return 'opened'; });
  await p.waitForTimeout(700);
  const items = () => p.evaluate(() => { const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    return ((pls[0] && pls[0].items) || []).map((x) => (x && x.id ? x.id : String(x)).slice(0, 3)).join(','); });
  const line = () => p.evaluate(() => { const m = document.getElementById('plMsg'); return m ? (m.innerText || '').replace(/\s+/g, ' ').trim() : ''; });
  const press = () => p.evaluate(() => { const b = Array.from(document.querySelectorAll('.plv-box button')).find((x) => /Remove from playlist/.test(x.getAttribute('aria-label') || '')); if (!b) return 'no chip'; b.click(); return 'ok'; });
  const rows = await p.evaluate(() => document.querySelectorAll('.plv-box .plv-row').length);
  const before = await items();
  const c1 = await press(); await p.waitForTimeout(60);
  const c2 = await press(); await p.waitForTimeout(400);
  const after = await items();
  const said = await line();
  const lost = before.split(',').length - after.split(',').length;
  const oneOnly = lost === 1;
  const namesWait = /\bwait\b/i.test(said);
  console.log('rows ' + rows + ', presses ' + c1 + '/' + c2 + ', ' + before + ' -> ' + after + ', line "' + said + '"');
  console.log(oneOnly ? 'GREEN: only the pressed video left the playlist' : 'RED: two presses 60 ms apart took ' + lost + ' videos - the chip slid under the finger');
  console.log(namesWait ? 'GREEN: the refused press names the wait' : 'RED: the refused press said nothing about the wait');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(oneOnly && namesWait ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });
