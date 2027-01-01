// Round 15253 (w2): Clear upcoming names an unstarted queue instead of calling it empty.
//
// Measured on the base: four videos in the queue, nothing playing. The chip said "Nothing upcoming in the queue" and
// removed nothing - a sentence over four waiting rows that reads as if the queue were empty.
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

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], hist: [],
      queue: [{ id: 'C2AAAAAAAA1', title: 'Q one', dur: 600 }, { id: 'C2BBBBBBBB2', title: 'Q two', dur: 600 },
              { id: 'C2CCCCCCCC3', title: 'Q three', dur: 600 }, { id: 'C2DDDDDDDD4', title: 'Q four', dur: 600 }] }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1800);

  const clicked = await p.evaluate(() => { const b = document.getElementById('clearUpcomingBtn'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'the queue carries its Clear upcoming chip: ' + clicked);
  // the sentence, wherever the app put it: the note rides different containers (toast, ask card, the card's own line),
  // so the guard looks for the words in the page rather than in one node
  // the sentence, from the note element itself: document.body.textContent carries the inline scripts too, so a string
  // in the bundle would answer for a note that never appeared - the first version of this guard did exactly that
  const noteText = await p.evaluate(async () => {
    for (let i = 0; i < 30; i++) {
      const t = document.querySelector('[class*=toast-text]');
      const words = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
      const m = /Nothing is playing yet[^.]*\.|Nothing upcoming in the queue/.exec(words);
      if (m) return m[0];
      await new Promise(r => setTimeout(r, 100));
    }
    return null;
  });

  const after = await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const t = document.querySelector('[class*=toast-text]');
    const h = document.getElementById('lhQueue');
    const c = h && h.parentNode ? h.parentNode.querySelector('.lib-count') : null;
    return { queue: (lib.queue || []).length, count: c ? (c.textContent || '').trim() : null,
      note: null,
      undo: Array.from(document.querySelectorAll('button')).filter(b => /vp-undo/.test(b.className || '') && b.offsetParent !== null).length };
  });
  assert.equal(after.queue, 4, 'nothing is removed from a queue that has not started: ' + JSON.stringify(after));
  assert.equal(after.count, '(4)', 'and the heading still counts four: ' + JSON.stringify(after));
  assert.match(String(noteText), /^Nothing is playing yet/, 'and the line says the queue has not started: ' + JSON.stringify({ noteText, after }));
  assert.ok(!/Nothing upcoming/.test(String(noteText)), 'not that nothing is upcoming over four waiting rows: ' + JSON.stringify({ noteText, after }));
  assert.equal(after.undo, 0, 'and there is nothing to undo: ' + JSON.stringify(after));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round15253: Clear upcoming names an unstarted queue - ' + JSON.stringify({ note: after.note, queue: after.queue, count: after.count }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
