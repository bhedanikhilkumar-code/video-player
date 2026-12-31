// Guard (round 15410): a removal that skips a locked playlist must report both in one note, and its Undo must work at once.
// Measured on the base: mixed pick, Remove -> the toast showed only "Skipped locked playlists: Mix" for 2.6s and Alt+Z
// did nothing, so the row that had already gone could not be put back.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');
const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
function serve() { return new Promise((res, rej) => { const s = http.createServer((q, r) => { try {
  const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'; const f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
  const ext = path.extname(f); r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream'); r.end(fs.readFileSync(f));
} catch (e) { r.statusCode = 500; r.end('err'); } }); s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s)); }); }
const SEED = [
  { name: 'Mix', lock: true, items: [{ id: 'AAAAAAAAAAA', title: 'Alpha video', dur: 600 }, { id: 'BBBBBBBBBBB', title: 'Bravo video', dur: 600 }] },
  { name: 'Free', items: [{ id: 'CCCCCCCCCCC', title: 'Charlie video', dur: 600 }, { id: 'DDDDDDDDDDD', title: 'Delta video', dur: 600 }] },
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
    return { lists: pls.map((x) => x.name + ':' + ((x.items || []).length) + (x.lock ? 'L' : '')).join(' '),
      note: t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : '' }; });
  await p.evaluate(() => { const b = document.getElementById('lhPlaylists'); if (b) b.click(); }); await p.waitForTimeout(800);
  await p.evaluate(() => { Array.from(document.querySelectorAll('#plList button')).filter((x) => (x.getAttribute('aria-label') || '').startsWith('Videos (')).forEach((b) => b.click()); });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = document.getElementById('plPickBtn333'); if (b) b.click(); }); await p.waitForTimeout(700);
  const picked = await p.evaluate(() => {
    const want = ['AAAAAAAAAAA', 'CCCCCCCCCCC'];
    let n = 0;
    want.forEach((id) => { const row = document.querySelector('#plList .plv-box .plv-row[data-vid="' + id + '"]');
      const box = row ? row.querySelector('.pl-pick-box333') : null; if (box) { box.click(); n++; } });
    return n; });
  await p.waitForTimeout(400);
  const before = await state();
  await p.evaluate(() => { const b = document.getElementById('plManyRm333'); if (b) b.click(); }); await p.waitForTimeout(250);
  const atPress = await state();
  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(700);
  const after = await state();
  const keptLocked = /Mix:2L/.test(after.lists);
  const removed = /Free:1/.test(after.lists) || /Free:2/.test(after.lists);
  const saysBoth = /Removed from the playlists/i.test(atPress.note) && /Mix/.test(atPress.note);
  const undoWorked = /Free:2/.test(after.lists);
  console.log('picked ' + picked + ' before ' + JSON.stringify(before));
  console.log('at press ' + JSON.stringify(atPress));
  console.log('after  ' + JSON.stringify(after));
  console.log(keptLocked ? 'GREEN: the locked playlist kept its rows' : 'RED: the locked playlist lost rows - "' + after.lists + '"');
  console.log(saysBoth ? 'GREEN: the note names the removal and the skipped playlist' : 'RED: the note says only "' + atPress.note + '"');
  console.log(undoWorked ? 'GREEN: Alt+Z right after the press put the removed row back' : 'RED: Alt+Z right after the press did not put the removed row back - "' + after.lists + '"');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(picked === 2 && keptLocked && removed && saysBoth && undoWorked ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });
