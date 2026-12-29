// Round 10271 (worker 5, filter chips): where is:short and is:long stop, pinned at the exact edges.
//
// The search box understands `is:short` and `is:long`. The code's own comment says a Short is a minute or less (round 5621
// folded the strict "under a minute" onto the same rule Hide shorts uses) and that long means ten minutes or more, counted
// only when the length is known. Measured here (390x844, English) on five rows seeded with lengths either side of both
// edges, through the backup import so the lengths ride the history rows the app reads:
//
//   0:45  short yes, long no
//   1:00  short yes (the boundary is inclusive)
//   9:59  neither
//  10:00  long yes (inclusive)
//  10:01  long yes
//
// A filter whose edges move silently is worse than one that is missing: a person uses it to find their one-minute clips
// and gets an empty list that looks like lost data. This pins both edges and the message that reports the count.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const T = Date.now();
const ROWS = [
  { id: 'a0000000001', title: 'FortyFive', dur: 45 },
  { id: 'a0000000002', title: 'OneMinute', dur: 60 },
  { id: 'a0000000003', title: 'NineFiftyNine', dur: 599 },
  { id: 'a0000000004', title: 'TenMinutes', dur: 600 },
  { id: 'a0000000005', title: 'TenOhOne', dur: 601 },
];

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
      buffer: Buffer.from(JSON.stringify({
        queue: ROWS.map((r) => ({ id: r.id, title: r.title })),
        favourites: [],
        history: ROWS.map((r, i) => ({ id: r.id, title: r.title, ts: T - 10000 + i * 1000, dur: r.dur })),
      }), 'utf8') });
    // Round 13501 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    const shown = () => p.evaluate(() => ({
      msg: ((document.querySelector('#libSearchMsg') || {}).textContent || '').trim(),
      rows: Array.from(document.querySelectorAll('#queueList .lib-item'))
        .filter((li) => li.offsetParent !== null)
        .map((li) => ((li.querySelector('.lib-open') || {}).textContent || '').replace(/Length[\s\S]*$/, '').trim().slice(0, 20)),
    }));

    const all = await shown();
    assert.equal(all.rows.length, 5, 'five rows are in the queue: ' + JSON.stringify(all.rows));

    await p.locator('#libSearch').fill('is:short');
    await p.waitForTimeout(700);
    const short = await shown();
    assert.deepEqual(short.rows.sort(), ['FortyFive', 'OneMinute'], 'is:short is a minute or less, both edges in: ' + JSON.stringify(short.rows));
    assert.match(short.msg, /Showing 2 of 5/, 'and it says how many it found: ' + JSON.stringify(short.msg));

    await p.locator('#libSearch').fill('is:long');
    await p.waitForTimeout(700);
    const long = await shown();
    assert.deepEqual(long.rows.sort(), ['TenMinutes', 'TenOhOne'], 'is:long is ten minutes or more, both edges in: ' + JSON.stringify(long.rows));
    assert.match(long.msg, /Showing 2 of 5/, 'and it says how many it found: ' + JSON.stringify(long.msg));

    await p.locator('#libSearch').fill('is:short is:long');
    await p.waitForTimeout(700);
    const both = await shown();
    assert.deepEqual(both.rows, [], 'a row cannot be both short and long: ' + JSON.stringify(both.rows));

    await p.locator('#libSearch').fill('');
    await p.waitForTimeout(600);
    const cleared = await shown();
    assert.equal(cleared.rows.length, 5, 'clearing brings every row back: ' + cleared.rows.length);

    console.log('ok: short ' + JSON.stringify(short.rows) + ' | long ' + JSON.stringify(long.rows)
      + ' | both ' + JSON.stringify(both.rows) + ' | msgs ' + JSON.stringify([short.msg, long.msg]));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
