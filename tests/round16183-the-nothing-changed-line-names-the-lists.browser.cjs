// Guard: the "nothing changed" line names its scope - the lists a restore point holds - so a person who just
// cleared their history is not told that nothing changed anywhere.
// Round 16183 (w3-storage): the Save chip answered "Nothing changed since the last restore point." over a cleared
// history, because a point compares only queue, favourites, Watch later and playlists. The sentence was true about
// the lists and read as a claim about everything.
const assert = require('node:assert/strict');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.cwd();

const ids = (n, p) => Array.from({ length: n }, (_, i) => (p + String(i + 1).padStart(3, '0')).padEnd(11, 'x'));
const H = ids(12, 'hist'), Q = ids(6, 'queu');
const now = 1798316679000;
const lib = {
  hist: H.map((id, i) => ({ id, title: 'watched-' + id + '.mp4', ts: now - i * 1000, t: 30, dur: 600, done: i % 2 === 0 })),
  favs: [],
  queue: Q.map((id, i) => ({ id, title: 'queued-' + id, ts: now - i * 3000 })),
  later: [],
};

(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  // seed once: an init script runs on every navigation
  await ctx.addInitScript(({ lib }) => {
    if (location.hostname !== '127.0.0.1') return;
    if (localStorage.getItem('vp-seeded-once') === '1') return;
    localStorage.setItem('vp-seeded-once', '1');
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { lib });
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const points = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-restorepoints.v1') || '[]') || []).length);
  const msg = () => p.evaluate(() => { const m = document.getElementById('rpMsg'); return m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  const counts = () => p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { hist: (l.hist || []).length, queue: (l.queue || []).length }; });
  const openCard = async () => {
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button,a,[role=tab]')).find((x) => /^Library$/i.test((x.textContent || '').trim())); if (b) b.click(); });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { const c = document.getElementById('restoreCard'); if (c) c.open = true; });
    await p.waitForTimeout(300);
  };
  const clearList = async (id) => {
    const label = await p.evaluate((id) => { const b = document.getElementById(id); if (!b) return 'missing'; b.click(); return (b.textContent || '').trim(); }, id);
    await p.waitForTimeout(800);
    await p.evaluate(() => { const bg = document.getElementById('vpAskBg'); if (!bg) return; const btns = [...bg.querySelectorAll('button')].filter((x) => x.getClientRects().length); const yes = btns.find((x) => /clear|remove|ok|yes|haan/i.test((x.textContent || '').trim())) || btns[btns.length - 1]; if (yes) yes.click(); });
    await p.waitForTimeout(1300);
    return label;
  };
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    const start = await counts();
    assert.equal(start.hist, 12, 'premise: the device starts with 12 history rows (' + start.hist + ')');
    assert.equal(start.queue, 6, 'premise: the device starts with 6 queued rows (' + start.queue + ')');
    await openCard();
    const before = await points();

    // the lists are untouched, the history is not: the line must name the lists
    const cleared = await clearList('clearHistBtn');
    const afterHist = await counts();
    assert.equal(afterHist.hist, 0, 'premise: Clear emptied the history (' + afterHist.hist + ')');
    assert.equal(afterHist.queue, 6, 'premise: the queue is untouched by the history clear (' + afterHist.queue + ')');
    await p.evaluate(() => { const b = document.getElementById('rpSave'); if (b) b.click(); });
    await p.waitForTimeout(1200);
    const said = await msg();
    console.log('after clearing the history (' + JSON.stringify(cleared) + '), Save says: ' + JSON.stringify(said));
    assert.equal(await points(), before, 'premise: no point was saved when only the history changed (' + (await points()) + ' of ' + before + ')');
    assert.ok(/lists/i.test(said), 'the line does not say which half it speaks for: ' + JSON.stringify(said));
    assert.ok(!/^nothing changed since the last restore point\.?$/i.test(said), 'the line still claims nothing changed at all: ' + JSON.stringify(said));

    // a real list change still saves a point, in the words it already used
    const clearedQ = await clearList('clearQueueBtn');
    const afterQ = await counts();
    assert.equal(afterQ.queue, 0, 'premise: Clear emptied the queue (' + afterQ.queue + ')');
    await p.evaluate(() => { const b = document.getElementById('rpSave'); if (b) b.click(); });
    await p.waitForTimeout(1400);
    const said2 = await msg();
    const pts2 = await points();
    console.log('after clearing the queue (' + JSON.stringify(clearedQ) + '), Save says: ' + JSON.stringify(said2) + ' points ' + before + ' -> ' + pts2);
    assert.ok(pts2 > before, 'a changed list did not save a point: ' + before + ' -> ' + pts2);
    assert.ok(/saved/i.test(said2), 'a saved point is not reported as saved: ' + JSON.stringify(said2));
    console.log('PASS the nothing-changed line names the lists, and a changed list still saves a point.');
    await br.close(); srv.close();
  } catch (e) { console.log('FAIL ' + e.message); try { await br.close(); } catch (x) {} srv.close(); process.exit(1); }
})();
