// Round 10274 (worker 5, filter chips): is:pinned finds the pinned row, and nothing else.
//
// The search box understands `is:pinned`. Measured (390x844, English) on three queue rows with the first one pinned in the
// backup file - the pin rides the row in the store, so the seed is the same shape a person's own queue has:
//
//   is:pinned          "Showing 1 of 3" - only the pinned row, and the pinned row is the one shown
//   is:queued          all three rows
//   is:new             all three rows (nothing has been played here)
//   is:pinned zzz      "Nothing matches. Try another word." - the operator plus an unmatched word is the empty state, not
//                      a silently ignored word, and the sentence names the word as the thing to change
//
// The last line is the one worth pinning: an operator that quietly dropped the rest of the query would look like a filter
// that works while it answers a different question.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra', pin: true }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];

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
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    // Round 13501 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    const shown = () => p.evaluate(() => ({
      msg: ((document.querySelector('#libSearchMsg') || {}).textContent || '').trim(),
      rows: Array.from(document.querySelectorAll('#queueList .lib-item'))
        .filter((li) => li.offsetParent !== null)
        .map((li) => ((li.querySelector('.lib-open') || {}).textContent || '').replace(/Length[\s\S]*$/, '').trim().slice(0, 12)),
    }));

    const start = await shown();
    assert.equal(start.rows.length, 3, 'three rows are in the queue');

    await p.locator('#libSearch').fill('is:pinned');
    await p.waitForTimeout(700);
    const pinned = await shown();
    assert.deepEqual(pinned.rows, ['Zebra'], 'is:pinned finds the pinned row and only it: ' + JSON.stringify(pinned.rows));
    assert.match(pinned.msg, /Showing 1 of 3/, 'and says how many: ' + JSON.stringify(pinned.msg));

    await p.locator('#libSearch').fill('is:queued');
    await p.waitForTimeout(700);
    const queued = await shown();
    assert.equal(queued.rows.length, 3, 'is:queued finds all three: ' + JSON.stringify(queued.rows));

    await p.locator('#libSearch').fill('is:new');
    await p.waitForTimeout(700);
    const fresh = await shown();
    assert.equal(fresh.rows.length, 3, 'is:new finds all three when nothing has played: ' + JSON.stringify(fresh.rows));

    await p.locator('#libSearch').fill('is:pinned zzz');
    await p.waitForTimeout(700);
    const none = await shown();
    assert.deepEqual(none.rows, [], 'an operator plus an unmatched word finds nothing: ' + JSON.stringify(none.rows));
    // two empty-state sentences exist: "Nothing matches these rules." for an operator-only query, and this one, which
    // names the word as the thing to change - the right sentence for a query whose failing half is a word
    assert.match(none.msg, /Nothing matches\. Try another word\./, 'and says so rather than ignoring the word: ' + JSON.stringify(none.msg));

    await p.locator('#libSearch').fill('');
    await p.waitForTimeout(600);
    const cleared = await shown();
    assert.equal(cleared.rows.length, 3, 'clearing brings every row back: ' + cleared.rows.length);

    console.log('ok: pinned ' + JSON.stringify(pinned.rows) + ' | queued ' + queued.rows.length + ' | new ' + fresh.rows.length
      + ' | pinned+zzz ' + JSON.stringify(none.msg));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
