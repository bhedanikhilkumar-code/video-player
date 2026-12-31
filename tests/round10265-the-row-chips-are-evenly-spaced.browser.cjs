// Round 10265 (worker 5, queue row component): no pair of chips in a queue row is tighter than its neighbours.
//
// Measured on the tree before this round (390x844, three rows): every chip held 44px, the first line sat at 8px between
// neighbours, and the reorder trio on the second line - Drag, Move up, Move down - sat at 4px. A slip between those three
// moves a video to the wrong place instead of deleting one, so it is polish rather than a defect, but a row where the
// spacing changes halfway is also a row you cannot state a rule about.
//
// The rule this test states: every pair of adjacent chips on the same line is at least 8px apart, on every line, and every
// chip is at least 44x44. It fails on the tree before this round at the reorder trio (4px).
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];
const MIN_GAP = 8, MIN_TARGET = 44;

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
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    // Round 13501 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    const rows = await p.evaluate(() => {
      const out = [];
      document.querySelectorAll('#queueList .lib-item').forEach((li, idx) => {
        const chips = Array.from(li.querySelectorAll('button')).map((b) => {
          const r = b.getBoundingClientRect();
          return { label: (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 22), x: r.left, y: r.top, w: r.width, h: r.height };
        }).filter((c) => c.w > 0 && c.h > 0);
        const lines = {};
        chips.forEach((c) => { const k = Math.round(c.y / 10); (lines[k] = lines[k] || []).push(c); });
        const gaps = [];
        Object.keys(lines).forEach((k) => {
          const line = lines[k].sort((a, b) => a.x - b.x);
          for (let i = 1; i < line.length; i++) {
            gaps.push({ row: idx, between: [line[i - 1].label, line[i].label], gap: Math.round(line[i].x - (line[i - 1].x + line[i - 1].w)) });
          }
        });
        out.push({ row: idx, chips: chips.map((c) => ({ label: c.label, w: Math.round(c.w), h: Math.round(c.h) })), gaps });
      });
      return out;
    });

    assert.equal(rows.length, 3, 'three rows are rendered');
    rows.forEach((r) => {
      r.chips.forEach((c) => {
        assert.ok(c.w >= MIN_TARGET && c.h >= MIN_TARGET, 'row ' + r.row + ' chip "' + c.label + '" is at least 44x44: ' + c.w + 'x' + c.h);
      });
      r.gaps.forEach((g) => {
        assert.ok(g.gap >= MIN_GAP, 'row ' + r.row + ' gap between "' + g.between[0] + '" and "' + g.between[1] + '" is at least ' + MIN_GAP + 'px: ' + g.gap + 'px');
      });
    });

    const minGap = Math.min(...rows.flatMap((r) => r.gaps.map((g) => g.gap)));
    const tight = rows[0].gaps.map((g) => g.between[0].slice(0, 10) + '->' + g.between[1].slice(0, 10) + ':' + g.gap).join(', ');
    console.log('ok: ' + rows.length + ' rows | min gap ' + minGap + 'px | row 0: ' + tight);
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
