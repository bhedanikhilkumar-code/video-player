// Guard (round 15440): a pick whose rows are all already in the target playlist must not report "0 videos added".
// Measured on the base: two rows picked in the source, both already in "Mix", add -> "Added to "Mix": 0 videos added,
// 2 were already here" - an add of zero claimed, and no word that nothing changed.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');
const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
function serve() { return new Promise((res, rej) => { const s = http.createServer((q, r) => { try {
  const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'; const f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
  const ext = path.extname(f); r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream'); r.end(fs.readFileSync(f));
} catch (e) { r.statusCode = 500; r.end('err'); } }); s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s)); }); }
const SEED = [
  { name: 'Mix', items: [{ id: 'AAAAAAAAAAA', title: 'Alpha video', dur: 600 }, { id: 'CCCCCCCCCCC', title: 'Charlie video', dur: 600 }] },
  { name: 'Source', items: [{ id: 'AAAAAAAAAAA', title: 'Alpha video', dur: 600 }, { id: 'CCCCCCCCCCC', title: 'Charlie video', dur: 600 }, { id: 'DDDDDDDDDDD', title: 'Delta video', dur: 600 }] },
];
(async () => {
  const srv = await serve(); const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
  await ctx.addInitScript((seed) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips-off.v1', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], hist: [], queue: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify(seed));
  } catch (e) {} }, SEED);
  const dead = (r) => r.abort('failed'); await ctx.route('**youtube.com/**', dead); await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage(); await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(800);
  const state = () => p.evaluate(() => { const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    const t = document.querySelector('#vpToast .vp-toast-text3391');
    return { lists: pls.map((x) => x.name + ':' + ((x.items || []).length)).join(' '),
      note: t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : '' }; });
  await p.evaluate(() => { const b = document.getElementById('lhPlaylists'); if (b) b.click(); }); await p.waitForTimeout(800);
  await p.evaluate(() => {
    const src = Array.from(document.querySelectorAll('#plList li.pl-item')).find((li) => (li.textContent || '').includes('Source'));
    const chip = src ? Array.from(src.querySelectorAll('button')).find((b) => (b.getAttribute('aria-label') || '').startsWith('Videos (')) : null;
    if (chip) chip.click();
  });
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const b = document.getElementById('plPickBtn333'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const picked = await p.evaluate(() => { let n = 0;
    ['AAAAAAAAAAA', 'CCCCCCCCCCC'].forEach((id) => { const row = document.querySelector('#plList .plv-box .plv-row[data-vid="' + id + '"]');
      const box = row ? row.querySelector('.pl-pick-box333') : null; if (box) { box.click(); n++; } });
    return n; });
  await p.waitForTimeout(400);
  const before = await state();
  const open = await p.evaluate(() => { const b = document.getElementById('plManyPl333'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  await p.waitForTimeout(800);
  const hit = await p.evaluate(() => { const r = Array.from(document.querySelectorAll('.pl-pop-row')).find((x) => (x.textContent || '').includes('Mix')); if (!r) return 'no row'; r.click(); return 'clicked Mix'; });
  await p.waitForTimeout(800);
  const after = await state();
  const noZero = !/0 videos added/.test(after.note);
  const honest = /Nothing new for/.test(after.note) && /2 were already here/.test(after.note);
  const unchanged = /Mix:2/.test(after.lists);
  console.log('picked=' + picked + ' open=' + open + ' add=' + hit + ' before ' + JSON.stringify(before));
  console.log('after  ' + JSON.stringify(after));
  console.log(noZero ? 'GREEN: the note does not claim an add of zero' : 'RED: the note claims an add of zero - "' + after.note + '"');
  console.log(honest ? 'GREEN: the note says nothing new and how many were already there' : 'RED: the note does not say what happened - "' + after.note + '"');
  console.log(unchanged ? 'GREEN: the playlist kept its rows' : 'RED: the playlist changed - "' + after.lists + '"');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(picked === 2 && hit === 'clicked Mix' && noZero && honest && unchanged ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });
