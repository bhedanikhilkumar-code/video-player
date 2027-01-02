// Round 14741 (w2): an emptied queue's heading drops its count.
//
// Measured on the base: a queue of three, removed row by row, ends with an empty store and an empty list - and the
// heading still reads "Up next (queue)(3)", stable two and a half seconds later. A single row removed once clears it,
// which is why this looked like a repaint race: the removal repainted the rows but not the count, and the count is
// written by renderCounts through the queue's own repaint.
//
// This guard removes every row one at a time on the real page and reads the heading, the store and the empty line; then
// pins the one-row case and a duplicated row, which must keep working.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const STUB = (id) => `<!doctype html><html><body><script>
  setTimeout(function(){ parent.postMessage(JSON.stringify({event:"onReady"}),"*");
    parent.postMessage(JSON.stringify({event:"initialDelivery", info:{duration:600, videoData:{video_id:${JSON.stringify(id)}, title:"Video "+${JSON.stringify(id)}}}}),"*"); }, 200);
</script>stub</body></html>`;
const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB', C = 'CCCCCCCCCCC';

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

async function page(browser, origin, queue) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((queue) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed would rewrite the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: queue, favs: [], later: [],
      hist: [{ id: 'AAAAAAAAAAA', dur: 600, ts: 1 }, { id: 'BBBBBBBBBBB', dur: 600, ts: 2 }, { id: 'CCCCCCCCCCC', dur: 600, ts: 3 }],
    }));
  } catch (e) {} }, queue);
  const handler = (r) => {
    const m = /\/embed\/([A-Za-z0-9_-]{11})/.exec(r.request().url());
    if (m) return r.fulfill({ status: 200, contentType: 'text/html', body: STUB(m[1]) });
    return r.abort('failed');
  };
  await ctx.route('**youtube.com/**', handler);
  await ctx.route('**youtube-nocookie.com/**', handler);
  await ctx.route('**googlevideo.com/**', handler);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  return { ctx, p };
}

const read = (p) => p.evaluate(() => {
  const h = document.getElementById('lhQueue');
  const count = h && h.parentNode ? h.parentNode.querySelector('.lib-count') : null;
  const list = document.getElementById('queueList');
  const rows = list ? Array.from(list.children).map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24)) : [];
  const st = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  const empty = list ? (list.textContent || '').indexOf('Queue is empty') >= 0 : false;
  return { count: count ? (count.textContent || '').trim() : '(no count node)', rows, store: (st.queue || []).length, empty };
});
const removeFirst = (p) => p.evaluate(() => {
  const list = document.getElementById('queueList');
  if (!list || !list.children.length) return false;
  const row = list.children[0];
  const rm = Array.from(row.querySelectorAll('button')).find((x) => /Remove/i.test(x.getAttribute('aria-label') || x.textContent || ''));
  if (!rm) return false;
  rm.click();
  return true;
});


// Round 14450 arms every list row's Remove: a second press inside 900 ms with the pointer not moved does nothing, so a
// rapid double press cannot take a video nobody aimed at. A person moving to the next row moves the pointer, so the
// guard moves it too, and waits past the arm - a press the page is built to ignore proves nothing about the heading.
const pressRemove = async (p, i) => {
  await p.mouse.move(40 + i * 40, 40 + i * 40);
  await p.waitForTimeout(60);
  const hit = await removeFirst(p);
  await p.waitForTimeout(1000);
  return hit;
};

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });

  // 1. three rows, removed one at a time: the heading must end with no count
  let { ctx, p } = await page(browser, origin, [{ id: A, title: 'A' }, { id: B, title: 'B' }, { id: C, title: 'C' }]);
  const start = await read(p);
  assert.equal(start.count, '(3)', 'three rows count as three before any removal: ' + JSON.stringify(start));
  for (let i = 0; i < 4; i++) { if (!(await pressRemove(p, i))) break; }
  await p.waitForTimeout(1500);
  let end = await read(p);
  assert.equal(end.store, 0, 'every row is gone from the store: ' + JSON.stringify(end));
  assert.equal(end.empty, true, 'the list says the queue is empty: ' + JSON.stringify(end));
  assert.equal(end.count, '', 'the heading carries no count over an empty queue: ' + JSON.stringify(end));
  await ctx.close();

  // 2. one row removed once still clears it
  ({ ctx, p } = await page(browser, origin, [{ id: A, title: 'A' }]));
  await pressRemove(p, 0);
  await p.waitForTimeout(300);
  end = await read(p);
  assert.equal(end.store, 0, 'the one row is gone: ' + JSON.stringify(end));
  assert.equal(end.count, '', 'and the heading carries no count: ' + JSON.stringify(end));
  await ctx.close();

  // 3. a duplicated row counts twice and both rows can go
  ({ ctx, p } = await page(browser, origin, [{ id: A, title: 'A' }, { id: A, title: 'A' }, { id: B, title: 'B' }]));
  const dup = await read(p);
  assert.equal(dup.count, '(3)', 'a duplicated row counts twice, as drawn: ' + JSON.stringify(dup));
  for (let i = 0; i < 4; i++) { if (!(await pressRemove(p, i))) break; }
  await p.waitForTimeout(1200);
  const dupEnd = await read(p);
  assert.equal(dupEnd.store, 0, 'both copies are removable: ' + JSON.stringify(dupEnd));
  assert.equal(dupEnd.count, '', 'and the heading ends with no count: ' + JSON.stringify(dupEnd));

  await browser.close(); srv.close();
  console.log('round14741: an emptied queue carries no count in its heading -', JSON.stringify({ start: start.count, end, dup: dup.count, dupEnd }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
