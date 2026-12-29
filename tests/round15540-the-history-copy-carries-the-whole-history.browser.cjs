// Round w27 (lane w27, Recently watched): Copy list hands over the whole history, the way Favourites already does.
//
// Measured on 8d04a9883 (173.0.0) with a history of 400 videos - the list draws the last 20 and says "380 older entries
// stay on this device and are not shown":
//
//   Favourites, 400 rows (30 drawn)   Copy list -> 400 entries
//   Recently watched, 400 rows (20 drawn)  Copy list -> 20 entries      <- one app, two answers
//
// The chip reads "Copy list" on both cards, so the same words hand over the whole list on one card and a fifth of it on
// the other. This guard reads the clipboard, which is what the person gets.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');
const ROOT = process.env.VP_ROOT || process.cwd();
const assert = require('node:assert/strict');
const vid = (pre, i) => (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11);

function serve(root) {
  return http.createServer((q, r) => {
    try {
      const rel = new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html';
      const f = path.join(root, rel);
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
}

(async () => {
  const srv = serve(ROOT);
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: process.env.VP_CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1400 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  const p = await ctx.newPage();

  const hist = [];
  for (let i = 0; i < 400; i++) hist.push({ id: vid('h', i), title: 'Hist video ' + i, dur: 600 });
  hist[397].title = 'Zebra old A'; hist[398].title = 'Zebra old B'; hist[399].title = 'Zebra old C';
  const lib = { queue: [], favs: [], later: [], hist, playlists: [] };

  await p.goto(origin, { waitUntil: 'load' });
  await p.evaluate(({ lib }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { lib });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1700);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(500);

  const screen = () => p.evaluate(() => {
    const drawn = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const rows = Array.from(document.querySelectorAll('#histList li.lib-item')).filter(drawn).length;
    const notes = Array.from(document.querySelectorAll('#histList li')).filter((li) => !li.classList.contains('lib-item'))
      .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim());
    return { rows, note: notes.find((t) => /older entries/.test(t)) || '' };
  });
  const copy = async () => {
    await p.evaluate(() => { const b = document.getElementById('histCopyBtn'); if (b) b.click(); });
    await p.waitForTimeout(1200);
    return p.evaluate(async () => {
      let text = '';
      try { text = await navigator.clipboard.readText(); } catch (e) { return { error: String(e && e.message) }; }
      const lines = text.split('\n').filter((l) => l.trim());
      const entries = lines.filter((l) => /^\d+\. /.test(l));
      return { lines: lines.length, entries: entries.length, first: entries[0] || '', last: entries[entries.length - 1] || '' };
    });
  };

  // A: the card says it keeps 400 and draws 20.
  const a = await screen();
  console.log('A the card: ' + JSON.stringify(a));
  assert.equal(a.rows, 20, 'the history card draws its last 20 rows: ' + JSON.stringify(a));
  assert.match(a.note, /380 older entries/, 'and says the other 380 stay on the device: ' + JSON.stringify(a.note));

  // B: Copy list hands over all 400, not the 20 it draws.
  const b = await copy();
  console.log('B the copy: ' + JSON.stringify(b));
  assert.equal(b.error, undefined, 'the clipboard can be read back: ' + JSON.stringify(b));
  assert.equal(b.entries, 400, 'Copy list hands over the whole history the card says it keeps, not the rows it draws: '
    + JSON.stringify({ entries: b.entries, first: b.first, last: b.last, card: a.note }));
  assert.match(b.first, /^1\. Hist video 0/, 'the oldest row the device holds is in it: ' + JSON.stringify(b.first));
  assert.match(b.last, /^400\. Zebra old C/, 'and so is the newest: ' + JSON.stringify(b.last));

  // C: the screen does not change under the copy.
  const c = await screen();
  assert.equal(c.rows, 20, 'the card still draws its 20 rows after the copy: ' + JSON.stringify(c));

  // D: a word still narrows what is handed over - the three held rows it matches, and nothing else.
  await p.evaluate(() => { const b2 = document.querySelector('#libSearch'); b2.value = 'zebra'; b2.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(1700);
  const d = await copy();
  console.log('D the copy under a word: ' + JSON.stringify(d));
  assert.equal(d.entries, 3, 'with a word in the search box the copy carries the matches it finds in the held rows: '
    + JSON.stringify({ entries: d.entries, first: d.first, last: d.last }));

  console.log('PASS 8');
  await br.close();
  srv.close();
})().catch((e) => { console.error('HARNESS-FAIL ' + (process.argv[1] || '').split('/').pop() + ' phase=test :: ' + (e && e.message)); process.exit(1); });
