// Round 13024 (w16): a sentence keeps its full stop when it stands alone, and loses it when a name follows.
//
// Round 12974 joined each row's name to a sentence written with its own full stop, so a screen reader was told "Removed
// from the queue.: soundcloud.com" and "The download failed.: soundcloud.com" - heard, a full stop followed by a colon.
// The sentences stay as they are, because the card prints them whole elsewhere; the join takes the stop off, in all three
// languages (Hindi ends on a danda, Gujarati and English on a full stop).
//
// This guard reads what the queue actually says through its own region and refuses a full stop or a danda immediately
// before the colon. It also proves it is not vacuous: each of the three sentences must still have been said, so a region
// that fell silent would fail here rather than pass quietly.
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
    let seq = 0, dseq = 0; const polls = {};
    // w8's stub, on the CONTEXT and never the page object: a page-level route fails silently in a way that reads as a
    // network block. /files/ answers 204 so the row's own save link does not navigate the page away from the test.
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (u.startsWith(origin)) return route.continue();
      if (!u.startsWith(API)) return route.abort();
      const p = u.slice(API.length).split('?')[0];
      if (p === '/health') return route.fulfill({ status: 200, body: 'ok' });
      // Round 14731 (w5): the bulk "Queue links" press opens each link before it queues it (round 13968), and this stub
      // answered every POST /tasks with the one slow task below - so three pasted links spent their whole window inside the
      // first lookup, no row was ever queued, and the guard failed on "the queue said its states at all: []" over an app
      // that was working exactly as designed. An info lookup now answers at once with a title, and the download tasks keep
      // the t1 (slow, then done) and t2 (fails) ids this guard's two sentences depend on.
      if (p === '/tasks' && route.request().method() === 'POST') {
        let body = {}; try { body = JSON.parse(route.request().postData() || '{}'); } catch (eB) {}
        if (body.type === 'info') { seq++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i' + seq }) }); }
        dseq++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't' + dseq }) });
      }
      const mi = /^\/tasks\/(i\d+)$/.exec(p);
      if (mi) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'one' } }) });
      if (p.startsWith('/files/')) return route.fulfill({ status: 204, body: '' });
      const m = /^\/tasks\/(t\d+)$/.exec(p);
      if (m) {
        const id = m[1]; polls[id] = (polls[id] || 0) + 1; const n = polls[id];
        let body;
        if (id === 't1') body = n <= 1 ? { status: 'running', progress: n * 10 }
            : { status: 'done', progress: 100, file: '/files/t1', name: 'one.mp3' };
        else if (id === 't2') body = n === 1 ? { status: 'running', progress: 10 } : { status: 'error', error: { code: 'extract_failed' } };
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
    assert.ok(texts.length >= 4, 'the queue said its states at all: ' + JSON.stringify(texts));
    assert.ok(!texts.some((t) => /[.\u0964]\s*:/.test(t)),
      'no sentence is joined to a name after its own full stop: ' + JSON.stringify(texts));
    // not vacuous: the two sentences that carry a full stop must have been said, and a name must follow each of them.
    assert.ok(texts.some((t) => /^Removed from the queue: \S/.test(t)), 'the removal sentence names the row: ' + JSON.stringify(texts));
    assert.ok(texts.some((t) => /^The download failed: \S/.test(t)), 'the failure sentence names the row: ' + JSON.stringify(texts));

    console.log('PASS every sentence keeps its words and loses its full stop before a name');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
