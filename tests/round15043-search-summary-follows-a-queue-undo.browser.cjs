// Round 15043 (w2): the search summary follows a queue row removal and its undo.
//
// Measured on the base: three queued videos and one favourite, the box holding "Video", the summary reading "Showing 4 of
// 4 - Queue 3 - Favourites 1". Removing a queue row left two rows and the store at two, and the summary still said
// "Showing 4 of 4 - Queue 3" - the queue's own repaint never runs the pass that recounts it, and the undo left it there.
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
  const e = document.getElementById('libSearchMsg');
  const l = document.getElementById('queueList');
  const rows = l ? Array.from(l.children).filter((x) => x.tagName === 'LI') : [];
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  return {
    msg: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : null,
    visible: rows.filter((x) => x.style.display !== 'none' && x.offsetParent !== null).length,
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
      favs: [{ id: 'FAAAAAAAAAA', title: 'Video fav', dur: 600 }], later: [], hist: [],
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
    const b = document.getElementById('libSearch');
    b.value = 'Video';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(900);
  const before = await state(p);
  assert.equal(before.visible, 3, 'three queue rows are on screen: ' + JSON.stringify(before));
  assert.match(String(before.msg), /^Showing 4 of 4/, 'and the summary counts four of four: ' + JSON.stringify(before));

  const removed = await p.evaluate(() => {
    const li = Array.from(document.querySelectorAll('#queueList li')).find((x) => x.offsetParent !== null);
    if (!li) return '(no visible row)';
    const b = Array.from(li.querySelectorAll('button')).find((x) => /^remove$/i.test((x.textContent || '').trim()));
    if (!b) return '(no remove chip)';
    b.click();
    return 'clicked';
  });
  assert.equal(removed, 'clicked', 'the queue row carries a Remove chip: ' + removed);
  await p.waitForFunction(() => {
    const e = document.getElementById('libSearchMsg');
    return e && /^Showing 3 of 3/.test((e.textContent || '').replace(/\s+/g, ' ').trim());
  }, null, { timeout: 5000 }).catch(() => {});
  const after = await state(p);
  assert.equal(after.visible, 2, 'the removal leaves two queue rows: ' + JSON.stringify(after));
  assert.equal(after.store, 2, 'and two in the store: ' + JSON.stringify(after));
  assert.match(String(after.msg), /^Showing 3 of 3/, 'so the summary counts three of three: ' + JSON.stringify(after));
  assert.match(String(after.msg), /Queue 2/, 'with two in the queue: ' + JSON.stringify(after));

  const undone = await p.evaluate(() => {
    const b = document.querySelector('.vp-undo');
    if (!b) return '(no undo chip)';
    b.click();
    return 'clicked';
  });
  assert.equal(undone, 'clicked', 'the note offers Undo: ' + undone);
  await p.waitForFunction(() => {
    const e = document.getElementById('libSearchMsg');
    return e && /^Showing 4 of 4/.test((e.textContent || '').replace(/\s+/g, ' ').trim());
  }, null, { timeout: 5000 }).catch(() => {});
  const back = await state(p);
  assert.equal(back.store, 3, 'Undo puts the row back in the store: ' + JSON.stringify(back));
  assert.equal(back.visible, 3, 'and on the screen: ' + JSON.stringify(back));
  assert.match(String(back.msg), /^Showing 4 of 4/, 'and the summary counts four again: ' + JSON.stringify(back));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round15043: the search summary follows a queue removal and its undo - ' + JSON.stringify({ before: before.msg, after: after.msg, back: back.msg }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
