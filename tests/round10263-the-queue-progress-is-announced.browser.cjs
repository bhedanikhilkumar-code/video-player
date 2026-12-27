// GUARD-BUDGET: 120 s - measured 33.8 s alone at 54bb5427 on a quiet box. It declared nothing until round 13239, so it Raised to 120 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// inherited land.py's 30 s default and overran it inside a landing's sample.
// Round 10263 (worker 5, queue progress component): the count is announced when it changes.
//
// The bar's count ("0 / 3") is the bar's own text, and round 10260 made the bar a button whose accessible name carries the
// count. Neither helps when the count changes: a button's name is not announced just because it changed, so a queue
// advancing - the one moment the number matters - said nothing to a screen-reader user.
//
// A quiet status region inside the bar carries the same count now. It is sr-only, so nothing new appears on screen, and it
// is a polite live region, so every change is announced.
//
// Measured here (390x844, English), three titled rows, then one removed through the row's own Remove chip:
//   region     #qProgSr exists inside #qProg, role=status, aria-live=polite, aria-atomic=true
//   not seen   its box is 1px wide (sr-only), so it adds nothing visible
//   count       "0 / 3" with three rows, "0 / 2" after one is removed, and it matches the visible text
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
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    await nav;
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    const sr = () => p.evaluate(() => {
      const el = document.querySelector('#qProgSr');
      if (!el) return { missing: true };
      const r = el.getBoundingClientRect();
      return {
        text: (el.textContent || '').trim(),
        role: el.getAttribute('role'),
        live: el.getAttribute('aria-live'),
        atomic: el.getAttribute('aria-atomic'),
        width: Math.round(r.width),
        inside: el.parentElement && el.parentElement.id === 'qProg',
        visible: getComputedStyle(el).clipPath !== 'none' || r.width > 4,
        shown: (document.querySelector('#qProgTxt') || {}).textContent.trim(),
      };
    });

    const three = await sr();
    assert.equal(three.missing, undefined, 'the status region exists inside the bar');
    assert.equal(three.inside, true, 'it sits inside #qProg, with the count it repeats');
    assert.equal(three.role, 'status', 'it is a status region: ' + JSON.stringify(three.role));
    assert.equal(three.live, 'polite', 'it is announced politely: ' + JSON.stringify(three.live));
    assert.equal(three.atomic, 'true', 'the whole count is announced: ' + JSON.stringify(three.atomic));
    assert.equal(three.text, '0 / 3', 'it carries the count: ' + JSON.stringify(three.text));
    assert.equal(three.text, three.shown, 'and it matches the visible count: ' + JSON.stringify([three.text, three.shown]));
    assert.ok(three.width <= 4, 'it adds nothing visible on screen: ' + three.width + 'px wide');

    await p.locator('#queueList button[aria-label="Remove: Apple"]').click();
    await p.waitForTimeout(800);
    const two = await sr();
    assert.equal(two.text, '0 / 2', 'the announced count follows the queue: ' + JSON.stringify(two.text));
    assert.equal(two.text, two.shown, 'and still matches the visible count');

    // Round 13239 (w4): the bar refresh rides on the progress component's export (window.__vpQProgTick), and the bare
    // name updateQProg is the fallback for a tree where that export is missing. A fallback nobody exercises is a line
    // of code nobody knows works, so this case removes the export first and then removes another row.
    await p.evaluate(() => { window.__vpQProgTick = undefined; });
    await p.locator('#queueList button[aria-label="Remove: Zebra"]').click();
    await p.waitForTimeout(800);
    const one = await sr();
    assert.equal(one.text, '0 / 1', 'with the export gone the bar still follows the queue: ' + JSON.stringify(one.text));
    assert.equal(one.text, one.shown, 'and still matches the visible count');

    console.log('ok: region ' + JSON.stringify(three.text) + ' -> ' + JSON.stringify(two.text)
      + ' | role=' + three.role + ' live=' + three.live + ' atomic=' + three.atomic + ' | ' + three.width + 'px wide');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
