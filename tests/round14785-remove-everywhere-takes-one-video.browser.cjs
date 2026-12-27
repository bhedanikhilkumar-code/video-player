// Round 14785 (w2): Remove everywhere takes one video per press, and a refused press says why.
//
// Measured on the base: two dead videos in Favourites, the check finds both, and a press on the first row's "Remove
// everywhere" followed by a second press 150 ms later took the second video too - both gone from every list, with the
// same "Removed everywhere" note, no dialog and nothing said about the press that was meant for one video. The list
// rows have carried round 14450's 900 ms arm since that round; this chip carried neither an arm nor a confirm.
//
// This guard seeds two dead videos and one live one, runs the check against a stubbed oembed, and presses the chip
// twice inside the arm and once past it, reading the store, the rows and the card's status line.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB', C = 'CCCCCCCCCCC';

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

async function page(browser, origin, favs) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((favs) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: favs, later: [], hist: [],
    }));
  } catch (e) {} }, favs);
  // the dead check asks oembed once per saved id: A and B are gone, C is fine
  await ctx.route('**youtube.com/oembed**', (r) => {
    const u = decodeURIComponent(r.request().url());
    if (u.includes(A) || u.includes(B)) return r.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"not found"}' });
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ title: 'ok' }) });
  });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube-nocookie.com/**', dead);
  await ctx.route('**googlevideo.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  return { ctx, p };
}

const state = (p) => p.evaluate(() => {
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  const box = document.getElementById('deadChkBox328');
  const rows = box ? Array.from(box.querySelectorAll('li.lib-item')).map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)) : [];
  const line = document.getElementById('libListMsg');
  const notes = Array.from(document.querySelectorAll('[class*=toast],[id*=toast]')).map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => t && t.length < 160 && !/^\/\*/.test(t));
  return {
    favs: (lib.favs || []).map((x) => x.id), rows,
    line: line ? (line.textContent || '').replace(/\s+/g, ' ').trim() : '(no line)',
    notes: Array.from(new Set(notes)).slice(0, 4),
    armAge: Date.now() - (window.__vpRemoveArm14416 || 0),
  };
});
const pressChip = (p, n) => p.evaluate((n) => {
  const box = document.getElementById('deadChkBox328');
  if (!box) return '(no box)';
  const rows = Array.from(box.querySelectorAll('li.lib-item'));
  const row = rows[n || 0];
  if (!row) return '(no row)';
  const b = Array.from(row.querySelectorAll('button')).find((x) => /everywhere/i.test(x.textContent || ''));
  if (!b) return '(no chip)';
  b.click();
  return 'pressed';
}, n);

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const { ctx, p } = await page(browser, origin, [{ id: A, title: 'A' }, { id: B, title: 'B' }, { id: C, title: 'C' }]);

  await p.evaluate(() => { const b = document.getElementById('deadChkBtn328'); if (b) b.click(); });
  await p.waitForFunction(() => {
    const box = document.getElementById('deadChkBox328');
    return box && !box.hidden && box.querySelectorAll('li.lib-item').length >= 2;
  }, null, { timeout: 20000 });
  const found = await state(p);
  assert.equal(found.rows.length, 2, 'the check finds the two dead videos: ' + JSON.stringify(found.rows));
  assert.equal(found.line, '', 'nothing is said before any press: ' + JSON.stringify(found.line));

  // 1. one press takes one video, not two
  assert.equal(await pressChip(p, 0), 'pressed', 'the first row carries a Remove everywhere chip');
  await p.waitForTimeout(200);
  const afterOne = await state(p);
  assert.deepEqual(afterOne.favs, [B, C], 'one press takes one video: ' + JSON.stringify(afterOne.favs));
  assert.equal(afterOne.rows.length, 1, 'and one row is left: ' + JSON.stringify(afterOne.rows));
  assert.match(afterOne.notes.join(' | '), /Removed everywhere/, 'and the removal is named: ' + JSON.stringify(afterOne.notes));

  // 2. a press inside the arm takes nothing, and the card says why
  assert.equal(await pressChip(p, 0), 'pressed', 'the next dead row carries the same chip');
  await p.waitForTimeout(200);
  const refused = await state(p);
  assert.deepEqual(refused.favs, [B, C], 'the press inside the arm takes nothing: ' + JSON.stringify(refused.favs));
  assert.equal(refused.rows.length, 1, 'and the second dead row is still there: ' + JSON.stringify(refused.rows));
  assert.match(refused.line, /press again/i, 'the card says why the press did nothing: ' + JSON.stringify(refused.line));

  // 3. past the arm the same press takes the next video, and the refusal line goes with it
  await p.waitForTimeout(1000);
  assert.equal(await pressChip(p, 0), 'pressed', 'the row is still there to press');
  await p.waitForTimeout(300);
  const afterWait = await state(p);
  assert.deepEqual(afterWait.favs, [C], 'the press past the arm takes the next video: ' + JSON.stringify(afterWait.favs));
  assert.equal(afterWait.rows.length, 0, 'and the last dead row goes: ' + JSON.stringify(afterWait.rows));
  assert.equal(afterWait.line, '', 'and the refusal line is cleared by the press that worked: ' + JSON.stringify(afterWait.line));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round14785: Remove everywhere takes one video per press and says why when it refuses - ' +
    JSON.stringify({ found: found.rows, afterOne: afterOne.favs, refused: { favs: refused.favs, line: refused.line }, afterWait: afterWait.favs }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
