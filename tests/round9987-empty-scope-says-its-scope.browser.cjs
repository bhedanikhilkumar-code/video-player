// Round 9987 (worker 5): an empty scope has to say which scope is empty.
//
// Round 9986 measured the library on a fresh device: the search box says "Nothing saved yet to search. Play or save a video
// first." for the empty library, but tapping Queue, Playlists, Favourites, Watch later, Archived or History produced no
// message at all. A reader taps "Favourites" and the page says nothing - neither that the list is empty nor what fills it.
//
// This holds each chip to the search box's standard: after the tap, #libSearchMsg shows one visible line that names the
// scope the reader just chose, and it is a role=status region, so it is announced as well as shown.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

const SCOPES = ['Queue', 'Playlists', 'Favourites', 'Watch later', 'Archived', 'History'];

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
    // A device that has never played or saved anything, so every scope is genuinely empty.
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(700);

    const rows = await p.evaluate(() => document.querySelectorAll('#library .lib-item').length);
    assert.equal(rows, 0, 'this run needs an empty library, and it has ' + rows + ' rows');

    const seen = [];
    for (const label of SCOPES) {
      const chip = p.locator('#libScope button[data-scope]', { hasText: label }).first();
      await chip.scrollIntoViewIfNeeded();
      await chip.click();
      await p.waitForTimeout(250);
      const got = await p.evaluate(() => {
        const m = document.querySelector('#libSearchMsg');
        const b = m.getBoundingClientRect();
        return { text: (m.textContent || '').trim(), visible: b.height > 1 && getComputedStyle(m).display !== 'none',
          role: m.getAttribute('role'), pressed: [...document.querySelectorAll('#libScope button[data-scope]')]
            .filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => (x.textContent || '').trim()) };
      });
      assert.deepEqual(got.pressed, [label], label + ': the chip is the one that is pressed');
      assert.ok(got.visible, label + ': the library says something after the tap, instead of nothing');
      assert.ok(got.text.length > 0, label + ': the line is not empty');
      assert.ok(got.text.toLowerCase().includes(label.toLowerCase().split(' ')[0]),
        label + ': the line names the scope the reader chose (' + JSON.stringify(got.text) + ')');
      assert.equal(got.role, 'status', label + ': the line is a status region, so it is announced as well as shown');
      seen.push(label + ' -> ' + got.text);
    }
    console.log('ok: ' + seen.join(' | '));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
