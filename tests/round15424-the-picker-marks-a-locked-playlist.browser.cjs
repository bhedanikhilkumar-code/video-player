// Guard (round 15424): the Add to playlist picker must mark a locked playlist, not offer it like an open one.
// Measured on the base: the locked "Mix" row read "Mix2/50", the same shape as the open "Free" row.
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
    const d = new Date(); d.setHours(10, 0, 0, 0);
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips-off.v1', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: [{ id: 'EEEEEEEEEEE', title: 'Echo video', t: 120, dur: 600, at: d.getTime() }] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Mix', lock: true, items: [{ id: 'AAAAAAAAAAA', title: 'Alpha video', dur: 600 }, { id: 'BBBBBBBBBBB', title: 'Bravo video', dur: 600 }] },
      { name: 'Free', items: [{ id: 'CCCCCCCCCCC', title: 'Charlie video', dur: 600 }] }]));
  } catch (e) {} });
  const dead = (r) => r.abort('failed'); await ctx.route('**youtube.com/**', dead); await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage(); await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(800);
  const state = () => p.evaluate(() => { const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    const t = document.querySelector('#vpToast .vp-toast-text3391');
    return { lists: pls.map((x) => x.name + ':' + ((x.items || []).length) + (x.lock ? 'L' : '')).join(' '),
      note: t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : '' }; });
  await p.evaluate(() => { const b = document.getElementById('lhHistory') || document.querySelector('[data-lh="hist"]'); if (b) b.click(); }); await p.waitForTimeout(900);
  await p.evaluate(() => { const c = document.querySelector('#histList .pl-add-chip') || document.querySelector('.pl-add-chip'); if (c) c.click(); });
  await p.waitForTimeout(700);
  const rows = await p.evaluate(() => Array.from(document.querySelectorAll('.pl-pop-row')).map((r) => ({
    text: (r.textContent || '').replace(/\s+/g, ' ').trim(), aria: r.getAttribute('aria-label') || '',
    icon: !!r.querySelector('svg, .vp-ic') })));
  const mix = rows.find((r) => /Mix/.test(r.text)) || { text: '', aria: '' };
  const free = rows.find((r) => /Free/.test(r.text)) || { text: '', aria: '' };
  const marked = mix.icon === true;
  const freeClean = free.icon !== true;
  const hit = await p.evaluate(() => { const r = Array.from(document.querySelectorAll('.pl-pop-row')).find((x) => (x.textContent || '').includes('Mix')); if (!r) return 'no row'; r.click(); return 'clicked Mix'; });
  await p.waitForTimeout(800);
  const after = await state();
  const kept = /Mix:2L/.test(after.lists);
  console.log('rows ' + JSON.stringify(rows));
  console.log('after ' + JSON.stringify(after));
  console.log(marked ? 'GREEN: the locked playlist carries a lock mark in the picker' : 'RED: the locked playlist reads like an open one - "' + mix.text + '"');
  console.log(freeClean ? 'GREEN: the open playlist carries no lock mark' : 'RED: the open playlist is marked locked - "' + free.text + '"');
  console.log(kept ? 'GREEN: the locked playlist still refuses the add' : 'RED: the locked playlist took the video - "' + after.lists + '"');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(hit === 'clicked Mix' && marked && freeClean && kept ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });
