// Round 12202 (worker 5, sorting): an empty queue says it is empty, not "after the current one".
//
// The queue's "Sort by length" chip refuses when there is nothing to sort. On an empty queue it refused with "Need at least 2
// more videos after the current one to sort." - a sentence that names a current video when the queue holds none, and one that
// leaves the reader with nothing to do. Measured on the tip: an empty queue, one tap, that sentence beside the chip.
//
// The guard holds both halves: the empty queue gets the empty state's own sentence, and a queue with three known lengths
// still sorts - a fix that made the chip refuse everything would pass the first half alone.
//
// The state is set, not reached: the library section is collapsed at boot and this harness has no network, so the test opens
// the panel with the app's own window.vpExpandSection and seeds the queue through vp-library.v1.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  const open = async (queue) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((seed) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(seed)); }, { queue, favs: [], later: [], hist: [] });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(400);
    return { ctx, p };
  };
  const say = (p) => p.evaluate(() => { const e = document.getElementById('libSayNear');
    return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  const order = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((x) => x.id.slice(0, 3)).join(','));

  try {
    // 1. the empty queue
    const a = await open([]);
    const btn = a.p.locator('#sortLenQueueBtn');
    await btn.scrollIntoViewIfNeeded();
    const reach = await a.p.evaluate(() => { const b = document.getElementById('sortLenQueueBtn'); const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return hit === b || b.contains(hit); });
    assert.equal(reach, true, 'the probe can touch the sort chip before it taps it');
    await btn.click();
    await a.p.waitForTimeout(900);
    const emptySay = await say(a.p);
    assert.ok(emptySay.length > 0, 'an empty queue answers the tap instead of nothing: "' + emptySay + '"');
    assert.equal(/after the current one/.test(emptySay), false,
      'the sentence does not name a current video when the queue holds none: "' + emptySay + '"');
    assert.match(emptySay, /empty/i, 'it says the queue is empty: "' + emptySay + '"');
    await a.ctx.close();

    // 2. the control: three known lengths still sort, so the chip was not turned off
    const b = await open([{ id: 'aaaaaaaaaaa', title: 'Long one', dur: 1200 },
                          { id: 'bbbbbbbbbbb', title: 'Short one', dur: 30 },
                          { id: 'ccccccccccc', title: 'Medium one', dur: 300 }]);
    const before = await order(b.p);
    const btn2 = b.p.locator('#sortLenQueueBtn');
    await btn2.scrollIntoViewIfNeeded();
    await btn2.click();
    await b.p.waitForTimeout(900);
    const after = await order(b.p);
    const say2 = await say(b.p);
    assert.notEqual(after, before, 'three known lengths still sort: ' + before + ' -> ' + after);
    assert.equal(/empty/i.test(say2), false, 'and the sorted queue is not told it is empty: "' + say2 + '"');
    await b.ctx.close();

    console.log('ok: empty queue says "' + emptySay + '" | three lengths sorted ' + before + ' -> ' + after);
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
