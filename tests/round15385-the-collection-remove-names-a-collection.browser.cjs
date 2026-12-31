// Guard (round 15385): the refusal after a collection removal must name a collection, not a row.
// Measured on the base: three saved collections, two presses 60 ms apart on the first row's Remove, and the library line
// said "Just removed a row - wait a moment, then press again for the next one." while the card itself said
// "Collection removed."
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
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: [] }));
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify([
      { id: 'COLAAAAAAAA', name: 'Mix one', items: [{ name: 'a', url: 'https://example.com/a' }] },
      { id: 'COLBBBBBBBB', name: 'Mix two', items: [{ name: 'b', url: 'https://example.com/b' }] },
      { id: 'COLCCCCCCCC', name: 'Mix three', items: [{ name: 'c', url: 'https://example.com/c' }] }]));
  } catch (e) {} });
  const dead = (r) => r.abort('failed'); await ctx.route('**youtube.com/**', dead); await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage(); await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(900);
  const state = () => p.evaluate(() => { const lib = document.getElementById('libListMsg'); const card = document.getElementById('mediaCollectionMsg349');
    const a = JSON.parse(localStorage.getItem('vp-media-collections349.v1') || '[]');
    return { lib: lib ? (lib.innerText || '').replace(/\s+/g, ' ').trim() : '', card: card ? (card.innerText || '').replace(/\s+/g, ' ').trim() : '', n: (a || []).length }; });
  const press = () => p.evaluate(() => { const ul = document.getElementById('mediaCollectionRows349'); if (!ul) return 'no ul';
    const li = ul.querySelector('li'); if (!li) return 'no row';
    const b = Array.from(li.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Remove'); if (!b) return 'no chip';
    b.click(); return 'ok'; });
  const before = await state();
  const c1 = await press(); await p.waitForTimeout(60);
  const c2 = await press(); await p.waitForTimeout(400);
  const after = await state();
  const namedCollection = /\bcollection\b/i.test(after.lib) && !/\ba row\b/i.test(after.lib);
  const namesWait = /\bwait\b/i.test(after.lib);
  const oneOnly = before.n - after.n === 1;
  console.log('presses ' + c1 + '/' + c2 + ', collections ' + before.n + ' -> ' + after.n + ', card "' + after.card + '", library line "' + after.lib + '"');
  console.log(namedCollection ? 'GREEN: the refusal names a collection' : 'RED: the refusal calls a collection a row - "' + after.lib + '"');
  console.log(namesWait ? 'GREEN: the refusal names the wait' : 'RED: the refusal says nothing about the wait');
  console.log(oneOnly ? 'GREEN: the arm refused the second press (one collection left)' : 'RED: two presses took ' + (before.n - after.n) + ' collections');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(namedCollection && namesWait && oneOnly ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });
