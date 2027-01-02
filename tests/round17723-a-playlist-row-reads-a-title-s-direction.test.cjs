// GUARD-BUDGET: 90 s
// Round 17723 (w17): a playlist's videos read each title's own direction.
// The library rows, the media-import preview and the media queue all ask the browser to work a title's direction out
// from the title itself (`dir="auto"`, round 9212 and round 17604). The playlist view's video rows did not: the row's
// `.plv-title` was a plain LTR span inside a button whose CSS pinned `text-align:left`, so a pure Arabic or Hebrew
// title sat left-aligned and a mixed one was ordered against the surrounding English instead of by its own first
// strong character.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) { try { return require(t); } catch (e) {} }
  console.error('skip: playwright is not installed on this box and VP_PLAYWRIGHT names nothing usable');
  process.exit(2);
})();
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const FIX = path.join(root, 'tests/fixtures/w30-two-seconds.webm');
const CASES = [
  { name: 'الفيديو الأول من القائمة الطويلة جدا التي لا تنتهي ابدا في هذه التجربة', want: 'rtl' },
  { name: 'סרטון ארוך מאוד עם טקסט מעורב ועוד הרבה מילים כאן', want: 'rtl' },
  { name: 'A plain english title that is long enough to wrap on a narrow screen', want: 'ltr' },
  { name: 'Video 3 - فيديو مخلوط 42% (test) - עוד טקסט', want: 'ltr' },
];
(async () => {
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://local').pathname;
    try {
      if (/\.(webm|mp4)$/.test(u)) { r.setHeader('Content-Type', 'video/webm'); return r.end(fs.readFileSync(FIX)); }
      const f = path.join(root, u.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)));
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    // The playlist view reads vp-playlists.v1: one entry per saved playlist, each {name, items}, and every item needs the
    // eleven-character id the store's own validator accepts.
    await p.evaluate((cases) => {
      localStorage.setItem('vp-tour.v1', '1');
      const items = cases.map((c, i) => ({ id: ('g' + i + 'plv17723a').slice(0, 11), title: c.name, url: '/v' + i + '.webm', dur: 30 }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'قائمة الاختبار', items: items }]));
    }, CASES);
    await p.goto(origin + '/?g=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    const read = await p.evaluate(async () => {
      const b = document.getElementById('plBtn'); if (b) b.click();
      await new Promise((r) => setTimeout(r, 900));
      const chip = document.querySelector('.plv-chip'); if (!chip) return { err: 'no playlist chip' };
      chip.click();
      await new Promise((r) => setTimeout(r, 1500));
      return {
        rows: [...document.querySelectorAll('.plv-open')].map((n) => {
          const sp = n.querySelector('.plv-title');
          return {
            text: (sp ? sp.textContent : n.textContent || '').trim(),
            dir: getComputedStyle(n).direction,
            align: getComputedStyle(n).textAlign,
            dirAttr: n.getAttribute('dir'),
            spanDir: sp ? getComputedStyle(sp).direction : null,
          };
        }),
      };
    });
    assert.ok(!read.err, 'the playlist view offers its videos box: ' + read.err);
    assert.equal(read.rows.length, CASES.length, 'the playlist view shows every title: ' + JSON.stringify(read.rows));
    const report = [];
    for (const c of CASES) {
      const row = read.rows.find((r) => r.text === c.name);
      assert.ok(row, 'the playlist view shows the title: ' + c.name.slice(0, 18));
      report.push({ title: c.name.slice(0, 14), want: c.want, dir: row.dir, align: row.align });
      assert.equal(row.dirAttr, 'auto', 'the row asks the browser for the title direction: ' + JSON.stringify(row));
      assert.equal(row.spanDir, c.want, 'the title reads ' + c.want + ': ' + JSON.stringify(row));
      assert.equal(row.dir, c.want, 'the row reads the title ' + c.want + ': ' + JSON.stringify(row));
      assert.notEqual(row.align, 'left', 'a ' + c.want + ' title is not pinned left: ' + JSON.stringify(row));
    }
    console.log('PASS round17723 ' + JSON.stringify(report));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });
