// Round 14945 (w2): pins for three behaviours that are true today and that a later round could quietly break.
//
//  1. The recently removed bin keeps 30 days: an entry older than that is dropped on load, the panel says so, and a
//     recent entry restores into the list it came from and leaves the bin.
//  2. Removing a queue row offers Undo, and Undo puts the row back.
//  3. A text export writes the rows the search left, not the ones it hid.
//
// None of these is a new rule - each was measured on this tree before the pin was written, so the file is a regression
// guard: it fails the day a round takes one of them away.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = 'AAAAAAAAAAA';

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

async function page(browser, origin, seed) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1200 }, acceptDownloads: true });
  await ctx.addInitScript((lib) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    if (!localStorage.getItem('vp-bin.v1')) localStorage.setItem('vp-bin.v1', JSON.stringify([
      { list: 'favs', at: Date.now() - 1000, item: { id: 'DDDDDDDDDDD', title: 'Bin recent one', dur: 600 } },
      { list: 'later', at: Date.now() - 31 * 864e5, item: { id: 'EEEEEEEEEEE', title: 'Bin old one', dur: 600 } },
    ]));
  } catch (e) {} }, seed || {
    queue: [{ id: 'AAAAAAAAAAA', title: 'Short one', dur: 240 }],
    favs: [{ id: 'CCCCCCCCCCC', title: 'Long one', dur: 1800 }],
    later: [], hist: [],
  });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  const downloads = [];
  p.on('download', async (d) => {
    const t = path.join('/tmp', 'round14945-' + downloads.length + '-' + d.suggestedFilename());
    try { await d.saveAs(t); downloads.push(t); } catch (e) {}
  });
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  return { ctx, p, downloads };
}

const store = (p) => p.evaluate(() => {
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  const bin = JSON.parse(localStorage.getItem('vp-bin.v1') || '[]');
  return { queue: (lib.queue || []).map((x) => x.id), favs: (lib.favs || []).map((x) => x.id), bin: bin.map((x) => x.item && x.item.id) };
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });

  // 1. the bin keeps 30 days, says so, and restores a recent entry
  const { ctx, p, downloads } = await page(browser, origin);
  const btn = await p.evaluate(() => { const b = document.getElementById('binBtn'); return b ? { text: (b.textContent || '').trim(), hidden: b.hidden } : null; });
  assert.ok(btn && btn.hidden === false, 'the bin has its chip: ' + JSON.stringify(btn));
  await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const panel = await p.evaluate(() => {
    const list = document.getElementById('binList');
    const pan = document.getElementById('binPanel');
    return {
      hidden: pan ? pan.hidden : null,
      text: list ? (list.textContent || '').replace(/\s+/g, ' ').trim() : '',
      restores: list ? Array.from(list.querySelectorAll('button')).filter((b) => /restore/i.test(b.textContent || '')).length : -1,
    };
  });
  assert.equal(panel.hidden, false, 'pressing the chip opens the bin: ' + JSON.stringify(panel).slice(0, 300));
  assert.equal(panel.restores, 1, 'the 31-day-old entry is gone and the recent one is there: ' + JSON.stringify(panel).slice(0, 300));
  assert.match(panel.text, /30 days/, 'the panel names the 30-day window: ' + JSON.stringify(panel).slice(0, 300));
  assert.doesNotMatch(panel.text, /Bin old one/, 'the entry older than 30 days is not listed: ' + JSON.stringify(panel).slice(0, 300));
  const before = await store(p);
  assert.deepEqual(before.bin, ['DDDDDDDDDDD'], 'the load dropped the old entry from the store too: ' + JSON.stringify(before));
  await p.evaluate(() => {
    const list = document.getElementById('binList');
    const b = Array.from(list.querySelectorAll('button')).find((x) => /restore/i.test(x.textContent || ''));
    if (b) b.click();
  });
  await p.waitForTimeout(800);
  const afterRestore = await store(p);
  assert.ok(afterRestore.favs.includes('DDDDDDDDDDD'), 'Restore puts the video back in Favourites: ' + JSON.stringify(afterRestore));
  assert.deepEqual(afterRestore.bin, [], 'and takes it out of the bin: ' + JSON.stringify(afterRestore));

  // 2. removing a queue row offers Undo, and Undo puts it back
  await p.evaluate(() => { const b = document.getElementById('binClose'); if (b) b.click(); });
  await p.waitForTimeout(300);
  const removed = await p.evaluate(() => {
    const li = document.querySelector('#queueList li');
    if (!li) return '(no queue row)';
    const b = Array.from(li.querySelectorAll('button')).find((x) => /^remove$/i.test((x.textContent || '').trim()));
    if (!b) return '(no remove chip)';
    b.click();
    return 'clicked';
  });
  assert.equal(removed, 'clicked', 'the queue row carries a Remove chip: ' + removed);
  await p.waitForTimeout(800);
  const gone = await store(p);
  assert.deepEqual(gone.queue, [], 'Remove takes the row out of the queue: ' + JSON.stringify(gone));
  const undo = await p.evaluate(() => {
    const b = document.querySelector('.vp-undo');
    if (!b) return '(no undo chip)';
    b.click();
    return 'clicked';
  });
  assert.equal(undo, 'clicked', 'the note offers an Undo: ' + undo);
  await p.waitForTimeout(800);
  const back = await store(p);
  assert.deepEqual(back.queue, [A], 'Undo puts the row back: ' + JSON.stringify(back));

  await ctx.close();

  // 3. a text export writes the rows the search left, not the ones it hid - its own page, so the restore above and the
  // removed row cannot colour it
  const three = await page(browser, origin, {
    queue: [], later: [], hist: [],
    favs: [{ id: 'AAAAAAAAAAA', title: 'Short one', dur: 240 }, { id: 'CCCCCCCCCCC', title: 'Long one', dur: 1800 }],
  });
  await three.p.evaluate(() => {
    const b = document.getElementById('libSearch') || document.querySelector('input[type=search]');
    if (b) { b.value = 'Short'; b.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  await three.p.waitForTimeout(900);
  await three.p.evaluate(() => { const b = document.getElementById('favTxtBtn'); if (b) b.click(); });
  await three.p.waitForTimeout(1500);
  assert.equal(three.downloads.length, 1, 'the export wrote one file: ' + JSON.stringify(three.downloads));
  const text = fs.readFileSync(three.downloads[0], 'utf8');
  assert.match(text, /Short one/, 'the file carries the row the search left: ' + text.slice(0, 200));
  assert.doesNotMatch(text, /Long one/, 'and not the row it hid: ' + text.slice(0, 200));
  await three.ctx.close();

  await browser.close(); srv.close();
  console.log('round14945: bin window and restore, queue Remove undo, and the filtered text export are pinned - ' + JSON.stringify({ panel: panel.text.slice(0, 120), afterRestore, back }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
