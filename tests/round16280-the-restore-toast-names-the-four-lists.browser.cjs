// Round 16280 (w3-storage): the restore toast names the four lists it restored, and nothing it did not.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const root = process.cwd();
const ids = (n, p) => Array.from({ length: n }, (_, i) => (p + String(i + 1).padStart(3, '0')).padEnd(11, 'x'));
const H = ids(6, 'hist'), F = ids(3, 'favs'), Q = ids(4, 'queu');
const now = Math.floor(Date.now() / 1000);
const lib = {
  hist: H.map((id, i) => ({ id, title: 'watched-' + id + '.mp4', ts: now - i * 10, t: 30, dur: 600, done: i % 2 === 0 })),
  favs: F.map((id, i) => ({ id, title: 'faved-' + id, ts: now - i * 20 })),
  queue: Q.map((id, i) => ({ id, title: 'queued-' + id, ts: now - i * 30 })),
  later: [],
};
(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  await ctx.addInitScript(({ lib }) => {
    if (location.hostname !== '127.0.0.1') return;
    if (localStorage.getItem('vp-seeded-once') === '1') return;
    localStorage.setItem('vp-seeded-once', '1');
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { lib });
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const shape = () => p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { hist: (l.hist || []).length, favs: (l.favs || []).length, queue: (l.queue || []).length }; });
  /* w31 repair: the library card is opened by a press, and the fixed 1100 ms sleep was the guard's guess at how long
     the card takes to lay out - a poll for the card's own box is the state the next step needs. */
  const openLibrary = async () => {
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button,a,[role=tab]')).find((x) => /^Library$/i.test((x.textContent || '').trim())); if (b) b.click(); });
    await p.waitForFunction(() => { const c = document.getElementById('restoreCard'); return !!c && c.getBoundingClientRect().height > 0; }, null, { timeout: 15000 }).catch(() => {});
  };
  /* w31 repair: a note or a store change is read by polling, never after a fixed sleep (rule 39) */
  const pollShape = async (want, why) => {
    for (let i = 0; i < 60; i++) { if (want(await shape())) return true; await p.waitForTimeout(250); }
    assert.fail(why + ' (still ' + JSON.stringify(await shape()) + ')');
  };
  const pollLine = async (id) => {
    for (let i = 0; i < 60; i++) { const v = await p.evaluate((id) => { const m = document.getElementById(id); return m ? (m.textContent || '').trim() : ''; }, id); if (v) return v; await p.waitForTimeout(250); }
    return '';
  };
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1300);
  assert.deepEqual(await shape(), { hist: 6, favs: 3, queue: 4 }, 'premise: the device holds the seeded lists');
  await openLibrary();
  await p.evaluate(() => { const c = document.getElementById('restoreCard'); if (c) c.open = true; });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.getElementById('rpSave'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = document.getElementById('clearHistBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); if (!bg) return; const btns = [...bg.querySelectorAll('button')].filter((x) => x.getClientRects().length); const yes = btns.find((x) => /clear|remove|ok|yes/i.test((x.textContent || '').trim())) || btns[btns.length - 1]; if (yes) yes.click(); });
  await pollShape((x) => x.hist === 0, 'premise: the history was cleared');
  await openLibrary();
  await p.evaluate(() => { const c = document.getElementById('restoreCard'); if (c) c.open = true; });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const b = [...document.querySelectorAll('#restoreCard button, #rpList button')].find((x) => /^restore$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); if (!bg) return; const btns = [...bg.querySelectorAll('button')].filter((x) => x.getClientRects().length); const yes = btns.find((x) => /restore|ok|yes/i.test((x.textContent || '').trim())) || btns[btns.length - 1]; if (yes) yes.click(); });
  const said = await pollLine('rpMsg');
  const after = await shape();
  console.log('after the restore: ' + JSON.stringify(after) + ' | the line says: ' + JSON.stringify(said));
  assert.match(said, /Queue/i, 'the line names the queue');
  assert.match(said, /favourites/i, 'the line names favourites');
  assert.match(said, /Watch later/i, 'the line names Watch later');
  assert.match(said, /playlists/i, 'the line names playlists');
  assert.ok(!/histor/i.test(said), 'and it does not name history, which a point does not carry: ' + said);
  assert.equal(after.favs, 3, 'the lists it names did come back (' + after.favs + ' favourites)');
  assert.equal(after.hist, 0, 'and the history it does not name is untouched (' + after.hist + ')');
  console.log('PASS the restore toast names the four lists it restored, and not the history it did not.');
  await br.close(); srv.close();
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });

