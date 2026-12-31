// GUARD-BUDGET: 45 s - two page loads and one reload on this box in the lane's own runs at 2026-12-26 11:3x.
// Round 14657 (lane queue): the live wipe card's empty line names the other card.
//
// Measured on the tip (2026-12-26, app-1.514e38c6cc.js): with no video open, the live wipe card (#liveWipe448) shows
// "Open two playable video files to use the paired stage." - the paired viewing stage's name, on the card whose own
// button says "Open live wipe". A reader looking for the wipe is told about a different feature.
//
// The guard reads both cards with no files open: the wipe card's line names the live wipe and not the paired stage, and
// the paired stage's own line still names the paired stage - so a fix that renames the sentence everywhere, or that
// blanks it, cannot pass. It then switches the app to Hindi and reads the wipe line again: the sentence is translated,
// not left in English by a literal that no dictionary entry answers.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  // Fleet line (1 Jan): ask THIS box for playwright first, then VP_PLAYWRIGHT - never another lane's path (/tmp/vbr-fast, /tmp/gatedeps),
  // which does not exist on a rebuilt box and used to stop a landing with "guard could not run". A missing library is a SKIP, not a red:
  // exit 2 says "this box cannot run me", so the gate reads it as skipped instead of blaming the app.
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) {
    try { return require(t); } catch (e) {}
  }
  console.error('SKIP: playwright is not resolvable here - require("playwright") failed and VP_PLAYWRIGHT is unset or broken. Not a red.');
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
    const ctx = await br.newContext({ viewport: { width: 1280, height: 1400 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); });
    await p.goto(origin + '/?g=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    await p.waitForTimeout(900);

    const read = () => p.evaluate(() => {
      const w = document.getElementById('wipeStatus448');
      const q = document.getElementById('pairHint446');
      return { wipe: (w && w.textContent || '').replace(/\s+/g, ' ').trim(), pair: (q && q.textContent || '').replace(/\s+/g, ' ').trim() };
    });

    const en = await read();
    assert.ok(en.wipe.length > 0, 'the live wipe card says nothing at all with no files open - its empty state is blank');
    assert.match(en.wipe, /live wipe/i, 'the live wipe card names the wipe it needs files for, not another card: ' + JSON.stringify(en.wipe));
    assert.doesNotMatch(en.wipe, /paired stage/i, 'the live wipe card does not name the paired viewing stage: ' + JSON.stringify(en.wipe));
    assert.match(en.pair, /paired stage/i, 'the paired viewing stage keeps its own sentence: ' + JSON.stringify(en.pair));

    await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true })));
    await p.goto(origin + '/?g=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    await p.waitForTimeout(900);
    const hi = await read();
    assert.ok(hi.wipe.length > 0, 'the live wipe card says nothing in Hindi');
    assert.doesNotMatch(hi.wipe, /Open two playable video files/i, 'the live wipe empty line is translated, not left in English: ' + JSON.stringify(hi.wipe));
    assert.match(hi.wipe, /[\u0900-\u097F]/, 'the Hindi line is Hindi: ' + JSON.stringify(hi.wipe));
    console.log('ok - wipe line:', JSON.stringify(en.wipe), '| pair line:', JSON.stringify(en.pair), '| hindi:', JSON.stringify(hi.wipe));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
