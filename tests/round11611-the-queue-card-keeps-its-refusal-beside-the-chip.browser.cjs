// Round 11611 (worker 5, sorting): the queue card keeps its refusal beside the chip.
//
// This round adds no fix. Round 11609 landed the shared wrapper that puts every refusal beside the control that caused it,
// and the queue card's "Sort by length" refusal was one of the 34 sites that fix covers. This guard holds the queue card to
// it: tapping the chip with no learned lengths must put the sentence in the card, beside the chips, not at the top of the
// library panel.
//
// Measured twice, which is what makes it a pin rather than a guess: on the tree before 11609 the same run failed with "the
// refusal sentence appears somewhere in the queue card: []" - the sentence was 7,203 px above the chip's row, in #libError,
// and the page did not move. On 11609 it passes: the sentence lands 66 px below the chip.
//
// The state is set, not reached: the library section is collapsed at boot and this harness has no network, so the test
// opens the panel with the app's own window.vpExpandSection and scrolls the chip into view before it taps it. It proves
// the tap can reach the chip (elementFromPoint at the chip's centre is the chip) before it reads anything.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];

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
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(400);
    await p.locator('#sortLenQueueBtn').scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);

    const reach = await p.evaluate(() => {
      const b = document.getElementById('sortLenQueueBtn'); const r = b.getBoundingClientRect();
      const hit = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
      return { self: hit === b || b.contains(hit), hit: hit ? (hit.id || hit.tagName) : null, top: Math.round(r.top), vh: window.innerHeight };
    });
    assert.equal(reach.self, true, 'the probe can touch the chip before it reads anything: elementFromPoint returned ' + reach.hit + ', chip top ' + reach.top + ' of ' + reach.vh);

    const orderBefore = await p.evaluate(() => [...document.querySelectorAll('#queueList .lib-item')].map((e) => e.getAttribute('data-vid')));
    await p.locator('#sortLenQueueBtn').click();
    await p.waitForTimeout(800);

    const refusal = await p.evaluate(() => {
      const chip = document.getElementById('sortLenQueueBtn').getBoundingClientRect();
      const vh = window.innerHeight;
      // every line in the queue card that carries words, whether or not it is the one that used to hold this sentence
      const card = document.getElementById('musicQueue');
      const lines = [...card.querySelectorAll('p, span, div')].map((e) => {
        const t = (e.textContent || '').trim();
        if (!t || t.length > 200) return null;
        if (e.querySelector('button')) return null;            // a row of chips, not a line
        const r = e.getBoundingClientRect();
        return { id: e.id || '', text: t, top: Math.round(r.top), inView: r.bottom > 0 && r.top < vh };
      }).filter(Boolean).filter((x) => /learned once a video plays/i.test(x.text));
      const err = document.getElementById('libError');
      const er = err ? err.getBoundingClientRect() : null;
      return { lines, libError: { text: (err ? err.textContent : '').trim(), inView: !!er && er.bottom > 0 && er.top < vh, top: er ? Math.round(er.top) : null },
        chipTop: Math.round(chip.top), vh, order: [...document.querySelectorAll('#queueList .lib-item')].map((e) => e.getAttribute('data-vid')) };
    });

    assert.equal(refusal.lines.length > 0, true, 'the refusal sentence appears somewhere in the queue card: ' + JSON.stringify(refusal.lines) + ' (the panel line still says: "' + refusal.libError.text + '")');
    const shown = refusal.lines.filter((l) => l.inView);
    assert.equal(shown.length > 0, true, 'the refusal sentence is on screen when the chip is tapped: ' + JSON.stringify(refusal.lines) + ' chip top ' + refusal.chipTop + ' of ' + refusal.vh);
    shown.forEach((l) => {
      assert.ok(Math.abs(l.top - refusal.chipTop) < 120, 'the sentence lands in the chip\'s own row: "' + l.text.slice(0, 40) + '" at ' + l.top + ', chip at ' + refusal.chipTop);
    });
    assert.deepEqual(refusal.order, orderBefore, 'the refused sort left the queue exactly as it was: ' + JSON.stringify(refusal.order));

    // the line does not outlive the next tap in the card
    await p.locator('#sortAzQueueBtn').scrollIntoViewIfNeeded();
    await p.waitForTimeout(200);
    await p.locator('#sortAzQueueBtn').click();
    await p.waitForTimeout(700);
    const cleared = await p.evaluate(() => {
      const card = document.getElementById('musicQueue');
      const left = [...card.querySelectorAll('p, span, div')].map((e) => (e.textContent || '').trim())
        .filter((t) => t && t.length < 200 && /learned once a video plays/i.test(t));
      return { left, order: [...document.querySelectorAll('#queueList .lib-item')].map((e) => e.getAttribute('data-vid')) };
    });
    assert.equal(cleared.left.length, 0, 'a later tap in the queue card clears the old refusal: ' + JSON.stringify(cleared.left));
    assert.notDeepEqual(cleared.order, orderBefore, 'the A to Z tap did sort the queue, so the line was cleared by a tap that worked: ' + JSON.stringify(cleared.order));

    console.log('ok: the length-sort refusal showed at ' + shown[0].top + ' with the chip at ' + refusal.chipTop + ' (was ' + refusal.libError.top + ' at the panel top) | queue unchanged | cleared by the next tap, which sorted ' + cleared.order.join(','));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
