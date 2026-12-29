// GUARD-BUDGET: 120 s - two boots and one read of one line on this box at 2026-12-27 05:5x.
// Round 14915 (lane queue): Notes at a glance counts the timestamped notes too.
//
// Measured on the tip (2026-12-27, app-1.BUNDLE): three timestamped notes on one video and nothing typed left the line
// hidden, and one typed note beside two timestamped ones read "One note - 4 words". The line's own promise is to sum
// "the on-device notes", and it counted one store: `notes`, the typed note per video, while timestamped notes live in
// `vp-tnotes306.v1` and were invisible to it. The guard seeds the stores the way the app does and reads the line.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  const tries = [process.env.VP_PLAYWRIGHT, 'playwright', '/tmp/gatedeps/node_modules/playwright', '/tmp/vbr-fast/node_modules/playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) {} }
  throw new Error('playwright not found - set VP_PLAYWRIGHT to the playwright package this box has');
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
    const read = () => p.evaluate(() => { const l = document.getElementById('notesGlance'); return l ? { hidden: l.hidden, text: (l.textContent || '').replace(/\s+/g, ' ').trim() } : null; });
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
    await boot(null, { dQw4w9WgXcQ: [{ t: 12, x: 'first timed note' }, { t: 30, x: 'second timed note' }, { t: 44, x: 'third timed note' }] });
    const onlyTimed = await read();
    assert.ok(onlyTimed, 'the notes card has its glance line');
    assert.equal(onlyTimed.hidden, false, 'three timestamped notes are notes on this device, so the line shows: ' + JSON.stringify(onlyTimed));
    assert.match(onlyTimed.text, /3 notes/, 'and it counts all three: ' + onlyTimed.text);

    await boot({ dQw4w9WgXcQ: 'one typed note here' }, { '9bZkp7q19f0': [{ t: 12, x: 'a timed note here' }, { t: 30, x: 'another timed note' }] });
    const both = await read();
    assert.equal(both.hidden, false, 'the line shows with notes in both stores');
    assert.match(both.text, /3 notes/, 'one typed plus two timestamped is three notes: ' + both.text);
    console.log('PASS the glance line counts typed and timestamped notes: ' + JSON.stringify({ onlyTimed, both }));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
