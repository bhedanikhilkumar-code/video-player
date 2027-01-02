// Round 9985 (worker 5): the finder's empty state, measured.
//
// An empty state is a state a reader meets, so it has to say what happened, say it once, say it to a screen reader too, and
// not pretend something happened. This walks the three states the finder can be in - open with everything, a query that
// matches nothing, and a query that matches - and asserts each:
//
//   open        the list has rows and the results counter is empty, because nothing has been typed yet
//   no match    a visible ".vp-pal-empty" carries "No matches."; the polite status region carries the same words; there is
//               exactly one copy a reader can see, so the message is not printed twice; Enter neither closes the dialog nor
//               claims to have opened anything
//   spaces only a query of spaces falls back to the whole list instead of claiming no matches
//   matches     the counter says how many of how many, so the reader knows the query narrowed something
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
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);

    const read = () => p.evaluate(() => {
      const pal = document.querySelector('#vpPal');
      const live = document.querySelector('#vpPalLive');
      const vis = (e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
        return b.width > 1 && b.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      const empties = [...pal.querySelectorAll('.vp-pal-empty')];
      return {
        open: !!document.querySelector('#vpPal[open]'),
        rows: [...pal.querySelectorAll('.vp-pal-item')].filter(vis).length,
        emptyText: empties.map((e) => (e.textContent || '').trim()),
        emptyVisible: empties.filter(vis).length,
        live: live ? (live.textContent || '').trim() : null,
        liveAttrs: live ? [live.getAttribute('aria-live'), live.getAttribute('role')] : null,
        counter: (pal.innerText || '').split('\n').map((s) => s.trim()).filter((s) => /\bmatch\b|\bresults?\b/.test(s)).slice(0, 2)
      };
    });

    await p.keyboard.press('Control+k');
    await p.waitForSelector('#vpPal[open]', { timeout: 15000 });
    const open = await read();
    assert.ok(open.rows > 0, 'open finder lists rows before anything is typed (' + open.rows + ')');
    assert.equal(open.emptyVisible, 0, 'no empty state is shown while the list has rows');

    await p.locator('#vpPalIn').fill('zzzqqqxxx');
    await p.waitForTimeout(350);
    const none = await read();
    assert.equal(none.rows, 0, 'a query that matches nothing leaves no rows');
    assert.equal(none.emptyVisible, 1, 'exactly one empty state is visible, not two copies of the same words');
    assert.deepEqual(none.emptyText.map((s) => s.replace(/\s+/g, ' ')), ['No matches.'], 'the empty state says what happened');
    assert.equal(none.live, 'No matches.', 'the polite status region carries the same words, so it is announced');
    assert.deepEqual(none.liveAttrs, ['polite', 'status'], 'the status region is still a polite status');

    await p.keyboard.press('Enter');
    await p.waitForTimeout(400);
    const afterEnter = await read();
    assert.equal(afterEnter.open, true, 'Enter on an empty list does not close the finder');
    assert.equal(afterEnter.rows, 0, 'Enter on an empty list opens nothing, and nothing pretends otherwise');
    assert.equal(afterEnter.live, 'No matches.', 'the announcement still says no matches after Enter');

    await p.locator('#vpPalIn').fill('   ');
    await p.waitForTimeout(300);
    const spaces = await read();
    assert.ok(spaces.rows > 0, 'a query of spaces falls back to the whole list (' + spaces.rows + ' rows)');
    assert.equal(spaces.emptyVisible, 0, 'a query of spaces does not claim there are no matches');

    await p.locator('#vpPalIn').fill('copy');
    await p.waitForTimeout(300);
    const some = await read();
    assert.ok(some.rows > 0, 'a real query lists rows');
    assert.ok(some.counter.some((s) => /\d+ of \d+/.test(s)), 'the counter says how many of how many matched: ' + JSON.stringify(some.counter));

    console.log('ok: open ' + open.rows + ' rows | no match says "' + none.emptyText[0] + '" once and announces it | Enter opens nothing | spaces ' + spaces.rows + ' rows | matches counter ' + JSON.stringify(some.counter));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
