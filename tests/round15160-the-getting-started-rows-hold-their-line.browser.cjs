// GUARD-BUDGET: 180 s - measured 64 s alone for four reads (400, 390, 320 px and 320 px at 200% text)
/* Lane w27: every Getting started row keeps its words readable and its button inside the row.
 *
 * Round 17487 repair (w6): this file used to require every step name on ONE line at 320 px, and round W16's own style
 * block (index.html, `round-w16-gslist-wrap`) makes the label wrap on purpose - at 200% text the one-line ellipsis cut
 * the end of every step ("Add a video to the…"). The two landed rounds wanted opposite things for the same rows, and the
 * one-line rule was the wrong invariant: at 320 px with normal text it hides words from a sighted phone user, and the
 * title attribute only helps someone with a mouse. Wrapping is the honest behaviour, so the assertion is what a person
 * needs now - at 400 px, at 390 px, at 320 px and at 200% text every step name is fully readable (nothing clipped
 * horizontally or vertically, and a row that wraps grows to fit), the rows stay tidy with a consistent minimum height,
 * and the button stays inside its row as a chip with a real touch target.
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


  for (const width of [400, 390, 320]) {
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
          clippedV: txt ? txt.scrollHeight > txt.clientHeight + 1 : null,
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
    const cut = rows.filter((r) => r.clipped === true || r.clippedV === true);
    check(width + 'px: every step name is fully readable, wrapped or not', rows.length === 8 && cut.length === 0, JSON.stringify(cut.map((r) => r.text + ' clipped=' + r.clipped + '/' + r.clippedV)));
    // tidy, not forced: a floor under every row, and no row exploding away from the others
    const heights = rows.map((r) => r.rowH);
    const lo = Math.min.apply(null, heights), hi = Math.max.apply(null, heights);
    check(width + 'px: the rows stay tidy - a floor under each and none far taller than the rest', rows.length === 8 && lo >= 36 && hi <= lo * 2.5, 'lo=' + lo + ' hi=' + hi + ' ' + JSON.stringify(rows.map((r) => r.text + ':' + r.rowH)));
    check(width + 'px: the button stays inside its row', rows.length === 8 && outside.length === 0, JSON.stringify(outside.map((r) => r.text + ' ' + r.btnRight + '>' + r.rowRight)));
    check(width + 'px: the button is a chip, not a pill', rows.length === 8 && wide.length === 0, JSON.stringify(wide.map((r) => r.btnW)));
    check(width + 'px: the button keeps its touch target', rows.length === 8 && small.length === 0, JSON.stringify(small.map((r) => r.btnH)));
    // Round 17487 repair (w6): the old "shorter than before" check measured against the pre-W16 one-line card, and rows
    // that wrap on purpose are taller - it compared two different designs. The card's height is reported, not judged.
    console.log('  card ' + width + 'px: ' + read.cardH + 'px');
    if (SHOT && width === 320) { try { const el = await p.$('#startCard'); if (el) { await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await el.screenshot({ path: SHOT }); } } catch (e) {} }
    await c.close();
  }

  // Round 17487 repair (w6): the case round W16 fixed - the same card with the text at 200%, where the one-line
  // ellipsis used to cut the end of every step. Readable is the assertion here too, at the same 320 px.
  {
    const c = await br.newContext({ viewport: { width: 320, height: 1400 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await c.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    const p = await c.newPage();
    await p.goto(origin, { waitUntil: 'load' });
    await p.evaluate(() => {
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaa01', title: 'one', url: 'https://youtu.be/aaaaaaaaa01', dur: 100 }], favs: [], later: [], hist: [], pls: [] }));
    });
    await p.goto(origin, { waitUntil: 'load' });
    await p.waitForTimeout(1700);
    await p.evaluate(() => { document.documentElement.style.fontSize = '200%'; const c2 = document.getElementById('startCard'); if (c2) { c2.open = true; c2.scrollIntoView({ block: 'center' }); } });
    await p.waitForTimeout(700);
    const read200 = await p.evaluate(() => {
      const rows = [];
      document.querySelectorAll('#gsList li').forEach((li) => {
        const txt = Array.from(li.querySelectorAll(':scope > span')).find((s) => !s.classList.contains('hint') && s.getAttribute('aria-hidden') !== 'true');
        const btn = li.querySelector('button');
        rows.push({
          text: txt ? txt.textContent.trim() : '',
          clipped: txt ? txt.scrollWidth > txt.clientWidth + 1 : null,
          clippedV: txt ? txt.scrollHeight > txt.clientHeight + 1 : null,
          btnInside: (btn && li) ? (btn.getBoundingClientRect().right <= li.getBoundingClientRect().right + 0.5) : null,
        });
      });
      return { rows, size: getComputedStyle(document.documentElement).fontSize };
    });
    const cut200 = read200.rows.filter((r) => r.clipped === true || r.clippedV === true);
    check('200% text: the card is still there', read200.rows.length === 8, JSON.stringify(read200.rows.length));
    check('200% text: every step name is fully readable, wrapped or not', read200.rows.length === 8 && cut200.length === 0, JSON.stringify(cut200.map((r) => r.text + ' clipped=' + r.clipped + '/' + r.clippedV)));
    const out200 = read200.rows.filter((r) => r.btnInside === false);
    check('200% text: the button stays inside its row', out200.length === 0, JSON.stringify(out200.map((r) => r.text)));
    await c.close();
  }

  await br.close(); srv.close();
  console.log('PASS ' + pass.length);
  pass.forEach((n) => console.log('  ok   ' + n));
  console.log('FAIL ' + fail.length);
  fail.forEach((n) => console.log('  BAD  ' + n));
  process.exit(fail.length ? 1 : 0);
})();
