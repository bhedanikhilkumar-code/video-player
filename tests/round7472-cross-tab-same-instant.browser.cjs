// Run: node tests/round7472-cross-tab-same-instant.browser.cjs
// Round 7472: two open tabs each write the whole library object. Round 235 made a tab adopt the other's lists
// when a storage event arrives, but a tab that has been sitting open still holds a stale copy, so its next save
// wrote that copy over whatever the other tab had added. saveLib() merges this tab's own changes onto the stored
// copy before writing, so the other tab's rows survive.
// Rule: this tab's moves win for the rows it reordered (tests/round7475 holds that), rows the other tab added
// are kept, and a row removed in either tab stays removed.
// Known limit, by design: two tabs adding in the very same instant can still lose one row, because a merge
// cannot see a write that has not happened yet. This test does not cover that case; it is recorded here rather
// than hidden.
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
  const openTabs = async () => {
    const c = await b.newContext({ serviceWorkers: 'block' });
    await c.route('**/*', r => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    const boot = async (p) => { await p.goto(origin + '/?cb=7472', { waitUntil: 'domcontentloaded', timeout: 20000 }); await p.waitForFunction(() => window.__vpMainOk325); };
    const A = await c.newPage(); A.on('pageerror', e => errors.push('A: ' + e.message));
    await A.goto(origin + '/?seed=7472', { waitUntil: 'domcontentloaded' });
    await A.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    });
    await boot(A);
    const B = await c.newPage(); B.on('pageerror', e => errors.push('B: ' + e.message));
    await boot(B);
    for (const p of [A, B]) await p.evaluate(() => {
      window.__libWrites7472 = 0; window.__libLast7472 = null;
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') { window.__libWrites7472++; window.__libLast7472 = v; } return orig.call(this, k, v); };
    });
    return { c, A, B };
  };
  const add = (id) => `(async () => { const i = document.getElementById('linkInput'), b2 = document.getElementById('queueBtn'); i.value = 'https://youtu.be/${id}'; b2.click(); await new Promise(r => setTimeout(r, 250)); return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map(x => x.id); })()`;
  try {
    // case 1: a tab that has been sitting open saves after the other tab added a row - both must survive
    let { c, A, B } = await openTabs();
    await A.evaluate(add('aaa00000001'));
    await A.waitForTimeout(250);
    await B.evaluate(add('bbb00000002'));
    await A.waitForTimeout(400);
    const final = await A.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map(x => x.id));
    assert.ok(final.indexOf('aaa00000001') >= 0, 'the row tab A queued must survive tab B saving from a stale copy; queue holds ' + JSON.stringify(final));
    assert.ok(final.indexOf('bbb00000002') >= 0, 'and the row tab B queued must be there too; queue holds ' + JSON.stringify(final));
    assert.equal(final.length, 2, 'no duplicates and no losses: ' + JSON.stringify(final));
    const before = await Promise.all([A.evaluate(() => window.__libWrites7472), B.evaluate(() => window.__libWrites7472)]);
    await A.waitForTimeout(900);
    const after = await Promise.all([A.evaluate(() => window.__libWrites7472), B.evaluate(() => window.__libWrites7472)]);
    assert.deepEqual(after, before, 'the two tabs must stop writing once their copies agree (writes went ' + JSON.stringify(before) + ' -> ' + JSON.stringify(after) + ')');
    await c.close();

    // case 2: the same two rows added from two stale copies in opposite orders - identical lists, then quiet
    ({ c, A, B } = await openTabs());
    await A.evaluate(add('ccc00000001'));
    await A.evaluate(add('ccc00000002'));
    await A.waitForTimeout(300);
    await B.evaluate(add('ccc00000002'));
    await B.evaluate(add('ccc00000001'));
    await A.waitForTimeout(900);
    const stored = await A.evaluate(() => localStorage.getItem('vp-library.v1'));
    const lastA = await A.evaluate(() => window.__libLast7472);
    const lastB = await B.evaluate(() => window.__libLast7472);
    const seenA = await A.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map(x => x.id));
    const seenB = await B.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.map(x => x.id));
    assert.deepEqual(seenA, seenB, 'both tabs must see the same order: ' + JSON.stringify([seenA, seenB]));
    assert.equal(seenA.length, 2, 'both rows must be there: ' + JSON.stringify(seenA));
    const lists = (raw) => { const o = JSON.parse(raw); return JSON.stringify({ queue: o.queue, favs: o.favs, later: o.later, hist: o.hist }); };
    if (lastA !== null && lastB !== null) assert.equal(lists(lastA), lists(lastB), 'the two tabs must have written identical lists, not just the same set');
    assert.equal(lists(stored), lists(lastA), 'the stored copy must be exactly what the tab wrote');
    const quiet = await Promise.all([A.evaluate(() => window.__libWrites7472), B.evaluate(() => window.__libWrites7472)]);
    await A.waitForTimeout(700);
    const quiet2 = await Promise.all([A.evaluate(() => window.__libWrites7472), B.evaluate(() => window.__libWrites7472)]);
    assert.deepEqual(quiet2, quiet, 'the tabs must settle here too (writes ' + JSON.stringify(quiet) + ' -> ' + JSON.stringify(quiet2) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS a tab saving from a stale copy keeps the other tab rows and the tabs settle (writes A/B ' + JSON.stringify(after) + ')');
    await c.close();
  } finally { await b.close(); await new Promise(r => srv.close(r)); }
})().catch(e => { console.error(e); process.exitCode = 1; });
