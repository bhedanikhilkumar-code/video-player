// GUARD-BUDGET: 40 s - it boots the page once, fails one row and finishes another against the stub, and watches the
// region for about 12 s
// Round 13059 (w16): the retry chip arrives said.
//
// A download that fails puts the "Retry failed" chip in the queue head, and the chip said nothing. The failure itself is
// announced ("The download failed: name"); the remedy appearing beside it was not. Measured on the landed tree with one
// row failing and one finishing, the queue's region said the four row states and not one word when the chip went from
// hidden to visible.
//
// The guard fails the first row and finishes the second against w8's stub, and requires the region to say the chip has
// arrived, once, with the failure sentence still there.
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
    let seq = 0;
    /* Round 17471 (w27): the bulk press opens every link with runTask({type:"info"}) before it queues a row, and this
       stub answered a lookup with a download body - so the lookup read nothing, waited out its own deadline, no row was
       ever queued and the retry chip could not arrive. A lookup is answered as an opened link now; the download bodies
       are keyed by which download this is, because a lookup takes a task id before any download does. */
    const kinds = {}, dlIds = [];
    const dlOrder = (id) => { if (kinds[id] !== 'download') return 0; if (!dlIds.includes(id)) dlIds.push(id); return dlIds.indexOf(id) + 1; };
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      const p = new URL(u).pathname;
      if (!u.startsWith(origin)) {
        if (p === '/tasks' && route.request().method() === 'POST') {
          seq++;
          let kind = 'download';
          try { kind = (JSON.parse(route.request().postData() || '{}') || {}).type || 'download'; } catch (e) {}
          kinds['t' + seq] = kind;
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't' + seq }) });
        }
        const m = /^\/tasks\/(t\d+)$/.exec(p);
        if (m) {
          if (kinds[m[1]] === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'track ' + m[1], site: 'soundcloud', duration: 60, items: [] } }) });
          if (dlOrder(m[1]) === 1) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: 'the server could not make this one' }) });
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, file: '/files/t2', name: 'two.mp3' }) });
        }
        return route.fulfill({ status: 404, body: '{}' });
      }
      return route.continue();
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);

    await p.evaluate(() => {
      window.__said = [];
      const isOurs = (n) => n && n.nodeType === 1 && n.id === 'dlQSr';
      // Read each mutation's own text, not the region's current text: two announcements can land in one task, and the
      // second would hide the first from a callback that only ever looks at what the region says now.
      new MutationObserver((records) => {
        for (const rec of records) {
          const target = rec.target.nodeType === 1 ? rec.target : rec.target.parentElement;
          const addedNodes = [...(rec.addedNodes || [])];
          const isOursAdded = addedNodes.some(isOurs);
          if (!isOursAdded && !isOurs(target)) continue;
          const text = (addedNodes.length ? addedNodes.map((n) => n.textContent || '').join('') : (rec.target.textContent || '')).trim();
          const last = window.__said[window.__said.length - 1];
          if (!text || (last && last === text)) continue;
          window.__said.push(text);
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });

    await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two');
    await p.locator('#dlQAllBtn').click();
    await p.waitForTimeout(11000);

    const texts = await p.evaluate(() => window.__said);
    const chips = await p.evaluate(() => { const b = document.getElementById('dlQRetry'); return b ? { hidden: b.hidden, text: (b.textContent || '').trim() } : null; });
    console.log('region said: ' + JSON.stringify(texts));
    console.log('retry chip: ' + JSON.stringify(chips));
    assert.ok(chips && chips.hidden === false, 'the chip is on screen for the failure: ' + JSON.stringify(chips));
    assert.ok(texts.some((t) => /The download failed/i.test(t)), 'the failure itself is said: ' + JSON.stringify(texts));
    /* Round 17471 (w27): the chip says its own words - "Tap the Retry failed button to try again." - and the pin asked
       for a shorter phrase the app never says, so a chip that did arrive read as a chip that never spoke. */
    const said = texts.filter((t) => /Tap the Retry failed button to try again/i.test(t));
    assert.equal(said.length, 1, 'the chip says it has arrived, once: ' + JSON.stringify(texts));
    assert.ok(!texts.some((t) => /%/.test(t)), 'and no percentage is ever said: ' + JSON.stringify(texts));
    console.log('PASS the retry chip arrives said, once');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
