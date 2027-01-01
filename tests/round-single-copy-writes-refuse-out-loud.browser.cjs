// Guard: when the device refuses a write, the single-copy features say so and never say the thing was saved. One page, every
// write failing, four places that hold the only copy of what the person typed: lyrics, a recall card, a saved search, a moment.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.env.ROOT || process.cwd();
const fail = (m) => { console.log('FAIL ' + m); process.exitCode = 1; };
const SAVED = /(^|\b)(saved|remembered|kept|stored)\b/i;
const REFUSED = /could not save|not saved|storage is full|storage is blocked/i;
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
    await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 30000 });
    await p.waitForTimeout(900);
    const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return (t && !t.hidden) ? t.textContent.trim() : ''; });
    // the toast is the app's own: wait for it to clear itself rather than hiding it behind the app's back
    const waitGone = async () => { for (let i = 0; i < 40; i++) { const hidden = await p.evaluate(() => { const t = document.getElementById('vpToast'); return !t || t.hidden || !t.getClientRects().length; }); if (hidden) return; await p.waitForTimeout(120); } };
    // every write refused from here on
    await p.evaluate(() => { window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); }; });
    const results = [];
    async function step(name, act) {
      await waitGone();
      const ok = await p.evaluate(act);
      await p.waitForTimeout(1500);
      const msg = await toast();
      results.push({ name, ok, msg });
    }
    await step('lyrics', () => { const b = document.getElementById('lyricsBox'); if (!b || !b.getClientRects().length) return 'unreachable'; b.value = 'line one\nline two'; b.dispatchEvent(new Event('input', { bubbles: true })); return 'ok'; });
    await step('recall card', () => { const q = document.getElementById('rcQ261'), a = document.getElementById('rcA261'), s = document.getElementById('rcSave261'); if (!q || !a || !s || !s.getClientRects().length) return 'unreachable'; q.value = 'Q one'; q.dispatchEvent(new Event('input', { bubbles: true })); a.value = 'A one'; a.dispatchEvent(new Event('input', { bubbles: true })); s.click(); return 'ok'; });
    await step('saved search', () => { const s = document.getElementById('libSearch'), b = document.getElementById('ssSave'); if (!s || !b || !b.getClientRects().length) return 'unreachable'; s.value = 'query one'; s.dispatchEvent(new Event('input', { bubbles: true })); b.click(); return 'ok'; });
    // a moment needs a saved video, so a device file cannot reach it - the three above are the single-copy places a file can reach
    await p.waitForTimeout(800);
    results.forEach((r) => console.log(r.name + ': ' + r.ok + ' | toast ' + JSON.stringify(r.msg)));
    const reachable = results.filter((r) => r.ok === 'ok');
    if (reachable.length < 3) { fail('only ' + reachable.length + ' of the four places were on the user path, so this sweep proves too little'); return; }
    const lied = reachable.filter((r) => SAVED.test(r.msg) && !REFUSED.test(r.msg));
    if (lied.length) { fail(lied.map((r) => r.name + ' said ' + JSON.stringify(r.msg)).join(' ; ') + ' with every write refused'); return; }
    const silent = reachable.filter((r) => !REFUSED.test(r.msg));
    if (silent.length) { fail('nothing said the write was refused for: ' + silent.map((r) => r.name).join(', ')); return; }
    console.log('PASS all ' + reachable.length + ' single-copy places refuse out loud and none of them claims a save');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { fail('threw: ' + (e && e.message)); });
