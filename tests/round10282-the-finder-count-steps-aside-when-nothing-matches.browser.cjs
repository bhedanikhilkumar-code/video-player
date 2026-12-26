// Round 10282 (worker 5, finder): the shortcut finder's count line steps aside when nothing matches.
//
// The finder beside the shortcut list hides every row that does not match and reports what is left on one line, with a
// separate sentence for a word that matches nothing. Those two lines are mutually exclusive: the count describes rows on
// screen, so a word that leaves none must not leave the last word's count behind it.
//
// The state is set, not reached: the list lives in <details id="scBox"> inside #controls, and the bundle unhides #controls
// in exactly one place - the line that appends the YouTube iframe - so this harness (no network) cannot arrive at the
// state by loading a video. The test unhides #controls and opens the details directly and says so here, in its name and in
// its commit message. Only the arrival is stubbed.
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
    // the panel this harness cannot arrive at by loading a video: unhidden and opened directly, once
    await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false;
      const d = document.getElementById('scBox'); if (d) d.open = true; });
    await p.waitForTimeout(400);

    const state = () => p.evaluate(() => {
      const count = document.getElementById('scFindCount'), empty = document.getElementById('scFindEmpty');
      const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); return el.getClientRects().length > 0 && cs.display !== 'none'; };
      return { count: (count ? count.textContent : '').trim(), countShown: vis(count),
        empty: (empty ? empty.textContent : '').trim(), emptyShown: vis(empty),
        rows: [...document.querySelectorAll('#scBox [id^=sc]')].filter((e) => /^sc\d+$/.test(e.id) && e.getClientRects().length > 0).length };
    });

    await p.locator('#scFind').fill('queue'); await p.waitForTimeout(500);
    const match = await state();
    assert.ok(match.rows > 0, 'a word with matches leaves rows on screen: ' + match.rows);
    assert.equal(match.countShown, true, 'and the count line reports them: "' + match.count + '"');
    assert.match(match.count, new RegExp('^Showing (one|' + match.rows + ') of \\d+ shortcuts?\\.$'), 'the count names what is on screen: "' + match.count + '" against ' + match.rows + ' rows');
    assert.equal(match.emptyShown, false, 'the nothing-matches sentence stays out of the way: "' + match.empty + '"');

    await p.locator('#scFind').fill('zzz'); await p.waitForTimeout(500);
    const none = await state();
    assert.equal(none.rows, 0, 'a word with no matches leaves no row on screen: ' + none.rows);
    assert.equal(none.emptyShown, true, 'the sentence for that is on screen: "' + none.empty + '"');
    assert.equal(none.countShown, false, 'and the count line steps aside rather than keeping the last word\'s count: it read "' + none.count + '"');

    await p.locator('#scFind').fill(''); await p.waitForTimeout(500);
    const cleared = await state();
    assert.equal(cleared.countShown, false, 'an empty box shows no count: "' + cleared.count + '"');
    assert.equal(cleared.emptyShown, false, 'and no nothing-matches sentence: "' + cleared.empty + '"');

    console.log('ok: "' + match.count + '" over ' + match.rows + ' rows | no match: count hidden, sentence shown | cleared: both hidden');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
