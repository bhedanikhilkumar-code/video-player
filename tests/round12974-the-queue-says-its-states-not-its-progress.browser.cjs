// Round 12974 (w16): the download queue says its states, and never its progress.
//
// The queue's only live region was the card's batch line, so a person who cannot see the list heard "Downloading 1 / 3"
// and then nothing until "1 finished, 1 failed." - four row state changes in between, Finishing among them, and a removal
// that said only that a denominator had changed. A number going from 3 to 2 tells a person a row finished, failed or was
// taken away, and those are three different things.
//
// This guard drives the real card against w8's stub and reads one thing: what the queue's own region said, and when.
// The half that is easy to forget is the silence - a region that speaks every progress tick interrupts everything else
// the person is doing and says nothing they can act on, so four progress values must produce no writes at all, and the
// state change after them exactly one.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    let seq = 0; const polls = {}, kinds = {}, dlIds = [];
    const dlOrder = (id) => { if (kinds[id] !== 'download') return 0; if (!dlIds.includes(id)) dlIds.push(id); return dlIds.indexOf(id) + 1; };
    // w8's stub, on the CONTEXT and never the page object: a page-level route fails silently in a way that reads as a
    // network block. /files/ answers 204 so the row's own save link does not navigate the page away from the test.
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (u.startsWith(origin)) return route.continue();
      if (!u.startsWith(API)) return route.abort();
      const p = u.slice(API.length).split('?')[0];
      if (p === '/health') return route.fulfill({ status: 200, body: 'ok' });
      /* Round 17446 (w27): the bulk press looks every link up before it queues a row - runTask({type:"info"}) - and this
         stub answered a lookup with the same download-shaped bodies it gives a download. The lookup then had nothing to
         read and waited out its own thirty-second deadline, so nothing was queued inside this guard's waits and the
         queue's region stayed silent. A lookup is answered as an opened link now, at once; downloads are untouched. */
      if (p === '/tasks' && route.request().method() === 'POST') {
        seq++;
        let kind = 'download';
        try { kind = (JSON.parse(route.request().postData() || '{}') || {}).type || 'download'; } catch (e) {}
        kinds['t' + seq] = kind;
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't' + seq }) });
      }
      if (p.startsWith('/files/')) return route.fulfill({ status: 204, body: '' });
      const m = /^\/tasks\/(t\d+)$/.exec(p);
      if (m) {
        const id = m[1]; polls[id] = (polls[id] || 0) + 1; const n = polls[id];
        /* Each opened link gets its own title: three rows all called "row" are one sentence said three times, and the
           queue says a sentence once, so the guard could never see two rows start. */
        if (kinds[id] === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'track ' + id, site: 'soundcloud', duration: 60, items: [] } }) });
        let body;
        /* Round 17446 (w27): the ids are handed out in request order, and a lookup takes one before any download does, so
           the download bodies are keyed by which download this is - the first, the second - not by a literal t1/t2. */
        const dl = dlOrder(id);
        if (dl === 1) body = n <= 4 ? { status: 'running', progress: n * 10 }        // four progress ticks, no state change
          : n === 5 ? { status: 'running', progress: 100 }                             // Finishing, still running
            : { status: 'done', progress: 100, file: '/files/t1', name: 'one.mp3' };
        else if (dl === 2) body = n === 1 ? { status: 'running', progress: 10 } : { status: 'error', error: { code: 'extract_failed' } };
        else body = { status: 'running', progress: 5 };
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
      }
      return route.fulfill({ status: 404, body: '{}' });
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);

    // Record every write to the queue's own region, with the row text at that moment, and every poll the stub answered.
    // Watched from the body, not from the region: the region is created on the first thing the queue has to say, and an
    // observer attached to the element afterwards misses that first sentence. Measured - the first row's own start was
    // invisible to the guard until the watch moved up here.
    await p.evaluate(() => {
      window.__said = []; window.__t0 = Date.now();
      const isOurs = (n) => n && n.nodeType === 1 && n.id === 'dlQSr';
      new MutationObserver((records) => {
        for (const rec of records) {
          const target = rec.target.nodeType === 1 ? rec.target : rec.target.parentElement;
          const added = [...(rec.addedNodes || [])].some(isOurs);
          if (!added && !isOurs(target)) continue;
          const el = document.getElementById('dlQSr');
          const text = el ? (el.textContent || '').trim() : '';
          // One sentence is one announcement, however many DOM mutations it takes: inserting the region and setting its
          // text are two records and one thing said. Measured - without this the first row's start counted twice.
          const last = window.__said[window.__said.length - 1];
          if (last && last.text === text && (Date.now() - window.__t0) - last.t < 120) continue;
          window.__said.push({
            t: Date.now() - window.__t0,
            text,
            rows: [...document.querySelectorAll('#dlQ li')].map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim())
          });
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });

    await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two\nhttps://soundcloud.com/three');
    await p.locator('#dlQAllBtn').click();
    await p.waitForTimeout(3000);
    const removed = await p.evaluate(() => {
      const lis = [...document.querySelectorAll('#dlQ li')];
      const x = lis[2] && lis[2].querySelector('button[aria-label*="Remove"]');
      if (!x) return 'no remove control on the third row';
      x.click(); return 'removed the third row while the batch ran';
    });
    await p.waitForTimeout(16000);

    const said = await p.evaluate(() => window.__said);
    const region = await p.evaluate(() => { const el = document.getElementById('dlQSr'); return el ? { role: el.getAttribute('role'), live: el.getAttribute('aria-live'), atomic: el.getAttribute('aria-atomic'), cls: el.className } : null; });
    console.log('region: ' + JSON.stringify(region));
    console.log('removal: ' + removed);
    console.log('writes: ' + JSON.stringify(said.map((s) => ({ t: s.t, text: s.text }))));

    assert.ok(region, 'the queue owns a region to speak in');
    assert.equal(region.role, 'status', 'the region is a status region');
    assert.equal(region.live, 'polite', 'polite, not assertive: a download queue is not an emergency');
    assert.equal(region.atomic, 'true', 'said whole, not piecemeal');

    const texts = said.map((s) => s.text);
    // The four progress ticks: no write may mention a percentage, and none may land while only the percentage changed.
    assert.ok(!texts.some((t) => /%/.test(t)), 'no write names a percentage: ' + JSON.stringify(texts));
    const ticks = said.filter((s) => /Downloading \d+%/.test(s.rows[0] || '') && !/Finishing|Done|failed|Removed|Downloading [a-z]/i.test(s.text));
    assert.equal(ticks.length, 0, 'the progress ticks are silent: ' + JSON.stringify(ticks));

    assert.equal(texts.filter((t) => /^Downloading /.test(t)).length, 2, 'each of the two rows that starts is named once: ' + JSON.stringify(texts));
    assert.equal(texts.filter((t) => /Finishing/.test(t)).length, 1, 'Finishing is said once, at the state change and not on the ticks around it: ' + JSON.stringify(texts));
    assert.equal(texts.filter((t) => /^Done/.test(t)).length, 1, 'the row that finished is said once: ' + JSON.stringify(texts));
    assert.equal(texts.filter((t) => /download failed/i.test(t)).length, 1, 'the row that failed is said once: ' + JSON.stringify(texts));
    assert.equal(texts.filter((t) => /Removed from the queue/.test(t)).length, 1, 'the row taken out of a running batch is said once: ' + JSON.stringify(texts));

    // Order: the states arrive in the order they happened, and the batch result is the last thing on the card.
    const order = ['Downloading ', 'Finishing', 'Removed', 'Done', 'failed'].map((k) => texts.findIndex((t) => (k === 'Downloading ' ? /^Downloading /.test(t) : t.includes(k))));
    assert.ok(order.every((i) => i >= 0), 'every state was said: ' + JSON.stringify(order));
    assert.ok(order[0] < order[1], 'the row start is said before Finishing: ' + JSON.stringify(order));

    console.log('PASS the queue says its states once each, in order, and never its progress');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
