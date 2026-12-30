// GUARD-BUDGET: 120 s - one boot and two queued links; measured ~25 s on this box 2026-12-27
// Round w30 (search): the words the list shows find the row, or "Nothing matches" is a lie about a row on screen.
//
// Measured on main 25157ff: two links queued with no title fetched, so both rows print a name of their own -
// "Video aaaaaaaaaaa" and "Video zzzzzzzzzzz". Typing "Video", "video" or "Video a" into the search box hid both rows
// and the status line said "Nothing matches. Try another word." - about rows the list was showing at that moment.
// Typing the id alone found them, which is how the hole showed: the match text held the stored title, the id and the
// custom name, but not the fallback name the row itself prints.
//
// The guard holds: the first word of a row's own visible name finds that row (both rows stay, and the line counts
// them), while a word the lists really do not contain still says "Nothing matches" - the sentence keeps its meaning.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', async (route) => { const u = route.request().url(); if (u.startsWith(origin)) return route.continue(); return route.abort(); });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    await p.evaluate(() => {
      document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-toggle[aria-expanded="false"]').forEach((b) => { try { b.click(); } catch (e) {} });
    });
    for (const id of ['aaaaaaaaaaa', 'zzzzzzzzzzz']) {
      await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=' + id);
      await p.locator('#queueBtn').click();
      await p.waitForTimeout(900);
    }
    const shown = () => p.evaluate(() => Array.from(document.querySelectorAll('#queueList li'))
      .filter((li) => li.querySelector('button.lib-open'))
      .map((li) => {
        const box = li.querySelector('button.lib-open span span') || li.querySelector('button.lib-open');
        return { name: (box.textContent || '').replace(/\s+/g, ' ').trim(), visible: !!li.offsetParent };
      }));
    const search = async (q) => {
      await p.evaluate((v) => { const i = document.getElementById('libSearch'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
      await p.waitForTimeout(700);
      return p.evaluate(() => ({
        msg: ((document.getElementById('libSearchMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
        shown: Array.from(document.querySelectorAll('#queueList li')).filter((li) => li.querySelector('button.lib-open') && li.offsetParent).length,
      }));
    };
    const rows = await shown();
    assert.equal(rows.length, 2, 'two links are queued: ' + JSON.stringify(rows));
    assert.ok(rows.every((r) => r.name), 'every queued row prints a name: ' + JSON.stringify(rows));
    const word = rows[0].name.split(/\s+/)[0];
    console.log('rows ' + JSON.stringify(rows) + ' -> searching the row\'s own first word ' + JSON.stringify(word));

    const hit = await search(word);
    console.log('word ' + JSON.stringify(word) + ': shown ' + hit.shown + ' line ' + JSON.stringify(hit.msg));
    assert.ok(!/Nothing matches/i.test(hit.msg), 'the line does not deny a row the list shows: ' + JSON.stringify(hit.msg));
    assert.equal(hit.shown, 2, 'both rows named with that word stay: ' + hit.shown);
    assert.ok(/Showing\s+2\s+of\s+2/.test(hit.msg), 'the line counts both rows: ' + JSON.stringify(hit.msg));

    const miss = await search('qqqzzz');
    console.log('miss qqqzzz: shown ' + miss.shown + ' line ' + JSON.stringify(miss.msg));
    assert.equal(miss.shown, 0, 'a word the lists do not hold hides every row');
    assert.ok(/Nothing matches/i.test(miss.msg), 'and the line still says so: ' + JSON.stringify(miss.msg));
    console.log('PASS the search finds the name the list shows');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
