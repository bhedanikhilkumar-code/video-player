// Round 8725: a save the device refuses must be SAID, not just refused.
//
// The app has a storage warning, and until now a refused write reached it only from the paths that happened to sit in
// the scope where it is defined. Thirty-nine save paths ask `typeof storageWarn === "function"` first, and in a
// closure that cannot see it the check is false - so the write was refused and the person was told nothing at all.
// Measured on a full origin: Add to favourites from a queue row left the chip unpressed, wrote nothing, and said
// nothing. Publishing the warning makes every one of those checks true.
//
// What this asserts, in the order a person meets it:
//   1. with the origin full, the refusal is announced: the warning text is on the toast line;
//   2. it is still readable a second and a half later - a note gone before it can be read fails the person too;
//   3. a note that was already showing is not lost: it comes back after the warning.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const WARNING = /could not save|storage is full|blocked/i;

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        const type = ext === '.html' ? 'text/html' : ext === '.js' ? 'text/javascript' : ext === '.css' ? 'text/css' : 'application/octet-stream';
        r.setHeader('content-type', type); r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const fillQuota = () => {
  const put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const big = 'x'.repeat(262144);
  for (let i = 0; i < 40; i++) if (!put('zz-f-' + i, big)) break;
  let sz = 131072, cur = '';
  for (let g = 0; g < 60 && sz >= 1; g++) { const add = 'y'.repeat(sz); if (put('zz-tail', cur + add)) cur += add; else sz = Math.floor(sz / 2); }
  try { localStorage.setItem('zz-check', 'z'); return false; } catch (e) { return true; }
};
// The note line is one element with a class of its own; reading `.toast` finds nothing and looks like silence.
// Two note lines can exist at once (the docked player's copy and the page's), and the first match is the stale one;
// the note a person is reading is the last line in the document.
const note = (page) => page.evaluate(() => { const all = document.querySelectorAll('.vp-toast-text3391'); const e = all[all.length - 1]; return e ? (e.textContent || '').trim() : ''; });

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [{ id: 'v0000000002', title: 'Two' }], later: [] })); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  // Thirty-nine save paths ask `typeof storageWarn === "function"` before they warn, and in a closure that cannot see
  // the one defined inside app-1 that check is false - a refusal with nothing said. Publishing it is what makes
  // those checks true, so the same refusal a person meets on any of those paths is announced.
  const reachable = await p.evaluate(() => typeof window.storageWarn === 'function');
  check('the warning those save paths check for is reachable from a closure', () => assert.equal(reachable, true));

  const full = await p.evaluate(fillQuota);
  check('the harness really filled the origin', () => assert.equal(full, true, 'a one-byte write still succeeded'));

  // a note is already on screen when the refusal happens - the state a person is usually in
  await p.evaluate(() => { window.toast('EARLIER NOTE', 9000); });
  await p.waitForTimeout(250);
  const before = await note(p);
  check('the earlier note is showing before the refusal', () => assert.match(before, /EARLIER NOTE/));

  const clicked = await p.evaluate(() => {
    const l = document.getElementById('queueList'); const row = l && l.children[0];
    if (!row) return 'no row';
    const bt = [...row.querySelectorAll('button')].find(x => /favourite/i.test(x.getAttribute('aria-label') || ''));
    if (!bt) return 'no favourite chip';
    bt.click(); return 'clicked';
  });
  check('the favourite chip was reachable', () => assert.equal(clicked, 'clicked'));

  await p.waitForTimeout(1600);
  const at15 = await note(p);
  check('the refusal is announced on the note line', () => assert.match(at15, WARNING, 'note reads ' + JSON.stringify(at15)));

  // the warning is given its own time on the line, then the note it cut is put back; wait for it rather than guess
  let later = '';
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(500); later = await note(p); if (/EARLIER NOTE/.test(later)) break; }
  check('the note it displaced comes back afterwards', () => assert.match(later, /EARLIER NOTE/, 'note reads ' + JSON.stringify(later)));

  await browser.close();
  srv.close();
  if (failed) { console.log('round 8725: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8725: PASS');
})().catch(e => { console.log('round 8725: harness error ' + e.message); process.exit(2); });
