// Round 14906 (w2): a search that keeps every row keeps the line that describes them.
//
// Measured on the base: three 10:00 videos in the queue, "3 videos in queue - about 30 min" beside them. Typing a word
// that matches all three ("Video") left all three rows on screen and hid the line anyway, because rounds 8952 and 8953
// quiet these lines whenever the search box holds any text. The count was still true and the person lost it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');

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
    const ids = ['AAAAAAAAAAA', 'BBBBBBBBBBB', 'CCCCCCCCCCC'];
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: ids.map((id, i) => ({ id: id, title: 'Video ' + i, dur: 600 })),
      favs: [], later: [], hist: [],
    }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  return { ctx, p };
}

const read = (p) => p.evaluate(() => {
  const el = document.getElementById('queueTime');
  const list = document.getElementById('queueList');
  return {
    line: el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '(no queueTime)',
    hidden: el ? el.hidden === true : null,
    rows: list ? Array.from(list.children).filter((x) => x.tagName === 'LI').length : -1,
    visibleRows: list ? Array.from(list.children).filter((x) => x.tagName === 'LI' && x.offsetParent !== null && !x.hidden).length : -1,
  };
});

const search = (p, word) => p.evaluate((w) => {
  const box = document.getElementById('libSearch') || document.querySelector('input[type=search], #libQ');
  if (!box) return false;
  box.value = w;
  box.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}, word);

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const { ctx, p } = await page(browser, origin);

  const whole = await read(p);
  assert.equal(whole.visibleRows, 3, 'the three queued rows are on screen: ' + JSON.stringify(whole));
  assert.equal(whole.hidden, false, 'and the line beside them is there: ' + JSON.stringify(whole));
  assert.match(whole.line, /3 videos in queue/, 'and counts them: ' + JSON.stringify(whole));

  // a word that matches every row: the list is whole on screen, so the line that describes it is still true
  assert.equal(await search(p, 'Video'), true, 'the library search box is on the page');
  await p.waitForFunction(() => {
    const list = document.getElementById('queueList');
    const el = document.getElementById('queueTime');
    return list && el && Array.from(list.children).filter((x) => x.tagName === 'LI' && x.offsetParent !== null).length === 3
      && !el.hidden;
  }, null, { timeout: 5000 }).catch(() => {});
  const kept = await read(p);
  assert.equal(kept.visibleRows, 3, 'the word "Video" keeps all three rows: ' + JSON.stringify(kept));
  assert.equal(kept.hidden, false, 'so the line describing them stays: ' + JSON.stringify(kept));
  assert.match(kept.line, /3 videos in queue/, 'and still counts the three rows it sits beside: ' + JSON.stringify(kept));

  // a word that really narrows the list: the whole-list count would be the wrong number, so the line steps aside
  await search(p, 'Video 1');
  await p.waitForFunction(() => {
    const list = document.getElementById('queueList');
    const el = document.getElementById('queueTime');
    return list && el && Array.from(list.children).filter((x) => x.tagName === 'LI' && x.offsetParent !== null).length === 1
      && el.hidden;
  }, null, { timeout: 5000 }).catch(() => {});
  const narrowed = await read(p);
  assert.equal(narrowed.visibleRows, 1, 'the word "Video 1" leaves one row: ' + JSON.stringify(narrowed));
  assert.equal(narrowed.hidden, true, 'so the line about the whole list steps aside: ' + JSON.stringify(narrowed));

  // and clearing the box brings it back with its own words
  await search(p, '');
  await p.waitForFunction(() => {
    const el = document.getElementById('queueTime');
    return el && !el.hidden;
  }, null, { timeout: 5000 }).catch(() => {});
  const back = await read(p);
  assert.equal(back.hidden, false, 'clearing the box brings the line back: ' + JSON.stringify(back));
  assert.equal(back.visibleRows, 3, 'over all three rows: ' + JSON.stringify(back));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round14906: the line stays when the search keeps every row - ' + JSON.stringify({ whole, kept, narrowed, back }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
