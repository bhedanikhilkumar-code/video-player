// Round 10277 (worker 5, smallest phone): at 320px the queue keeps every chip inside the screen.
// GUARD-BUDGET: 115 s - measured 32.6 s alone at 54bb5427 on a quiet box. It carried no declaration, so it inherited land.py's 30 s default, and a landing's sample caught it overrunning that twice on one CPU - a hole reported where a pass belonged. The room above the measurement is for the loaded run a sample gives it. Raised to 115 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
//
// The narrowest phone this app is used on is 320px wide. A row of chips that fits at 390 can push its last chip off the edge
// at 320, and the failure is quiet: the page still scrolls vertically, the chip is simply unreachable sideways. Measured here
// (320x568, English), three rows seeded through the backup import:
//
//   the document does not scroll sideways   scrollWidth == clientWidth == 320
//   every queue chip ends inside the screen  the widest right edge is 294
//
// The feature band's chips do extend past 320 - they live in a strip that scrolls sideways on purpose - so the guard reads
// the queue's own chips rather than every element on the page.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 320, height: 568 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    // Round 13501 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    const fit = await p.evaluate(() => {
      const chips = Array.from(document.querySelectorAll('#queueList .lib-item button')).map((b) => {
        const r = b.getBoundingClientRect();
        return { label: (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 22), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width) };
      }).filter((c) => c.w > 0);
      return {
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        vw: window.innerWidth,
        chips,
        widestRight: Math.max(...chips.map((c) => c.right)),
      };
    });

    assert.equal(fit.scrollW, fit.clientW, 'the page does not scroll sideways at 320px: ' + JSON.stringify({ scrollW: fit.scrollW, clientW: fit.clientW }));
    assert.ok(fit.chips.length >= 9, 'the row chips are rendered: ' + fit.chips.length);
    fit.chips.forEach((c) => {
      assert.ok(c.left >= -1, 'chip "' + c.label + '" starts inside the screen: left ' + c.left);
      assert.ok(c.right <= fit.vw + 1, 'chip "' + c.label + '" ends inside the screen: right ' + c.right + ' of ' + fit.vw);
    });

    console.log('ok: 320px | scrollW ' + fit.scrollW + ' = clientW ' + fit.clientW + ' | widest chip right edge ' + fit.widestRight + ' | ' + fit.chips.length + ' chips');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
