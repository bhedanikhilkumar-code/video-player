// Round 15023 (w2): the queue's own Filter line follows a removal.
//
// Measured on the base: three queued videos, the queue's Filter box holding "Video 1", the line beside it reading
// "1 of 3 shown" over the one row it left. Removing that row left two rows in the queue and the line still said
// "1 of 3 shown" - the queue's own repaint never recounts it.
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

const state = (p) => p.evaluate(() => {
  const m = document.getElementById('qFilterMsg297');
  const l = document.getElementById('queueList');
  const rows = l ? Array.from(l.children).filter((x) => x.tagName === 'LI') : [];
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  return {
    msg: m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : null,
    visible: rows.filter((x) => x.style.display !== 'none' && x.offsetParent !== null).length,
    total: rows.length,
    store: (lib.queue || []).length,
  };
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1400 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'QAAAAAAAAAA', title: 'Video 0', dur: 600 },
              { id: 'QBBBBBBBBBB', title: 'Video 1', dur: 600 },
              { id: 'QCCCCCCCCCC', title: 'Video 2', dur: 600 }],
      favs: [], later: [], hist: [],
    }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1600);

  await p.evaluate(() => {
    const b = document.getElementById('qFilter297');
    b.value = 'Video 1';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(900);
  const before = await state(p);
  assert.equal(before.visible, 1, 'the box leaves one row: ' + JSON.stringify(before));
  assert.equal(before.msg, '1 of 3 shown', 'and counts one of three: ' + JSON.stringify(before));

  const removed = await p.evaluate(() => {
    const li = Array.from(document.querySelectorAll('#queueList li')).find((x) => x.offsetParent !== null);
    if (!li) return '(no visible row)';
    const b = Array.from(li.querySelectorAll('button')).find((x) => /^remove$/i.test((x.textContent || '').trim()));
    if (!b) return '(no remove chip)';
    b.click();
    return 'clicked';
  });
  assert.equal(removed, 'clicked', 'the visible row carries a Remove chip: ' + removed);
  await p.waitForFunction(() => {
    const m = document.getElementById('qFilterMsg297');
    return m && !/^1 of 3/.test((m.textContent || '').replace(/\s+/g, ' ').trim());
  }, null, { timeout: 5000 }).catch(() => {});
  const after = await state(p);
  assert.equal(after.store, 2, 'the queue holds two videos: ' + JSON.stringify(after));
  assert.equal(after.visible, 0, 'and neither row matches the box any more: ' + JSON.stringify(after));
  assert.ok(/No queue rows match/.test(String(after.msg)) || /^0 of 2 shown$/.test(String(after.msg)),
    'so the line stops claiming one of three and says what it means: ' + JSON.stringify(after));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round15023: the queue Filter line follows a removal - ' + JSON.stringify({ before: before.msg, after: after.msg }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
