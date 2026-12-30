// Run: node tests/round7644-playlist-merge-cut-says-so.browser.cjs
// Round @N@ (playlists lane): this file required playwright by an absolute path from another machine, so it could not
// load at all; made loadable it then failed because it wiped the toast list it was measuring. Both fixed here.
// Round 7644: two tabs adding playlists can together hold more than the 30 this device keeps. Each tab's own add
// was allowed (29 + 1 is 30), and the merge that followed cut the extra off in silence, so the tab that added the
// last one found it gone at the next open with nothing said. The cut is named now.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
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
    const boot = async (p) => { await p.goto(origin + '/?cb=7644', { waitUntil: 'domcontentloaded', timeout: 20000 }); await p.waitForFunction(() => window.__vpMainOk325); };
    const A = await c.newPage(); A.on('pageerror', e => errors.push('A: ' + e.message));
    await A.goto(origin + '/?seed=7644', { waitUntil: 'domcontentloaded' });
    await A.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'qqq00000001', title: 'q1' }], favs: [], later: [], hist: [] }));
      const pls = [];
      for (let i = 1; i <= 29; i++) pls.push({ name: 'P' + i, items: [{ id: 'pls0000000' + (i < 10 ? '0' + i : i), title: 'v' + i }] });
      localStorage.setItem('vp-playlists.v1', JSON.stringify(pls));
    });
    await boot(A);
    const B = await c.newPage(); B.on('pageerror', e => errors.push('B: ' + e.message));
    await boot(B);
    for (const p of [A, B]) await p.evaluate(() => {
      window.__toasts7644 = [];
      new MutationObserver(() => {
        const el = document.getElementById('vpToast');
        const t = (el && el.textContent) || '';
        if (t && window.__toasts7644.indexOf(t) < 0) window.__toasts7644.push(t);
      }).observe(document.body, { childList: true, characterData: true, subtree: true });
    });
    const add = (name) => `(async () => {
      document.getElementById('plName').value = '${name}';
      document.getElementById('plSaveBtn').click();
      await new Promise(r => setTimeout(r, 500));
      return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').length;
    })()`;
    await Promise.all([A.evaluate(add('FromA')), B.evaluate(add('FromB'))]);
    // Round @N@ (playlists lane): this block used to empty __toasts7644 and attach a second observer right here - after
    // the two adds it was measuring - so the toast the cut raised was thrown away before it was read and the guard failed
    // on an app that had done what it promised. Read what the observers above collected; do not reset them.
    const toasts = [];
    for (const p of [A, B]) for (const t of await p.evaluate(() => window.__toasts7644 || [])) if (toasts.indexOf(t) < 0) toasts.push(t);
    const kept = await A.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(p => p.name));
    assert.equal(kept.length, 30, 'the device still keeps 30 playlists; it holds ' + JSON.stringify(kept));
    const said = toasts.filter(t => /left out of this save/.test(t));
    assert.equal(said.length > 0, true, 'the tab whose playlist was cut must say so; toasts were ' + JSON.stringify(toasts));
    assert.match(said[0], /(FromA|FromB)/, 'and name the playlist it left out; it said ' + JSON.stringify(said[0]));
    assert.deepEqual(errors, []);
    console.log('PASS a merge that cuts a playlist past the 30 cap names the one it left out');
    await c.close();
  } finally { await b.close(); await new Promise(r => srv.close(r)); }
})().catch(e => { console.error(e); process.exitCode = 1; });
