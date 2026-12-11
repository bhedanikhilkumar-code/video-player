// Run: node tests/round7473-cross-tab-playlists.browser.cjs
// Round 7473: playlists are written the same way the library was - one tab writes the whole array - so two
// tabs saving in the same instant lose one side's playlist, exactly the case round 7472 closed for the queue
// and favourites. savePlaylists() merges this tab's own changes onto the stored copy, the playlists storage
// listener repairs once when the copies disagree, and the merged order is the same total order both tabs
// compute (the lower of a playlist's two positions, ties by name), so the copies become identical and the
// tabs stop writing. Identity is the playlist name; items merge by video id.
const assert = require('node:assert/strict');
const { chromium } = require('/downloads/node_modules/playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  await new Promise(res => srv.listen(0, res));
  const origin = 'http://localhost:' + srv.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const errors = [];
  try {
    const c = await b.newContext({ serviceWorkers: 'block' });
    await c.route('**/*', r => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    const boot = async (p) => { await p.goto(origin + '/?cb=7473', { waitUntil: 'domcontentloaded', timeout: 20000 }); await p.waitForFunction(() => window.__vpMainOk325); };
    const A = await c.newPage(); A.on('pageerror', e => errors.push('A: ' + e.message));
    await A.goto(origin + '/?seed=7473', { waitUntil: 'domcontentloaded' });
    await A.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'ccc00000000', title: 'seed' }], favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-playlists.v1', '[]');
    });
    await boot(A);
    const B = await c.newPage(); B.on('pageerror', e => errors.push('B: ' + e.message));
    await boot(B);
    for (const p of [A, B]) await p.evaluate(() => {
      window.__plWrites7473 = 0; window.__plLast7473 = null;
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') { window.__plWrites7473++; window.__plLast7473 = v; } return orig.call(this, k, v); };
    });
    const save = (name) => `(async () => { document.getElementById('plName').value = '${name}'; document.getElementById('plSaveBtn').click(); await new Promise(r => setTimeout(r, 250)); return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(p => p.name); })()`;
    await Promise.all([A.evaluate(save('FromA')), B.evaluate(save('FromB'))]);
    await A.waitForTimeout(700);
    const names = await A.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(p => p.name));
    assert.ok(names.indexOf('FromA') >= 0, 'the playlist tab A made must survive; storage holds ' + JSON.stringify(names));
    assert.ok(names.indexOf('FromB') >= 0, 'the playlist tab B made must survive too; storage holds ' + JSON.stringify(names));
    assert.equal(names.length, 2, 'no duplicates and no losses: ' + JSON.stringify(names));
    const before = await Promise.all([A.evaluate(() => window.__plWrites7473), B.evaluate(() => window.__plWrites7473)]);
    await A.waitForTimeout(900);
    const after = await Promise.all([A.evaluate(() => window.__plWrites7473), B.evaluate(() => window.__plWrites7473)]);
    assert.deepEqual(after, before, 'the tabs must stop writing once their copies agree (writes ' + JSON.stringify(before) + ' -> ' + JSON.stringify(after) + ')');
    const lastA = await A.evaluate(() => window.__plLast7473);
    const lastB = await B.evaluate(() => window.__plLast7473);
    const stored = await A.evaluate(() => localStorage.getItem('vp-playlists.v1'));
    assert.equal(lastA, lastB, 'the two tabs must have written identical playlists arrays');
    assert.equal(stored, lastA, 'the stored copy must be exactly what the tab wrote');
    assert.deepEqual(errors, []);
    console.log('PASS two tabs saving a playlist in the same instant keep both and settle (writes A/B ' + JSON.stringify(after) + ')');
    await c.close();
  } finally { await b.close(); await new Promise(r => srv.close(r)); }
})().catch(e => { console.error(e); process.exitCode = 1; });
