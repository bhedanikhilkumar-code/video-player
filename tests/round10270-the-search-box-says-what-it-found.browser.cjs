// Round 10270 (worker 5, search box): what the search box says at each of its three states.
//
// The library search filters the queue as you type, and the line beside it reports what it found. Measured here (390x844,
// English), three titled rows seeded through the backup import:
//
//   no query    the message is empty, all three rows are visible
//   match       "Showing 1 of 3 · Queue 1", and one row is visible
//   no match    "Nothing matches. Try another word.", and no row is visible
//   cleared     the message is empty again and all three rows are back
//
// The empty state is the one that matters: a filter that finds nothing has to say so, and the row count has to come back
// when the query is cleared, or a person is left looking at an empty list that looks like lost data.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];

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

    const state = () => p.evaluate(() => ({
      msg: ((document.querySelector('#libSearchMsg') || {}).textContent || '').trim(),
      role: (document.querySelector('#libSearchMsg') || {}).getAttribute ? document.querySelector('#libSearchMsg').getAttribute('role') : null,
      visible: Array.from(document.querySelectorAll('#queueList .lib-item')).filter((li) => li.offsetParent !== null).length,
      total: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length,
    }));

    const start = await state();
    assert.equal(start.total, 3, 'three rows are in the queue');
    assert.equal(start.visible, 3, 'with no query every row is visible');
    assert.equal(start.msg, '', 'and the line is quiet: ' + JSON.stringify(start.msg));
    assert.equal(start.role, 'status', 'the line is a status region, so a change is announced: ' + JSON.stringify(start.role));

    await p.locator('#libSearch').fill('Zeb');
    await p.waitForTimeout(600);
    const match = await state();
    assert.match(match.msg, /Showing 1 of 3/, 'a match says how many it found: ' + JSON.stringify(match.msg));
    assert.equal(match.visible, 1, 'and exactly one row is visible: ' + match.visible);

    await p.locator('#libSearch').fill('zzz');
    await p.waitForTimeout(600);
    const none = await state();
    assert.match(none.msg, /Nothing matches/, 'no match says so rather than showing a blank list: ' + JSON.stringify(none.msg));
    assert.equal(none.visible, 0, 'no rows are visible');
    assert.equal(none.total, 3, 'and nothing was removed from the queue for it: ' + none.total);

    await p.locator('#libSearch').fill('');
    await p.waitForTimeout(600);
    const cleared = await state();
    assert.equal(cleared.msg, '', 'clearing the query quiets the line again: ' + JSON.stringify(cleared.msg));
    assert.equal(cleared.visible, 3, 'and every row comes back: ' + cleared.visible);

    console.log('ok: start ' + JSON.stringify(start.msg) + ' | match ' + JSON.stringify(match.msg) + ' | none ' + JSON.stringify(none.msg)
      + ' | cleared rows ' + cleared.visible + ' | role=' + start.role);
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
