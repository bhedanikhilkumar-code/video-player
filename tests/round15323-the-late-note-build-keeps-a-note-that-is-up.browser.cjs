// Guard (round pending): the boot's late note build must not eat a note that is already on screen.
// A note raised while the page is still loading used to lose its words to the DOMContentLoaded build (round 9348):
// the person saw a flash, then a pill with no words, no close chip and no .show.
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
      queue: [{ id: 'AAAAAAAAAAA', title: 'Alpha video', dur: 600 }, { id: 'BBBBBBBBBBB', title: 'Bravo video', dur: 600 }] }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed'); await ctx.route('**youtube.com/**', dead); await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage(); await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  // The boot's own late build is the DOMContentLoaded listener; waiting for the page to settle first means the only
  // build after the note is the one this guard dispatches, so the case cannot be won or lost on boot timing.
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(600);
  const note = () => p.evaluate(() => {
    const s = document.querySelector('#vpToast .vp-toast-text3391'), host = document.getElementById('vpToast');
    return { text: s ? (s.innerText || s.textContent || '').replace(/\s+/g, ' ').trim() : '',
      showing: !!(host && host.classList.contains('show')), close: !!(host && host.querySelector('.vp-toast-x3503')),
      count: document.querySelectorAll('#vpToast').length, region: !!s };
  });
  const clicked = await p.evaluate(() => {
    const row = Array.from(document.querySelectorAll('#queueList > li')).find((x) => /Bravo video/.test(x.textContent || ''));
    if (!row) return 'no row';
    const b = Array.from(row.querySelectorAll('button')).find((x) => (x.getAttribute('aria-label') || '') === 'Play next' || (x.textContent || '').trim() === 'Play next');
    if (!b) return 'no chip'; b.click(); return 'clicked';
  });
  await p.waitForTimeout(60); const first = await note();
  // the boot's own late build: the exact listener the page registers for DOMContentLoaded (round 9348)
  await p.evaluate(() => { document.dispatchEvent(new Event('DOMContentLoaded')); });
  await p.waitForTimeout(1400); const after = await note();
  const live = /Bravo video/.test(after.text) && after.showing && after.close;
  // second half: an empty shell (a finished teardown) is still replaced by that build
  await p.waitForTimeout(1600);
  const gone = await note();
  const before = await p.evaluate(() => { const h = document.getElementById('vpToast'); if (h) h._probeTag = 'old'; return !!h; });
  await p.evaluate(() => { document.dispatchEvent(new Event('DOMContentLoaded')); });
  await p.waitForTimeout(400);
  const rebuilt = await p.evaluate(() => { const h = document.getElementById('vpToast');
    return { count: document.querySelectorAll('#vpToast').length, replaced: !!(h && h._probeTag !== 'old'), region: !!(h && h.querySelector('.vp-toast-text3391')), text: h ? (h.textContent || '').trim() : null }; });
  const shell = gone.text === '' && !gone.showing && rebuilt.count === 1 && rebuilt.region && rebuilt.replaced && rebuilt.text === '';
  console.log('clicked ' + clicked);
  console.log('note at 60ms            ' + JSON.stringify(first));
  console.log('after the late build    ' + JSON.stringify(after));
  console.log('empty shell replaced    ' + JSON.stringify({ before, gone, rebuilt }));
  console.log(live ? 'GREEN: the live note kept its words through the late build' : 'RED: the note lost its words to the late build - pill text "' + after.text + '", showing=' + after.showing + ', close=' + after.close);
  console.log(shell ? 'GREEN: an empty shell is still replaced by the late build' : 'RED: the late build no longer replaces an empty shell');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(live && shell ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });
