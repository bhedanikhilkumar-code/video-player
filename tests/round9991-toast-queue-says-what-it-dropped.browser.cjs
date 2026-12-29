// Round 9991 (worker 5): the toast queue shows messages in order, and says so when it drops one.
//
// The toast box is one line, not a stack, and it holds at most three queued updates. Firing five in a row is the state that
// tests both halves: the ones that fit appear in the order they were fired, and the one the cap dropped is disclosed in the
// next line the reader sees ("- 1 earlier update skipped") instead of vanishing. A dropped message nobody is told about is
// the same defect as a copy that claims to have written and did not.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const FIRED = ['Alpha one', 'Bravo two', 'Charlie three', 'Delta four', 'Echo five'];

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
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);

    const fired = await p.evaluate((msgs) => {
      if (typeof window.toast !== 'function') return 'no toast function';
      for (const m of msgs) window.toast(m, 3000);
      return 'ok';
    }, FIRED);
    assert.equal(fired, 'ok', 'the page exposes the toast function this guard drives');

    // Sample the box until the queue drains, collecting each distinct line in the order it appeared.
    const shown = [];
    for (let i = 0; i < 24; i++) {
      await p.waitForTimeout(750);
      const line = await p.evaluate(() => { const b = document.querySelector('#vpToast'); return b ? (b.textContent || '').trim() : ''; });
      if (line && (shown.length === 0 || shown[shown.length - 1] !== line)) shown.push(line);
      if (shown.some((s) => /Echo five/.test(s))) break;
    }

    // Round 9997 (worker 5): the sentence is singular for one and plural for more - "1 earlier update skipped" but "2 earlier
  // updates skipped" - and this guard only knew the singular, so a run where an ambient notice took the box and the cap then
  // dropped two of the five read as a missing disclosure when the disclosure was right there.
  const disclosure = shown.find((s) => /earlier updates? skipped/.test(s));
    assert.ok(disclosure, 'a dropped update is disclosed rather than vanishing (saw: ' + JSON.stringify(shown) + ')');
    const skipped = Number((disclosure.match(/(\d+) earlier update/) || [])[1] || 0);
    assert.ok(skipped >= 1, 'the disclosure names how many updates were skipped: ' + JSON.stringify(disclosure));

    // Order: every fired message that was not dropped appears in the order it was fired, and exactly `skipped` did not.
    const shownMessages = shown.map((s) => (s.match(/^(Alpha one|Bravo two|Charlie three|Delta four|Echo five)/) || [])[1]).filter(Boolean);
    const firedOrder = FIRED.filter((m) => shownMessages.includes(m));
    assert.deepEqual(shownMessages, firedOrder, 'the messages that were shown came in the order they were fired');
    assert.equal(FIRED.length - shownMessages.length, skipped, 'exactly the disclosed number of messages never appeared');

    console.log('ok: shown ' + JSON.stringify(shown) + ' | disclosed ' + skipped + ' skipped');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
