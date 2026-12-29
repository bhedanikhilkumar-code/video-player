/* Lane w27: every Getting started row keeps its words on one line and its button inside the row.
 *
 * Measured on the tip at 320 px: the "Show me" pill was wide enough that two of the eight labels broke onto a second
 * line ("Make a favourite", "Save a video for later") while the other six stayed whole - the same row read two ways
 * depending on how long its name was. The pill is compact below 430 px and drops below the words when it still cannot
 * share the line. This guard reads the row boxes at 390 and 320 px.
 */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');
const ROOT = process.env.VP_ROOT || process.cwd();
const SHOT = process.env.VP_SHOT || '';
function serve(root) { return http.createServer((q, r) => { try { const rel = new URL(q.url, 'http://x').pathname.replace(/^\//, '') || 'index.html'; const f = path.join(root, rel); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } }); }
(async () => {
  const srv = serve(ROOT);
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: process.env.VP_CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const pass = [], fail = [];
  const check = (name, ok, detail) => { (ok ? pass : fail).push(name + (ok ? '' : ' :: ' + String(detail).slice(0, 260))); };

  // the card height on the tip this round measured against (146.3.0, before the fix)
  const BASE_H = { 390: 616, 320: 618 };

  for (const width of [390, 320]) {
    const c = await br.newContext({ viewport: { width, height: 1400 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await c.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    const p = await c.newPage();
    await p.goto(origin, { waitUntil: 'load' });
    await p.evaluate(() => {
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaa01', title: 'one', url: 'https://youtu.be/aaaaaaaaa01', dur: 100 }], favs: [], later: [], hist: [], pls: [] }));
    });
    await p.goto(origin, { waitUntil: 'load' });
    await p.waitForTimeout(1700);
    await p.evaluate(() => { const c = document.getElementById('startCard'); if (c) { c.open = true; c.scrollIntoView({ block: 'center' }); } });
    await p.waitForTimeout(500);
    const read = await p.evaluate(() => {
      const card = document.getElementById('startCard');
      const rows = [];
      document.querySelectorAll('#gsList li').forEach((li) => {
        const r = li.getBoundingClientRect();
        // the step's own words: the span that is neither the drawn mark nor the Done hint
        const txt = Array.from(li.querySelectorAll(':scope > span')).find((s) => !s.classList.contains('hint') && s.getAttribute('aria-hidden') !== 'true');
        const btn = li.querySelector('button');
        const tr = txt ? txt.getBoundingClientRect() : null;
        const br2 = btn ? btn.getBoundingClientRect() : null;
        rows.push({
          text: txt ? txt.textContent.trim() : '',
          rowH: Math.round(r.height), rowRight: Math.round(r.right), rowBottom: Math.round(r.bottom),
          labelH: tr ? Math.round(tr.height) : null,
          clipped: txt ? txt.scrollWidth > txt.clientWidth + 1 : null,
          btnW: br2 ? Math.round(br2.width) : null, btnH: br2 ? Math.round(br2.height) : null,
          btnRight: br2 ? Math.round(br2.right) : null, btnBottom: br2 ? Math.round(br2.bottom) : null,
        });
      });
      return { cardH: Math.round(card.getBoundingClientRect().height), rows };
    });
    const rows = read.rows;
    const twoLine = rows.filter((r) => r.labelH !== null && r.labelH > 26);
    const tall = rows.filter((r) => r.rowH > 58);   // a wrapped row is taller than the one-line row, which sits at 51 here
    const outside = rows.filter((r) => r.btnRight !== null && (r.btnRight > r.rowRight + 0.5 || r.btnBottom > r.rowBottom + 0.5));
    const wide = rows.filter((r) => r.btnW !== null && r.btnW > 120);
    const small = rows.filter((r) => r.btnH !== null && r.btnH < 44);
    check(width + 'px: the card lists all eight steps', rows.length === 8, rows.length);
    check(width + 'px: every step name stays on one line', rows.length === 8 && twoLine.length === 0, JSON.stringify(twoLine.map((r) => r.text + ' h' + r.labelH)));
    check(width + 'px: no row grows past one line', rows.length === 8 && tall.length === 0, JSON.stringify(tall.map((r) => r.text + ' rowH' + r.rowH)));
    check(width + 'px: the button stays inside its row', rows.length === 8 && outside.length === 0, JSON.stringify(outside.map((r) => r.text + ' ' + r.btnRight + '>' + r.rowRight)));
    check(width + 'px: the button is a chip, not a pill', rows.length === 8 && wide.length === 0, JSON.stringify(wide.map((r) => r.btnW)));
    check(width + 'px: the button keeps its touch target', rows.length === 8 && small.length === 0, JSON.stringify(small.map((r) => r.btnH)));
    check(width + 'px: the card is shorter than it was', read.cardH < BASE_H[width], read.cardH + ' vs ' + BASE_H[width]);
    if (SHOT && width === 320) { try { const el = await p.$('#startCard'); if (el) { await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await el.screenshot({ path: SHOT }); } } catch (e) {} }
    await c.close();
  }

  await br.close(); srv.close();
  console.log('PASS ' + pass.length);
  pass.forEach((n) => console.log('  ok   ' + n));
  console.log('FAIL ' + fail.length);
  fail.forEach((n) => console.log('  BAD  ' + n));
  process.exit(fail.length ? 1 : 0);
})();
