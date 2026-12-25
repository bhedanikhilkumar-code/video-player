// Round 10273 (worker 5, toast ordering): five notes fired at once, and what the queue does with them.
//
// The toast is one element and one queue. When more notes arrive than it can show, it must not show them all in a slow
// queue, and it must not swallow them in silence either: the rule measured here is that the first note shows, the next is
// dropped with a count in the following note's line, and the newest notes still get their turn in order.
//
// Measured (390x844, English), five notes fired in one task - Probe Alpha, Bravo, Charlie, Delta, Echo, each with a 1.2s
// life, reading the element every 400ms:
//
//   Probe Alpha
//   Probe Charlie - 1 earlier update skipped
//   Probe Delta
//   Probe Echo
//
// So Bravo is the one that was dropped, the count says so, and Charlie, Delta and Echo arrive in the order they were
// raised. A queue that showed all five would keep a person waiting; one that showed Alpha and Echo only would lose three
// without a word. This pins the middle: one dropped, counted, and the order kept.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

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
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(900);

    const read = () => p.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
    // Round 14018 (w11): the page raises its own notes at load - the Low-end mode offer sits in the toast for 12 s - and a
    // quiet queue is what this test measures the ordering of. Wait for the element to be clear before firing the probes,
    // so a startup note is not read as a missing probe. lowFxHinted above keeps the offer from being raised again.
    for (let i = 0; i < 40 && (await read()) !== ''; i++) await p.waitForTimeout(500);
    assert.equal(await read(), '', 'the toast is clear before the probes are fired');
    await p.evaluate(() => { window.__seen = []; });
    await p.evaluate(() => { ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo'].forEach((n) => window.toast('Probe ' + n, 1200)); });

    // read every 400ms and keep the distinct lines in the order they first appeared
    const seen = [];
    for (let i = 0; i < 16; i++) {
      await p.waitForTimeout(400);
      const line = await read();
      if (line && seen[seen.length - 1] !== line) seen.push(line);
    }
    const probes = seen.filter((l) => /^Probe /.test(l));

    assert.ok(probes.length >= 4, 'four or more notes were shown: ' + JSON.stringify(probes));
    assert.match(probes[0], /^Probe Alpha$/, 'the first note shows first: ' + JSON.stringify(probes[0]));
    assert.match(probes[1], /^Probe Charlie - 1 earlier update skipped$/, 'the dropped note is counted in the next line: ' + JSON.stringify(probes[1]));
    assert.match(probes[2], /^Probe Delta$/, 'the notes after it keep their order: ' + JSON.stringify(probes[2]));
    assert.match(probes[3], /^Probe Echo$/, 'and the last one arrives: ' + JSON.stringify(probes[3]));
    assert.ok(!probes.some((l) => /^Probe Bravo$/.test(l)), 'the dropped note is never shown on its own: ' + JSON.stringify(probes));

    console.log('ok: ' + JSON.stringify(probes));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
