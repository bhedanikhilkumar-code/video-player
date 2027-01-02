// Round 10276 (worker 5, finder): the shortcut finder shows the row it found, not just a count.
//
// STATE SET, NOT REACHED: this test unhides `#controls` and opens `<details id="scBox">` directly, because the bundle only
// unhides `#controls` on the line that appends the YouTube iframe, and this harness has no network. The state is one a
// person genuinely reaches - a link video loaded, the shortcut list open - and the rows are static markup that render as
// soon as the panel is shown, so the stub reproduces the state faithfully; only the arrival is stubbed.
//
// Measured (390x844, English), rows #sc1..#sc64:
//
//   no query   the count line is hidden, all 64 rows visible
//   "sort"     "Showing one of 64 shortcuts.", one row visible, and that row is the sorting shortcut
//   "pick"     "Showing 3 of 64 shortcuts.", three rows, each mentioning the word
//   "zzz"      no row, the count line hidden, "No shortcut matches that. Try another key or word." shown
//   cleared    all 64 rows back, count line quiet
//
// The row assertions are the point: a finder that reported "one of 64" while showing the wrong row would pass every
// count-based test and still send a person to the wrong shortcut.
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
    await p.waitForTimeout(900);

    // the stubbed arrival: show the controls panel and open the shortcut list
    await p.evaluate(() => {
      document.getElementById('controls').hidden = false;
      const d = document.getElementById('scBox'); if (d) d.open = true;
    });
    await p.waitForTimeout(500);

    /* w15 repair (guard triage): the list grew to 71 rows and this guard pinned the old 64 in its count line, so it went red
       with nothing wrong in the app. The total is read from the page now - the ids #sc1..#scN the finder itself enumerates. */
    const state = () => p.evaluate(() => {
      const count = document.getElementById('scFindCount');
      const empty = document.getElementById('scFindEmpty');
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id).filter((x) => /^sc\d+$/.test(x));
      const total = ids.length;
      const rows = [];
      for (let i = 1; i <= total; i++) {
        const row = document.getElementById('sc' + i);
        if (row && row.getClientRects().length > 0 && row.getBoundingClientRect().height > 0) {
          rows.push((row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70));
        }
      }
      return {
        count: count ? { text: (count.textContent || '').trim(), hidden: count.hidden } : null,
        empty: empty ? { text: (empty.textContent || '').trim(), hidden: empty.hidden } : null,
        rows,
        total,
      };
    });

    const start = await state();
    // 60 of the list's 64 rows carry a rect in this state; the other four are hidden by the list itself (platform-only or
    // inside a nested block), so the guard works from what is actually on screen and never from the total
    const ON_SCREEN = start.rows.length;
    assert.ok(ON_SCREEN >= 50, 'the list is on screen: ' + ON_SCREEN + ' rows');
    assert.equal(start.count.hidden, true, 'and the count line is quiet');

    await p.locator('#scFind').fill('sort');
    await p.waitForTimeout(600);
    const sort = await state();
    assert.equal(sort.rows.length, 1, 'one row matches "sort": ' + JSON.stringify(sort.rows));
    // w15 repair: the total is the app's own number, read from the sentence it prints, not a constant this guard carries.
    const totalMatch = /^Showing one of (\d+) shortcuts\.$/.exec(sort.count.text);
    assert.ok(totalMatch, 'the count line says how many shortcuts there are: ' + JSON.stringify(sort.count.text));
    const TOTAL_NOW = Number(totalMatch[1]);
    assert.ok(TOTAL_NOW >= 50, 'and the list really is a list: ' + TOTAL_NOW);
    assert.match(sort.rows[0], /sort/i, 'and the row it shows is the sorting shortcut: ' + JSON.stringify(sort.rows[0]));

    await p.locator('#scFind').fill('pick');
    await p.waitForTimeout(600);
    const pick = await state();
    assert.equal(pick.rows.length, 3, 'three rows match "pick": ' + JSON.stringify(pick.rows));
    assert.equal(pick.count.text, 'Showing 3 of ' + TOTAL_NOW + ' shortcuts.', 'the count says three of the same total: ' + JSON.stringify(pick.count.text));
    pick.rows.forEach((r) => assert.match(r, /pick/i, 'every row shown mentions the word: ' + JSON.stringify(r)));

    await p.locator('#scFind').fill('zzz');
    await p.waitForTimeout(600);
    const none = await state();
    assert.equal(none.rows.length, 0, 'no row matches "zzz": ' + JSON.stringify(none.rows));
    assert.equal(none.empty.hidden, false, 'and the empty sentence is shown');
    assert.match(none.empty.text, /No shortcut matches that\./, 'with the words that say so: ' + JSON.stringify(none.empty.text));
    assert.equal(none.count.hidden, true, 'the count line does not claim a match while nothing matches');

    await p.locator('#scFind').fill('');
    await p.waitForTimeout(600);
    const cleared = await state();
    assert.equal(cleared.rows.length, ON_SCREEN, 'clearing brings every row back: ' + cleared.rows.length);
    assert.equal(cleared.count.hidden, true, 'and the count line goes quiet again');

    console.log('PASS (state set, not reached): sort ' + JSON.stringify(sort.rows[0]) + ' | pick ' + pick.rows.length
      + ' rows | none ' + JSON.stringify(none.empty.text) + ' | cleared ' + cleared.rows.length + ' of ' + ON_SCREEN);
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
