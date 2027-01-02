// GUARD-BUDGET: 90 s
// Round 17770 (w17): the "Plays after this" strip reads each title's own direction.
// The library rows, the media-import preview, the media queue and the playlist view all ask the browser to work a
// title's direction out from the title itself (`dir="auto"`, rounds 9212, 17604 and 17723). The strip that lists the
// videos queued after the one playing did not: its row button carried no direction and its CSS pinned
// `text-align:left`, so a pure Arabic or Hebrew title sat left-aligned and a mixed one was ordered against the
// surrounding English instead of by its own first strong character.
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
    // The queue the strip reads is the library's own list: an item needs the eleven-character id the store's
    // validator accepts, and the strip only shows the videos queued after the current one, so two rows are enough.
    await p.evaluate((cases) => {
      localStorage.setItem('vp-tour.v1', '1');
      const items = cases.map((c, i) => ({ id: ('uq' + i + 'round17770a').slice(0, 11), title: c.name, url: '/v' + i + '.webm', dur: 30 }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: items, favs: [], later: [], playlists: [] }));
    }, CASES);
    await p.goto(origin + '/?g=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    const read = await p.evaluate(() => {
      const host = document.querySelector('.upnext3');
      const rows = [...document.querySelectorAll('.upnext3 .uq3-item')].map((n) => {
        const cs = getComputedStyle(n);
        const sp = n.querySelector('.uq3-t');
        const sc = sp ? getComputedStyle(sp) : null;
        let edge = null;
        if (sp) {
          const sr = sp.getBoundingClientRect();
          const rg = document.createRange(); rg.selectNodeContents(sp);
          const rects = [...rg.getClientRects()].filter((r) => r.width > 0);
          if (rects.length) edge = { startGap: Math.round(Math.abs(rects[0].left - sr.left)), endGap: Math.round(Math.abs(rects[0].right - sr.right)) };
        }
        return { text: (n.textContent || '').trim(), dir: cs.direction, align: cs.textAlign, dirAttr: n.getAttribute('dir'), visible: !!n.offsetParent,
                 spanDir: sc ? sc.direction : null, spanAlign: sc ? sc.textAlign : null, edge };
      });
      const lib = [...document.querySelectorAll('li')].filter((n) => n.getAttribute('dir') === 'auto').map((n) => {
        const cs = getComputedStyle(n);
        return { text: (n.textContent || '').trim(), dir: cs.direction };
      });
      return { host: host ? { hidden: host.hidden, visible: !!host.offsetParent } : null, rows, lib };
    });
    assert.ok(read.host && read.host.visible, 'the "Plays after this" strip is on screen: ' + JSON.stringify(read.host));
    // The strip shows only the videos queued after the current one and it is as wide as the player, so a four-title
    // queue can put the last one off the strip. Every row that is on the strip has to read its own title, and both
    // right-to-left titles have to be among them.
    assert.ok(read.rows.length >= 3, 'the strip shows the queued titles: ' + JSON.stringify(read.rows.map((r) => r.text.slice(0, 12))));
    const report = [];
    for (const c of CASES) {
      const row = read.rows.find((r) => r.text === c.name);
      if (!row) { report.push({ title: c.name.slice(0, 14), want: c.want, dir: 'off-strip' }); continue; }
      assert.ok(row.visible, 'the strip row is on screen: ' + c.name.slice(0, 18));
      report.push({ title: c.name.slice(0, 14), want: c.want, dir: row.dir, align: row.align });
      assert.equal(row.spanDir, c.want, 'the strip reads the title ' + c.want + ': ' + JSON.stringify(row));
      assert.equal(row.spanAlign, 'start', 'the title aligns to its own start edge, not to the row left: ' + JSON.stringify(row));
      assert.ok(row.edge, 'the title text has a measurable line: ' + JSON.stringify(row));
      if (c.want === 'rtl') assert.ok(row.edge.endGap <= 3, 'a right-to-left title sits at the right edge: ' + JSON.stringify(row));
      else assert.ok(row.edge.startGap <= 3, 'a left-to-right title sits at the left edge: ' + JSON.stringify(row));
      const inLib = read.lib.find((r) => r.text === c.name);
      if (inLib) assert.equal(inLib.dir, row.dir, 'the strip and the library read one title the same way: ' + c.name.slice(0, 18));
    }
    const shown = report.filter((r) => r.dir !== 'off-strip');
    assert.ok(shown.length >= 3, 'at least three titles were measured on the strip: ' + JSON.stringify(report));
    assert.equal(shown.filter((r) => r.want === 'rtl').length, 2, 'both right-to-left titles were measured: ' + JSON.stringify(report));
    console.log('PASS round17770 ' + JSON.stringify(report));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });
