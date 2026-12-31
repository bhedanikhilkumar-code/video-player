// GUARD-BUDGET: 90 s - one boot and one read of one line on this box at 2026-12-27 07:0x.
// Round 14972 (lane queue): the notes glance line says how many videos the notes sit on.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  // Fleet line (1 Jan): ask THIS box for the browser library first, then VP_PLAYWRIGHT - never another lane's path (/tmp/vbr-fast,
  // /tmp/gatedeps), which does not exist on a rebuilt box and used to stop a landing with "guard could not run". A missing library is a
  // SKIP, not a red: exit 2 says "this box cannot run me", so the gate reads it as skipped instead of blaming the app.
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) {
    try { return require(t); } catch (e) {}
  }
  console.error('SKIP: the browser library is not resolvable here - not found by its bare name or by VP_PLAYWRIGHT. Not a red.');
  process.exit(2);
})();
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const p = await br.newPage({ viewport: { width: 1280, height: 1400 } }); p.setDefaultTimeout(30000);
    const boot = async (typed, timed) => {
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.evaluate(({ typed, timed }) => {
        localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [] }));
        if (typed) localStorage.setItem('vp-notes.v1', JSON.stringify(typed));
        if (timed) localStorage.setItem('vp-tnotes306.v1', JSON.stringify(timed));
      }, { typed, timed });
      await p.goto(origin + '/?s=' + Date.now(), { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.waitForTimeout(1600);
    };
    const read = () => p.evaluate(() => { const l = document.getElementById('notesGlance'); return l ? { hidden: l.hidden, text: (l.textContent || '').replace(/\s+/g, ' ').trim() } : null; });
    // one typed note on one video, two timestamped notes on another: three notes on two videos
    await boot({ dQw4w9WgXcQ: 'one typed note here' }, { '9bZkp7q19f0': [{ t: 12, x: 'a timed note here' }, { t: 30, x: 'another timed note' }] });
    const both = await read();
    assert.equal(both.hidden, false, 'the line shows');
    assert.match(both.text, /3 notes/, 'three notes: ' + both.text);
    assert.match(both.text, /2 videos/, 'and the two videos they sit on: ' + both.text);
    // one video holding both stores counts once
    await boot({ dQw4w9WgXcQ: 'one typed note here' }, { dQw4w9WgXcQ: [{ t: 12, x: 'a timed note here' }] });
    const one = await read();
    assert.match(one.text, /2 notes/, 'two notes: ' + one.text);
    assert.match(one.text, /1 video\b/, 'on one video, counted once: ' + one.text);
    console.log('PASS the glance line names the videos the notes sit on: ' + JSON.stringify({ both, one }));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
