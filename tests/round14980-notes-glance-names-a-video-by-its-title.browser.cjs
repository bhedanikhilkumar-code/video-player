// GUARD-BUDGET: 120 s - three boots and three reads of one line on this box at 2026-12-27 07:2x.
// Round 14980 (lane queue): the glance line never names a video by its id.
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
    const boot = async (lib, typed) => {
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.evaluate(({ lib, typed }) => {
        localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-library.v1', JSON.stringify(lib));
        if (typed) localStorage.setItem('vp-notes.v1', JSON.stringify(typed));
      }, { lib, typed });
      await p.goto(origin + '/?s=' + Date.now(), { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.waitForTimeout(1600);
    };
    const read = () => p.evaluate(() => { const l = document.getElementById('notesGlance'); return l ? { hidden: l.hidden, text: (l.textContent || '').replace(/\s+/g, ' ').trim() } : null; });
    const row = (id, title) => ({ id, url: 'https://e.org/v.mp4', title, dur: 30, p: 0, t: 0, d: 30, n: title });

    // 1. a video with a saved title: the line names it
    await boot({ queue: [], favs: [row('dQw4w9WgXcQ', 'A real title')], hist: [] }, { dQw4w9WgXcQ: 'one typed note here' });
    const withTitle = await read();
    assert.match(withTitle.text, /Longest: A real title/, 'the title is what names the video: ' + withTitle.text);

    // 2. a video the library has no title for: the line must not print the raw id
    await boot({ queue: [], favs: [], hist: [] }, { dQw4w9WgXcQ: 'one typed note here' });
    const noTitle = await read();
    assert.doesNotMatch(noTitle.text, /dQw4w9WgXcQ/, 'a raw video id is not a name a person can read: ' + noTitle.text);
    assert.match(noTitle.text, /One note/, 'and the rest of the line still answers: ' + noTitle.text);

    // 3. a note on a local file, whose key is a path-shaped store key
    await boot({ queue: [], favs: [], hist: [] }, { 'local|12|34': 'a note on a local file' });
    const localKey = await read();
    assert.doesNotMatch(localKey.text, /local\|12\|34/, 'a store key is not a name either: ' + localKey.text);
    console.log('PASS the glance line names a video by its title and never by its id: ' + JSON.stringify({ withTitle, noTitle, localKey }));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
