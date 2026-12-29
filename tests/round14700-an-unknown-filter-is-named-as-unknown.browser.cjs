// GUARD-BUDGET: 40 s - measured 12 to 18 s on this box in the lane's own runs at 2026-12-27 00:2x.
// Round 14700 (lane w27): a filter the app does not know is named as unknown, not counted as a word.
//
// Measured on the tip (2026-12-27, app-1.44e87c9791.js): the tips line under the search box lists the operators it
// understands (is:fav ... is:unfinished), so a person who types is:banana believes a filter ran. The app matched it as a
// plain word, found nothing, and said "Nothing matches. Try another word." - true about the text, wrong about the reason,
// and it leaves the reader hunting for a better word instead of the right filter.
//
// The guard reads the sentence the box writes, and checks the three neighbours keep their own words: a real filter with
// a word after it, a real word that matches, and a real word that matches nothing.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  const tries = [process.env.VP_PLAYWRIGHT, 'playwright', '/tmp/vbr-fast/node_modules/playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) {} }
  throw new Error('playwright not found - set VP_PLAYWRIGHT to the playwright package this box has');
})();

const root = process.env.VP_ROOT || path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const now = Date.now();
  const v = (id, title, dur) => ({ id, title, dur, ts: now - 3600 * 1000 });
  const lib = { queue: [], favs: [], hist: [], later: [v('d0000000011','alpha clip',300), v('d0000000012','beta clip',600), v('d0000000013','gamma clip',900)] };
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  await p.evaluate((d) => { localStorage.clear(); localStorage.setItem('vp-tour.v1','1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang:'en', langPick360:true, lowFxHinted:true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(d)); }, lib);
  await p.goto(origin + '/?cb=w27op1' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1600);
  const say = () => p.evaluate(() => (document.getElementById('libSearchMsg') || {}).textContent.replace(/\s+/g, ' ').trim());
  try {
    await p.fill('#libSearch', 'is:banana');
    await p.waitForTimeout(1200);
    const unknown = await say();
    assert.match(unknown, /is:banana is not a filter/,
      'an unknown filter must be named as unknown, not answered as a word - the sentence read "' + unknown + '"');
    assert.match(unknown, /is:fav/, 'the sentence must say which filters do exist - it read "' + unknown + '"');

    await p.fill('#libSearch', 'channel:alpha');
    await p.waitForTimeout(1200);
    const realOp = await say();
    assert.ok(!/is not a filter/.test(realOp), 'a filter the app knows must not be called unknown - the sentence read "' + realOp + '"');

    await p.fill('#libSearch', 'alpha');
    await p.waitForTimeout(1200);
    const hit = await say();
    assert.match(hit, /^Showing 1 of 3/, 'a real word that matches must keep its count - the sentence read "' + hit + '"');

    await p.fill('#libSearch', 'qqzz');
    await p.waitForTimeout(1200);
    const miss = await say();
    assert.match(miss, /^Nothing matches\. Try another word\.$/, 'a real word that matches nothing must keep its own sentence - it read "' + miss + '"');
    console.log('ok: "' + unknown.slice(0, 60) + '...", and the three neighbours kept their own words');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('GUARD-FAIL ' + (e && e.message || e)); process.exit(1); });
