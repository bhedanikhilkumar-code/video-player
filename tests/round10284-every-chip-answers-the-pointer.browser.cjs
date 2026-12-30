// Round 10284 (worker 5, pointer rest): every chip answers the pointer.
//
// A chip that looks the same under the pointer as beside it is a chip a person has to press to find out about. The app's
// chips lift and tint on hover; this guard walks a spread of them across the library cards and asserts each one changes.
//
// The state is set, not reached: the library section is collapsed at boot and this harness has no network, so the test
// opens the panel with the app's own window.vpExpandSection. Every chip is scrolled into view and proved to be the element
// under its own centre before it is hovered - a probe that measures empty space measures nothing.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const CHIPS = ['libExport', 'libCopyBackup', 'spoilerBtn', 'libNotesBtn', 'dimWatchedBtn481', 'sortLenQueueBtn',
  'sortAzQueueBtn', 'mixQueueBtn', 'reverseQueueBtn', 'qDropLongBtn', 'queueToFavBtn', 'laterQueueBtn', 'histTrimBtn',
  'favShufBtn', 'clearQueueBtn'];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((seed) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify(seed)); },
      { queue: [{ id: 'aaaaaaaaaaa', title: 'Zebra', dur: 30 }, { id: 'bbbbbbbbbbb', title: 'Apple', dur: 1200 }],
        favs: [{ id: 'ddddddddddd', title: 'Kite', dur: 300 }], later: [{ id: 'eeeeeeeeeee', title: 'Lamp' }],
        hist: [{ id: 'fffffffffff', title: 'Mango', dur: 60, done: true }] });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(400);

    const read = (id) => p.evaluate((id) => { const cs = getComputedStyle(document.getElementById(id));
      return { bg: cs.backgroundColor, border: cs.borderTopColor, shadow: cs.boxShadow, transform: cs.transform, color: cs.color }; }, id);

    const checked = [], skipped = [], silent = [];
    for (const id of CHIPS) {
      const loc = p.locator('#' + id);
      if (await loc.count() === 0) { skipped.push(id + ': absent'); continue; }
      try { await loc.scrollIntoViewIfNeeded({ timeout: 4000 }); } catch (e) { skipped.push(id + ': could not be scrolled to'); continue; }
      await p.waitForTimeout(120);
      const hit = await p.evaluate((id) => { const b = document.getElementById(id); const r = b.getBoundingClientRect();
        const h = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
        return { self: h === b || b.contains(h), hit: h ? (h.id || h.tagName) : null }; }, id);
      if (!hit.self) { skipped.push(id + ': centre hit ' + hit.hit); continue; }
      await p.mouse.move(1, 1); await p.waitForTimeout(80);
      const before = await read(id);
      await p.mouse.move(...(await p.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect();
        return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; }, id)));
      await p.waitForTimeout(220);
      const after = await read(id);
      const changed = Object.keys(after).filter((k) => after[k] !== before[k]);
      checked.push(id);
      if (!changed.length) silent.push(id);
    }

    assert.ok(checked.length >= 12, 'the probe reached enough chips to mean something: ' + checked.length + ' of ' + CHIPS.length + ' (' + skipped.join('; ') + ')');
    assert.deepEqual(silent, [], 'every chip changes under the pointer: ' + silent.join(', '));
    console.log('ok: ' + checked.length + ' chips hovered, all changed | skipped ' + skipped.length + (skipped.length ? ' (' + skipped.join('; ') + ')' : ''));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
