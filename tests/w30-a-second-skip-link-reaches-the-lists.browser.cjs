// GUARD-BUDGET: 90 s - one boot and two Tab presses; measured ~12 s on this box 2026-12-27
// Round w30 (second skip link): from the top of the page, a keyboard user reaches the lists in two keys.
//
// Measured on main: the page carries 790 tabbable stops and the library search box sits 6325 px down. The one skip link
// lands on the player, so everything below it - the search over the queue, favourites, Watch later, history, the archive -
// is reachable only by tabbing through the whole page.
//
// The guard holds: the first Tab is "Skip to the player", the second is the new link with its own words and a visible box,
// and Enter on it puts focus in the library search box.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', async (route) => { const u = route.request().url(); if (u.startsWith(origin)) return route.continue(); return route.abort(); });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    const at = () => p.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.tagName) : 'none'; });

    await p.keyboard.press('Tab');
    await p.waitForTimeout(150);
    const first = await at();
    console.log('first tab ' + first);
    assert.equal(first, 'skipLink', 'the first stop is still the player skip link: ' + first);

    await p.keyboard.press('Tab');
    await p.waitForTimeout(150);
    const second = await at();
    console.log('second tab ' + second);
    assert.equal(second, 'skipLib', 'the second stop is the new skip link: ' + second);
    const words = await p.evaluate(() => { const a = document.getElementById('skipLib'); const r = a.getBoundingClientRect(); return { text: (a.textContent || '').trim(), w: Math.round(r.width), h: Math.round(r.height), href: a.getAttribute('href') }; });
    console.log('link ' + JSON.stringify(words));
    assert.equal(words.text, 'Skip to your videos', 'the link says what it does: ' + JSON.stringify(words));
    assert.equal(words.href, '#libSearch', 'it points at the library search box: ' + JSON.stringify(words));
    assert.ok(words.w > 0 && words.h > 0, 'the link is visible while focused: ' + JSON.stringify(words));

    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
    const landed = await at();
    console.log('after enter ' + landed);
    assert.equal(landed, 'libSearch', 'Enter puts focus in the library search box: ' + landed);
    console.log('PASS the lists are two keys from the top');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
