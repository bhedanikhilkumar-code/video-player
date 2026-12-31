// Round 10005 (worker 5): the queue progress bar, in the states a queue actually passes through.
//
// The queue carries a slim bar above the list with a count on it ("0 / 3") and a fill that advances as the queue does;
// its own comment says it is hidden while the queue is empty. Three ways that claim can be false, and none of them is
// caught by a sort or a filter test:
//
//   an empty queue that still shows the bar            - a bar with nothing to count
//   a bar that claims progress nobody made             - a non-zero fill at 0 played
//   a denominator that stops following the queue       - "0 / 3" after a row was removed
//
// Measured here (390x844, English), seeded through the backup import and then emptied again through the rows' own
// Remove chips:
//   empty            hidden
//   three rows       shown, "0 / 3", fill 0px wide
//   one removed      shown, "0 / 2"
//   all removed      hidden again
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
    // The import asks first; the row Remove chips may ask too, so answer anything.
    await p.evaluate(() => { window.vpConfirm = async () => true; });

    const prog = () => p.evaluate(() => {
      const g = document.querySelector('#qProg'), f = document.querySelector('#qProgFill'), t = document.querySelector('#qProgTxt');
      const shown = (e) => { if (!e) return false; const s = getComputedStyle(e); return !e.hidden && s.display !== 'none' && s.visibility !== 'hidden'; };
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return {
        shown: shown(g),
        text: (t ? t.textContent : '').trim(),
        fill: f ? parseFloat(getComputedStyle(f).width) || 0 : -1,
        rows: (lib.queue || []).length,
      };
    });

    const empty = await prog();
    assert.equal(empty.rows, 0, 'the library starts empty');
    assert.equal(empty.shown, false, 'an empty queue hides the bar: ' + JSON.stringify(empty));

    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    // Round 13501 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    // Round 14756 (w12): this slept 1500 ms and then read the bar. It waits for the bar to say what the assertions are
    // about, so a loaded box cannot make it read an empty one - and the guard no longer pays the sleep.
    await p.waitForFunction(() => { const g = document.querySelector('#qProg'), t = document.querySelector('#qProgTxt');
      if (!g || !t) return false; const st = getComputedStyle(g);
      if (g.hidden || st.display === 'none' || st.visibility === 'hidden') return false;
      return /[0-9]+ *\/ *[0-9]+/.test((t.textContent || '').trim()); }, null, { timeout: 15000 });

    const three = await prog();
    assert.equal(three.rows, 3, 'three rows seeded');
    assert.equal(three.shown, true, 'a queue with rows shows the bar: ' + JSON.stringify(three));
    assert.equal(three.text, '0 / 3', 'nothing has played yet, so the count says so: ' + JSON.stringify(three.text));
    assert.equal(three.fill, 0, 'no progress is claimed before anything played: ' + three.fill + 'px');

    // Remove one row through its own chip: the denominator follows the queue
    await p.locator('#queueList button[aria-label="Remove: Apple"]').click();
    await p.waitForTimeout(700);
    const two = await prog();
    assert.equal(two.rows, 2, 'the remove chip took one row: ' + two.rows);
    assert.equal(two.text, '0 / 2', 'the count follows the queue: ' + JSON.stringify(two.text));

    // Empty it again: the bar goes away rather than sitting at 0 / 0
    for (const title of ['Zebra', 'Mango']) {
      await p.locator('#queueList button[aria-label="Remove: ' + title + '"]').click();
      await p.waitForTimeout(500);
    }
    const back = await prog();
    assert.equal(back.rows, 0, 'the queue is empty again');
    assert.equal(back.shown, false, 'an emptied queue hides the bar again rather than showing 0 / 0: ' + JSON.stringify(back));

    console.log('ok: empty hidden | three ' + JSON.stringify(three.text) + ' fill ' + three.fill + 'px | after one removed '
      + JSON.stringify(two.text) + ' | emptied hidden=' + back.shown);
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
