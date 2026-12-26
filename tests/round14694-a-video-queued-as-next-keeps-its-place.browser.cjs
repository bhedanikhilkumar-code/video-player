// Round 14694 (w2): a video queued as next keeps its place when the library saves.
//
// Measured on the base: queue [A,B,C] with A playing, D pasted and "+ Play next" pressed - the handler builds
// [A,D,B,C] (instrumented) and the store ends as [A,B,D,C], because the library merge ties the new row with the row it
// pushed down and breaks the tie by id. The toast says "Queued to play next" and B plays next.
//
// This guard drives the real page with a stub player and pins three things:
//   1. [A,B,C] with A playing, D queued as next -> the store reads [A,D,B,C]
//   2. a second tab put E in the store (this tab never had it) -> the store reads [A,D,B,C,E]
//   3. the tab's order survives a later save -> still [A,D,B,C] after another video is played
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB', C = 'CCCCCCCCCCC', D = 'DDDDDDDDDDD', E = 'EEEEEEEEEEE';
const STUB = (id) => `<!doctype html><html><body><script>
  setTimeout(function(){ parent.postMessage(JSON.stringify({event:"onReady"}),"*");
    parent.postMessage(JSON.stringify({event:"initialDelivery", info:{duration:600, videoData:{video_id:${JSON.stringify(id)}, title:"Video "+${JSON.stringify(id)}}}}),"*"); }, 200);
</script>stub</body></html>`;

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

async function page(browser, origin) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, and an unguarded seed would overwrite the
    // store on a reload and look like the app losing rows
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'AAAAAAAAAAA', title: 'Video A' }, { id: 'BBBBBBBBBBB', title: 'Video B' }, { id: 'CCCCCCCCCCC', title: 'Video C' }],
      favs: [], later: [],
      hist: [{ id: 'AAAAAAAAAAA', dur: 600, ts: 2001 }, { id: 'BBBBBBBBBBB', dur: 600, ts: 2002 }, { id: 'CCCCCCCCCCC', dur: 600, ts: 2003 }],
    }));
  } catch (e) {} });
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

const storeQueue = (p) => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id));
const playFromBox = async (p, id) => { await p.fill('#linkInput', id); await p.click('#loadBtn'); await p.waitForTimeout(1300); };
const queueNext = async (p, id) => { await p.fill('#linkInput', id); await p.click('#queueNextBtn'); await p.waitForTimeout(700); };

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });

  // 1. a video queued as next keeps the place the handler gave it
  let { ctx, p } = await page(browser, origin);
  await playFromBox(p, A);
  await queueNext(p, D);
  let q = await storeQueue(p);
  assert.equal(q.join(','), [A, D, B, C].join(','),
    'a video queued as next sits right after the playing one in the store, not one row later: ' + JSON.stringify(q));

  // 3. the tab's order survives the next save (the merge must not rewrite it back)
  await p.evaluate(() => { const list = document.getElementById('queueList'); if (list && list.children[1]) { const b = list.children[1].querySelector('button') || list.children[1]; b.click(); } });
  await p.waitForTimeout(1300);
  q = await storeQueue(p);
  assert.equal(q.join(','), [A, D, B, C].join(','), 'the order stays through a later save: ' + JSON.stringify(q));
  await ctx.close();

  // 2. a row only the other tab has is kept, and the order is not disturbed
  ({ ctx, p } = await page(browser, origin));
  await playFromBox(p, A);
  await p.evaluate((E) => {
    const st = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    st.queue = (st.queue || []).concat([{ id: E, title: 'Video E' }]);
    localStorage.setItem('vp-library.v1', JSON.stringify(st));
  }, E);
  await queueNext(p, D);
  q = await storeQueue(p);
  assert.equal(q.indexOf(E) >= 0, true, 'the row the other tab added is not lost: ' + JSON.stringify(q));
  assert.equal(q.filter((x) => x !== E).join(','), [A, D, B, C].join(','),
    'the rows this tab holds keep their order, with the other tab\'s row after them: ' + JSON.stringify(q));

  await browser.close(); srv.close();
  console.log('round14694: a video queued as next keeps its place, and the store keeps every row -', JSON.stringify(q));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
