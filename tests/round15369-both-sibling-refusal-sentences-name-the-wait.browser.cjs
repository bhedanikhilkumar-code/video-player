// Guard (round 15369): the two sibling refusal sentences must name the wait, like the row sentence fixed in 15364.
// Both chips take the same 900 ms arm (rounds 14416/14450): a second press inside it is refused, and the sentence that
// explains the refusal used to promise an instant press that the arm itself refuses.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');
const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
function serve() { return new Promise((res, rej) => { const s = http.createServer((q, r) => { try {
  const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'; const f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
  const ext = path.extname(f); r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream'); r.end(fs.readFileSync(f));
} catch (e) { r.statusCode = 500; r.end('err'); } }); s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s)); }); }
async function open(browser, origin, seed) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1500 } });
  await ctx.addInitScript((seed) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips-off.v1', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify(seed));
  } catch (e) {} }, seed);
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead); await ctx.route('**youtube-nocookie.com/**', dead);
  await ctx.route('**oembed**', (r) => r.fulfill({ status: 404, body: 'gone' }));
  const p = await ctx.newPage(); await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(700);
  return { ctx, p };
}
const line = (p) => p.evaluate(() => { const m = document.getElementById('libListMsg'); return m ? (m.innerText || '').replace(/\s+/g, ' ').trim() : ''; });
(async () => {
  const srv = await serve(); const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const d = new Date(), t10 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 10, 0, 0).getTime(), y10 = t10 - 86400000;
  // A) the day chip
  let { ctx, p } = await open(browser, origin, { favs: [], later: [], queue: [],
    hist: [{ id: 'AAAAAAAAAAA', title: 'Alpha video', ts: t10, dur: 600 },
           { id: 'BBBBBBBBBBB', title: 'Bravo video', ts: y10, dur: 600 },
           { id: 'CCCCCCCCCCC', title: 'Charlie video', ts: y10 - 1000, dur: 600 }] });
  await p.evaluate(() => { const b = document.getElementById('lhHist'); if (b) b.click(); }); await p.waitForTimeout(900);
  const dayClick = () => p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Clear this day'); if (!b) return 'no chip'; b.click(); return 'ok'; });
  const a1 = await dayClick(); await p.waitForTimeout(120);
  const a2 = await dayClick(); await p.waitForTimeout(150);
  const dayLine = await line(p);
  const dayOk = /\bwait\b/i.test(dayLine) && !/press again to take the next one/i.test(dayLine);
  console.log('day chip: ' + a1 + '/' + a2 + ' -> "' + dayLine + '"');
  await ctx.close();
  // B) the dead-video chip
  ({ ctx, p } = await open(browser, origin, { favs: [{ id: 'DDDDDDDDDDD', title: 'Delta video', dur: 600 },
    { id: 'EEEEEEEEEEE', title: 'Echo video', dur: 600 }, { id: 'FFFFFFFFFFF', title: 'Foxtrot video', dur: 600 }], later: [], queue: [], hist: [] }));
  const run = await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => /Find dead videos/.test(x.textContent || '')); if (!b) return 'no run'; b.click(); return 'ok'; });
  await p.waitForTimeout(3000);
  const evClick = () => p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === 'Remove everywhere'); if (!b) return 'no chip'; b.click(); return 'ok'; });
  const b1 = await evClick(); await p.waitForTimeout(120);
  const b2 = await evClick(); await p.waitForTimeout(150);
  const evLine = await line(p);
  const evOk = /\bwait\b/i.test(evLine) && !/press again to take the next one/i.test(evLine);
  console.log('dead-video chip: ' + run + ' ' + b1 + '/' + b2 + ' -> "' + evLine + '"');
  console.log(dayOk ? 'GREEN: the day chip names the wait' : 'RED: the day chip promises an instant press - "' + dayLine + '"');
  console.log(evOk ? 'GREEN: the dead-video chip names the wait' : 'RED: the dead-video chip promises an instant press - "' + evLine + '"');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(dayOk && evOk ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });
