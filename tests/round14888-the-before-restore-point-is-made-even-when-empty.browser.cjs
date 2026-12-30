/* Round 14888 (lane w27): the restore confirm promises a safety point, so it must be made even when the lists are empty.
 *
 * What the screen says: pressing Restore asks "Queue 1 · Favourites 0 · Watch later 1 · Playlists 0. Restore the lists
 * from this point? Your current lists are saved as a restore point first." On the base that save is refused when the
 * current lists are empty (add() returns 0 without a force), so the state the person is looking at - an empty library -
 * is not kept, and the line above it is false. This guard empties the lists, restores, and checks the card.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');

function serve(root) {
  return http.createServer((q, r) => {
    try {
      const rel = new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html';
      const f = path.join(root, rel);
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
}

const fail = [];
function want(ok, what) { if (!ok) fail.push(what); }

(async () => {
  const srv = serve(ROOT);
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: process.env.VP_CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  try {
    const now = Date.now();
    const lib = {
      queue: [{ id: 'n0000000011', title: 'queue row', dur: 300, ts: now - 900000 }],
      later: [{ id: 'o0000000011', title: 'later row', dur: 300, ts: now - 900000 }],
      favs: [], hist: [],
    };
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(d));
    }, lib);
    await p.goto(origin + '/?cb=w27round' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1500);

    const points = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]') || [])
      .map((x) => ({ kind: x.kind, queue: (x.d && x.d.queue || []).length, later: (x.d && x.d.later || []).length })));
    const cardRows = () => p.evaluate(() => {
      const box = document.getElementById('rpRows');
      return box ? Array.from(box.querySelectorAll('.row')).map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80)) : null;
    });

    const before = await points();
    want(before.length > 0, 'the app should have made an automatic point, the store held: ' + JSON.stringify(before));

    // Empty the lists the way a person would: take both rows out, then reload so the app sees the new state.
    await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); l.queue = []; l.later = []; localStorage.setItem('vp-library.v1', JSON.stringify(l)); });
    await p.goto(origin + '/?cb=w27round2' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1500);

    const emptied = await p.evaluate(() => {
      const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { queue: (l.queue || []).length, later: (l.later || []).length };
    });
    want(emptied.queue === 0 && emptied.later === 0, 'the guard needs empty lists, it read: ' + JSON.stringify(emptied));

    const pressed = await p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('button')).filter((x) => x.getClientRects().length)
        .find((x) => /^Restore$/.test((x.textContent || '').trim()));
      if (!b) return false;
      b.click();
      return true;
    });
    want(pressed, 'the Restore chip should be on screen');
    await p.waitForTimeout(1500);

    const ask = await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); return bg ? (document.getElementById('vpAskMessage') || {}).textContent : null; });
    want(!!ask && /saved as a restore point first/i.test(ask), 'the confirm should promise the safety point, it said: ' + JSON.stringify(ask));
    await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); if (!bg) return; const b = Array.from(bg.querySelectorAll('button')); if (b.length) b[b.length - 1].click(); });
    await p.waitForTimeout(1800);

    const after = await points();
    const rows = await cardRows();
    const rowsText = (rows || []).join(' | ');
    const beforePoint = after.find((x) => x.kind === 'before');
    want(!!beforePoint, 'the confirm promised a safety point; the store held only: ' + JSON.stringify(after));
    want(!!beforePoint && beforePoint.queue === 0 && beforePoint.later === 0,
      'the safety point should hold the empty lists the person was looking at, it held: ' + JSON.stringify(beforePoint));
    want(/Before a restore/i.test(rowsText), 'the card should show the safety point, it showed: ' + JSON.stringify(rows));
    const msg = await p.evaluate(() => (document.getElementById('rpMsg') || {}).textContent || '');
    want(/Lists restored/i.test(msg), 'the card should say the lists were restored, it said: ' + JSON.stringify(msg));
    // ...and the rows came back.
    const lists = await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { queue: (l.queue || []).map((x) => x.title), later: (l.later || []).map((x) => x.title) }; });
    want(lists.queue.length === 1 && lists.later.length === 1, 'the restored lists should hold the two rows, they held: ' + JSON.stringify(lists));
  } catch (e) {
    fail.push('threw: ' + (e && e.message ? e.message : String(e)));
  } finally {
    await br.close();
    srv.close();
  }
  if (fail.length) { console.error('FAIL\n- ' + fail.join('\n- ')); process.exit(1); }
  console.log('PASS: restoring with empty lists still keeps a safety point, so the confirm is true and the restore can be undone.');
})();
