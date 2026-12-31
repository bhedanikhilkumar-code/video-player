// Round 14912 (w2): the lines and the count follow every filter, not only the search box.
//
// Measured on the base: two Watch later rows, pressing "Only unwatched" left one 30-minute row on screen under "Total
// length: ~ 34 min"; three queued rows with the queue's own Filter box holding "Middle" left one row under "3 videos in
// queue - about 44 min" and under the heading "Up next (queue)(3)". Round 14906 taught these lines about the search box
// alone, and the heading about the search and the length and row chips - the queue's Filter box was never in the rule.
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
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1400 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'AAAAAAAAAAA', title: 'Short one', dur: 240 },
              { id: 'BBBBBBBBBBB', title: 'Middle one', dur: 600 },
              { id: 'CCCCCCCCCCC', title: 'Long one', dur: 1800 }],
      favs: [],
      later: [{ id: 'AAAAAAAAAAA', title: 'Short one', dur: 240 },
              { id: 'CCCCCCCCCCC', title: 'Long one', dur: 1800, done: true }],
      hist: [],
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
  const vis = (id) => { const l = document.getElementById(id); return l ? Array.from(l.children).filter((x) => x.tagName === 'LI' && x.offsetParent !== null && x.style.display !== 'none').length : -1; };
  const line = (id) => { const e = document.getElementById(id); return e ? { text: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60), hidden: e.hidden === true } : null; };
  const head = (id) => { const h = document.getElementById(id); const c = h && h.parentNode ? h.parentNode.querySelector('.lib-count') : null; return c ? (c.textContent || '').trim() : '(no count)'; };
  return {
    qVis: vis('queueList'), lVis: vis('laterList'),
    queueTime: line('queueTime'), laterTime: line('laterTime'),
    qCount: head('lhQueue'), lCount: head('lhLater'),
  };
});

const qFilter = (p, word) => p.evaluate((w) => {
  const b = document.getElementById('qFilter297');
  if (!b) return false;
  b.value = w;
  b.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}, word);

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const { ctx, p } = await page(browser, origin);

  const whole = await read(p);
  assert.equal(whole.qVis, 3, 'three rows are in the queue: ' + JSON.stringify(whole));
  assert.equal(whole.queueTime.hidden, false, 'and the line counts them: ' + JSON.stringify(whole));
  assert.match(whole.queueTime.text, /3 videos in queue/, 'with the whole queue in it: ' + JSON.stringify(whole));

  // the queue's own Filter box leaves one row: neither the heading nor the line may count the three
  assert.equal(await qFilter(p, 'Middle'), true, 'the queue has its own Filter box');
  await p.waitForFunction(() => {
    const l = document.getElementById('queueList');
    const e = document.getElementById('queueTime');
    return l && e && Array.from(l.children).filter((x) => x.tagName === 'LI' && x.offsetParent !== null).length === 1 && e.hidden;
  }, null, { timeout: 5000 }).catch(() => {});
  const one = await read(p);
  assert.equal(one.qVis, 1, 'the box leaves one row: ' + JSON.stringify(one));
  assert.equal(one.qCount, '(1)', 'so the heading counts that one row: ' + JSON.stringify(one));
  assert.equal(one.queueTime.hidden, true, 'and the whole-queue line steps aside: ' + JSON.stringify(one));

  // a word that keeps every row keeps both, the rule round 14906 set for the search box
  await qFilter(p, 'one');
  await p.waitForFunction(() => {
    const l = document.getElementById('queueList');
    const e = document.getElementById('queueTime');
    return l && e && Array.from(l.children).filter((x) => x.tagName === 'LI' && x.offsetParent !== null).length === 3 && !e.hidden;
  }, null, { timeout: 5000 }).catch(() => {});
  const allKept = await read(p);
  assert.equal(allKept.qVis, 3, 'a word that matches all three keeps all three rows: ' + JSON.stringify(allKept));
  assert.equal(allKept.qCount, '(3)', 'and the heading counts three: ' + JSON.stringify(allKept));
  assert.equal(allKept.queueTime.hidden, false, 'and the line stays with them: ' + JSON.stringify(allKept));

  // a row chip on Watch later leaves one of its two rows: the total-length line describes rows that are not there
  await p.evaluate(() => { const b = document.getElementById('laterUnwBtn'); if (b) b.click(); });
  await p.waitForFunction(() => {
    const l = document.getElementById('laterList');
    const e = document.getElementById('laterTime');
    return l && e && Array.from(l.children).filter((x) => x.tagName === 'LI' && x.offsetParent !== null).length === 1 && e.hidden;
  }, null, { timeout: 5000 }).catch(() => {});
  const chipped = await read(p);
  assert.equal(chipped.lVis, 1, 'Only unwatched leaves one Watch later row: ' + JSON.stringify(chipped));
  assert.ok(chipped.laterTime.hidden || !/Total length/.test(chipped.laterTime.text),
    'so the whole-list total length is not claimed over it: ' + JSON.stringify(chipped));

  // turning the chip off brings it back over its own two rows
  await p.evaluate(() => { const b = document.getElementById('laterUnwBtn'); if (b) b.click(); });
  await p.waitForFunction(() => {
    const l = document.getElementById('laterList');
    const e = document.getElementById('laterTime');
    return l && e && Array.from(l.children).filter((x) => x.tagName === 'LI' && x.offsetParent !== null).length === 2 && !e.hidden;
  }, null, { timeout: 5000 }).catch(() => {});
  const back = await read(p);
  assert.equal(back.lVis, 2, 'the chip off shows both rows: ' + JSON.stringify(back));
  assert.ok(!back.laterTime.hidden || !String(back.laterTime.text || '').trim(),
    'and nothing narrows the list under it any more: ' + JSON.stringify(back));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round14912: the lines and the count follow every filter - ' + JSON.stringify({ whole, one, allKept, chipped, back }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
