// Round 9993 (worker 5): every finder row either resolves to a control or is an expander that expands.
//
// The finder carries 106 rows on a fresh device, each with a data-key of the form "kind:payload" - act:, sec:, head:,
// cardtitle:, feat:. A row whose payload no longer resolves is a row that cannot act: the reader picks it, the finder closes,
// and nothing happens. That is the same defect as a pinned row that points at nothing, one step earlier.
//
// Measured: 104 rows resolve to a real element, and the other 2 are the "Show the other N in ..." rows, which carry no key
// because they are actions rather than targets. This guard holds both halves: every keyed row resolves, and clicking an
// expander really does add rows.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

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
    await p.waitForTimeout(700);
    await p.keyboard.press('Control+k');
    await p.waitForSelector('#vpPal[open]', { timeout: 15000 });
    await p.waitForTimeout(300);

    const sweep = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('.vp-pal-item')];
      const dead = [], expanders = [];
      let keyed = 0;
      for (const r of rows) {
        const key = r.getAttribute('data-key') || '';
        const label = ((r.querySelector('span') || r).textContent || '').trim().slice(0, 40);
        if (!key) { expanders.push({ label, cls: String(r.className) }); continue; }
        keyed++;
        const m = key.match(/^[a-z]+:(.*)$/);
        const payload = m ? m[1] : key;
        let el = null;
        for (const t of [payload, '#' + payload, '[id="' + payload + '"]', '[data-key="' + payload + '"]']) {
          if (!t) continue;
          try { el = document.querySelector(t); } catch (e) { el = null; }
          if (el) break;
        }
        if (!el && /^[A-Za-z][\w-]*$/.test(payload)) el = document.getElementById(payload);
        if (!el) dead.push({ key, label });
      }
      return { rows: rows.length, keyed, dead, expanders };
    });

    assert.ok(sweep.keyed > 50, 'the finder lists keyed rows to check (' + sweep.keyed + ')');
    assert.deepEqual(sweep.dead, [], 'every keyed finder row resolves to an element: ' + JSON.stringify(sweep.dead.slice(0, 5)));
    assert.ok(sweep.expanders.length > 0, 'the expander rows are present (' + sweep.expanders.length + ')');
    for (const e of sweep.expanders) {
      assert.ok(/vp-pal-more/.test(e.cls), 'a keyless row is an expander, not a target: ' + JSON.stringify(e));
    }

    // The expander has to expand: click the first one and count the rows again.
    const before = sweep.rows;
    const first = p.locator('.vp-pal-item.vp-pal-more-tap9114').first();
    assert.equal(await first.count(), 1, 'the expander row is reachable by its own class');
    await first.scrollIntoViewIfNeeded().catch(() => {});
    await first.click();
    await p.waitForTimeout(600);
    const after = await p.evaluate(() => document.querySelectorAll('.vp-pal-item').length);
    assert.ok(after > before, 'clicking the expander adds rows (' + before + ' -> ' + after + ')');

    console.log('ok: ' + sweep.keyed + ' keyed rows all resolve, ' + sweep.expanders.length + ' expanders, and one expanded '
      + before + ' -> ' + after + ' rows');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
