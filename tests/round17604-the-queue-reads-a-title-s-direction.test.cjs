// GUARD-BUDGET: 90 s
// Round 17604 (w17): a title comes from the person, so its direction comes from the title - everywhere it is shown.
// The library rows already ask for `dir="auto"` (round 9212). The media-import preview and the media queue rendered the
// same title in a plain LTR paragraph, so a pure Arabic or Hebrew title sat left-aligned and a mixed one was ordered
// against the surrounding English instead of by its own first strong character.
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
    await p.evaluate(() => localStorage.setItem('vp-tour.v1', '1'));
    await p.goto(origin + '/?g=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    await p.evaluate(() => { const b = document.getElementById('secAllOpen'); if (b) b.click(); });
    const m3u = '#EXTM3U\n' + CASES.map((c, i) => '#EXTINF:30,' + c.name + '\n' + origin + '/v' + i + '.webm').join('\n') + '\n';
    const read = await p.evaluate(async (text) => {
      const ta = document.getElementById('mediaImportText347');
      const sec = ta.closest('details'); if (sec) sec.open = true;
      ta.value = text; ta.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('mediaImportPreview347').click();
      await new Promise(r => setTimeout(r, 1500));
      const grab = (root) => [...root.querySelectorAll('strong, button')].map(el => ({
        text: (el.textContent || '').trim(),
        dirAttr: el.getAttribute('dir'),
        dir: getComputedStyle(el).direction,
        align: getComputedStyle(el).textAlign,
      }));
      const preview = grab(sec);
      const boxes = [...sec.querySelectorAll('input[type=checkbox]')];
      boxes.forEach(b => { if (!b.checked) b.click(); });
      await new Promise(r => setTimeout(r, 300));
      const qb = document.getElementById('mediaImportQueue349');
      const clicked = !!(qb && !qb.disabled); if (clicked) qb.click();
      await new Promise(r => setTimeout(r, 1800));
      return { preview, queue: grab(document.body), clicked };
    }, m3u);
    assert.ok(read.clicked, 'the preview offers the queue button after the links are picked');
    const pick = (list, name) => list.filter(n => n.text.replace(/^\d+\.\s*/, '') === name);
    const report = [];
    for (const c of CASES) {
      const inPreview = pick(read.preview, c.name)[0];
      const inQueue = pick(read.queue, c.name)[0];
      assert.ok(inPreview, 'the preview shows the title: ' + c.name.slice(0, 18));
      assert.ok(inQueue, 'the queue shows the title: ' + c.name.slice(0, 18));
      report.push({ title: c.name.slice(0, 14), want: c.want, preview: inPreview.dir, queue: inQueue.dir, align: inQueue.align });
      assert.equal(inPreview.dir, c.want, 'the preview reads the title ' + c.want + ': ' + JSON.stringify(inPreview));
      assert.equal(inQueue.dir, c.want, 'the queue reads the title ' + c.want + ': ' + JSON.stringify(inQueue));
      assert.equal(inPreview.dir, inQueue.dir, 'the same title reads the same way in the preview and the queue: ' + c.name.slice(0, 18));
      assert.notEqual(inQueue.align, 'left', 'an ' + c.want + ' title is not pinned left: ' + JSON.stringify(inQueue));
    }
    console.log('PASS round17604 ' + JSON.stringify(report));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });
