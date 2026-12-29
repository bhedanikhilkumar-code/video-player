// Round 10290 (worker 5, finder ranking): the finder keeps the list's order.
//
// The shortcut finder hides rows and reports what is left. What it must not do is rearrange them: a person who has learned
// that the shortcut they want sits a few rows above another finds it by position as much as by name, and a finder that
// scored its matches would move it. This reads the matched rows in document order and asserts they are a subsequence of the
// full list, ascending, for two different words.
//
// The state is set, not reached: the list lives in <details id="scBox"> inside #controls, and the bundle unhides #controls
// only on the YouTube iframe path, so this harness (no network) unhides the panel and opens the details directly.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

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
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false;
      const d = document.getElementById('scBox'); if (d) d.open = true; });
    await p.waitForTimeout(400);

    const rows = () => p.evaluate(() => [...document.querySelectorAll('#scBox [id^=sc]')]
      .filter((e) => /^sc\d+$/.test(e.id) && e.getClientRects().length > 0)
      .map((e) => Number(e.id.slice(2))));

    const all = await rows();
    assert.ok(all.length >= 20, 'the list is open and shows its rows: ' + all.length);
    // the list's own order is whatever it is - rows created by later modules sit where they were inserted - so the property
    // is that filtering preserves that order, not that the numbers ascend
    const keepsOrder = (subset) => JSON.stringify(all.filter((n) => subset.indexOf(n) >= 0)) === JSON.stringify(subset);
    assert.equal(new Set(all).size, all.length, 'no row id appears twice in the list: ' + all.length);

    // The second word matters: a word that leaves one row cannot show a reorder at all, so the pair is a wide set and a
    // narrower one, both of which a scored ordering would visibly disturb (measured: "queue" 5 rows, "play" 9 rows).
    const sets = {};
    for (const word of ['queue', 'play']) {
      await p.locator('#scFind').fill(word);
      await p.waitForTimeout(500);
      const hit = await rows();
      sets[word] = hit;
      assert.ok(hit.length > 0, 'the word "' + word + '" leaves rows on screen: ' + hit.length);
      assert.equal(keepsOrder(hit), true, 'the rows "' + word + '" leaves keep the list\'s own order, not a scored one: ' + JSON.stringify(hit));
      const inList = hit.every((n) => all.indexOf(n) >= 0);
      assert.equal(inList, true, 'every row it leaves is one of the list\'s rows: ' + JSON.stringify(hit));
    }

    // the check is proved live rather than vacuous: move one matched row to the end of its list and confirm the property
    // notices, then put it back
    await p.locator('#scFind').fill('queue');
    await p.waitForTimeout(500);
    const planted = await p.evaluate(() => {
      const read = () => [...document.querySelectorAll('#scBox [id^=sc]')].filter((e) => /^sc\d+$/.test(e.id) && e.getClientRects().length > 0).map((e) => Number(e.id.slice(2)));
      const shown = [...document.querySelectorAll('#scBox [id^=sc]')].filter((e) => /^sc\d+$/.test(e.id) && e.getClientRects().length > 0);
      const first = shown[0], parent = first.parentNode, next = first.nextSibling;
      parent.appendChild(first);
      const moved = read();
      parent.insertBefore(first, next);           // put it back exactly where it was
      return { moved, restored: read() };
    });
    assert.equal(keepsOrder(planted.moved), false, 'the check notices a row moved out of its place: ' + JSON.stringify(planted.moved));
    assert.equal(keepsOrder(planted.restored), true, 'and the row was put back where it was: ' + JSON.stringify(planted.restored));
    await p.waitForTimeout(200);
    const q = await rows();
    await p.locator('#scFind').fill('');
    await p.waitForTimeout(500);
    const back = await rows();
    assert.deepEqual(back, all, 'clearing the box restores the whole list in its own order');

    console.log('ok: ' + all.length + ' rows; ' + Object.keys(sets).map((w) => '"' + w + '" leaves ' + sets[w].length + ' at ' + JSON.stringify(sets[w])).join('; ') + '; all in the list\'s own order, cleared restores ' + back.length);
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
