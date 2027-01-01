// GUARD-BUDGET: 35 s - measured 14 to 28 s on this box in the lane's own runs at 2026-12-26 01:10, with a
// second browser running beside it; the number is the measurement plus a margin, not the measurement.
// Round 14423 (tooling, w3-storage, from w27 kit 15): a search that finds nothing and a list that holds nothing are two different sentences.
//
// Measured on the tip (2026-12-26, app-1.cf48fbebe5.js): Watch later three, History two, Favourites empty. Typing a word
// nothing matches says "Nothing matches. Try another word."; the same word with the scope narrowed to Favourites - a
// list with nothing in it at all - says "Nothing in this list yet. Clear the search to see how to fill it." The word
// stays in the box as the scope changes, and the sentence follows the scope: back to All it is "Nothing matches" again.
//
// The guard reads the sentence in both places, so a single "nothing here" that cannot tell the two apart fails.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
// A rebuilt box carries no /tmp/vbr-fast and no VP_PLAYWRIGHT, and a guard that hardcodes another lane's path dies on
// require there - the landing then stops on "guard could not run", which is not a red about the app at all. So the guard
// asks for its own playwright by name first, then the one this lane points at, and a box that has neither is a SKIP
// (exit 2), not a failure.
const playwright = (() => {
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) {
    try { return require(t); } catch (e) {}
  }
  console.error('SKIP: playwright is not resolvable here - require("playwright") failed and VP_PLAYWRIGHT is unset or broken. Not a red.');
  process.exit(2);
})();
const { chromium } = playwright;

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
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const now = Date.now();
  const mk = (i, t, dur) => ({ id: 'a' + String(i).padStart(10, '0'), title: t, dur, ts: now - i * 1000 });
  const later = [mk(1, 'Foxtrot clip', 60), mk(2, 'Echo clip', 300), mk(3, 'Delta clip', 1800)];
  const hist = [mk(2, 'Echo clip', 300), mk(9, 'Zulu clip', 400)];
  const rows = [];

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(({ later, hist }) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later, hist })); }, { later, hist });
    await p.goto(origin + '/?cb=w27zero' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1300);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(600);
    const state = () => p.evaluate(() => {
      const msg = document.getElementById('libSearchMsg');
      const box = document.getElementById('libSearch');
      return { summary: msg ? (msg.textContent || '').replace(/\s+/g, ' ').trim() : '', search: box ? box.value : '' };
    });
    const scope = async (label) => { await p.evaluate((label) => {
      const btns = Array.from(document.querySelectorAll('#libScope button, #libScope [role="radio"]'));
      const b = btns.find((x) => new RegExp(label, 'i').test(x.textContent || ''));
      if (b) b.click();
    }, label); await p.waitForTimeout(1100); };

    await p.evaluate(() => { const s = document.getElementById('libSearch'); s.value = 'zzzz'; s.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(1000);
    let s = await state();
    assert.equal(s.summary, 'Nothing matches. Try another word.', 'a word nothing matches says so: ' + s.summary);

    await scope('Favourites');
    s = await state();
    assert.equal(s.search, 'zzzz', 'the word stays in the box when the scope changes: ' + s.search);
    assert.equal(s.summary, 'Nothing in this list yet. Clear the search to see how to fill it.',
      'and a list with nothing in it says that, not that the word missed: ' + s.summary);

    await scope('All');
    s = await state();
    assert.equal(s.search, 'zzzz', 'the word is still there on the way back: ' + s.search);
    assert.equal(s.summary, 'Nothing matches. Try another word.', 'and the sentence follows the scope back: ' + s.summary);
    rows.push('"zzzz": "Nothing matches"; Favourites (empty list): "Nothing in this list yet..."; back to All: "Nothing matches"; the word stayed in the box throughout');

    console.log('PASS a zero result says which kind of empty it is, and follows the scope\n  ' + rows.join('\n  '));
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });
