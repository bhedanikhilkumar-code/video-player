// Guard: a file watched from this device is still in Recently watched after the app is opened again.
// Round 16174 (w3-storage): a played file's row is keyed "file:<name>|<size>|<mtime>", and the load validator
// (validItem) only accepts an 11-character id, so the row was refused at the next open - not drawn, counted as a
// bad row, and dropped by the next save. Measured first: after one play the store held the row and the list drew
// it; after a reload the row was still in the store but the list drew nothing and __vpBadRowsLoad9418 read 1.
const assert = require('node:assert/strict');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.cwd();

// the fixture is written here, so this guard never reads a path it did not create
function toneWav(secs) {
  const rate = 8000, frames = Math.round(rate * secs);
  const b = Buffer.alloc(44 + frames * 4);
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28);
  b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) { const t = i / rate; const s = Math.round(4000 * Math.sin(2 * Math.PI * 220 * t)); b.writeInt16LE(s, 44 + i * 4); b.writeInt16LE(s, 46 + i * 4); }
  return b;
}
const CLIP_A = '/tmp/round16174-a.mp4', CLIP_B = '/tmp/round16174-b.mp4';
if (!fs.existsSync(CLIP_A)) fs.writeFileSync(CLIP_A, toneWav(0.5));
if (!fs.existsSync(CLIP_B)) fs.writeFileSync(CLIP_B, toneWav(0.6));

(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  // seed once: an init script runs on every navigation, so a reload would otherwise wipe the store it is measuring
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    if (localStorage.getItem('vp-seeded-once') === '1') return;
    localStorage.setItem('vp-seeded-once', '1');
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const boot = async () => { await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 }); await p.waitForTimeout(1200); };
  const hist = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []);
  const drawn = () => p.evaluate(() => { const ul = document.getElementById('histList'); return ul ? Array.from(ul.querySelectorAll('li.lib-item')).filter((li) => li.getClientRects().length).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()) : []; });
  const openLibrary = async () => { await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button,a,[role=tab]')).find((x) => /^Library$/i.test((x.textContent || '').trim())); if (b) b.click(); }); await p.waitForTimeout(1000); };
  const watch = async (file) => {
    await p.evaluate(() => { const e = document.getElementById('lpFile'); if (e) { e.hidden = false; e.removeAttribute('hidden'); e.style.cssText = 'position:fixed;top:0;left:0;width:2px;height:2px;opacity:1;z-index:2147483647'; } });
    await p.setInputFiles('#lpFile', file, { timeout: 15000 });
    await p.evaluate(() => { const el = document.getElementById('lpFile'); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); });
    // wait for the open, not for a decode: the app's own recorder files the row from the opened file's identity
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 15000, polling: 40 });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v && typeof window.__vpFileHist14925 === 'function') window.__vpFileHist14925(v); });
    await p.waitForTimeout(600);
  };
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' }); await boot();

    await watch(CLIP_A);
    const first = await hist();
    assert.equal(first.length, 1, 'premise: a played file files one history row (' + JSON.stringify(first) + ')');
    assert.ok(/^file:/.test(first[0].id), 'premise: the row is keyed by the file identity (' + JSON.stringify(first[0].id) + ')');
    await openLibrary();
    const drawnFirst = await drawn();
    assert.ok(drawnFirst.some((t) => /round16174-a\.mp4/.test(t)), 'premise: the file is drawn in Recently watched in the same session (' + JSON.stringify(drawnFirst) + ')');

    await p.reload({ waitUntil: 'domcontentloaded' }); await boot();
    const badRows = await p.evaluate(() => window.__vpBadRowsLoad9418);
    await openLibrary();
    const drawnAfter = await drawn();
    const kept = await hist();
    console.log('after the next open: store ' + JSON.stringify(kept.map((x) => x.title)) + ', drawn ' + JSON.stringify(drawnAfter.map((t) => t.slice(0, 40))) + ', refused rows ' + badRows);
    assert.ok(drawnAfter.some((t) => /round16174-a\.mp4/.test(t)), 'a watched file is missing from Recently watched after the next open (drawn: ' + JSON.stringify(drawnAfter.map((t) => t.slice(0, 40))) + ')');
    assert.equal(badRows, 0, 'the load refused the file row as unreadable: ' + badRows + ' row(s)');

    await watch(CLIP_B);
    await p.reload({ waitUntil: 'domcontentloaded' }); await boot();
    await openLibrary();
    const drawnBoth = await drawn();
    const badRows2 = await p.evaluate(() => window.__vpBadRowsLoad9418);
    console.log('after the second file and another open: drawn ' + JSON.stringify(drawnBoth.map((t) => t.slice(0, 40))) + ', refused rows ' + badRows2);
    assert.ok(drawnBoth.some((t) => /round16174-a\.mp4/.test(t)) && drawnBoth.some((t) => /round16174-b\.mp4/.test(t)), 'both watched files are listed after the next open (' + JSON.stringify(drawnBoth.map((t) => t.slice(0, 40))) + ')');
    assert.equal(badRows2, 0, 'the load refused a file row as unreadable: ' + badRows2 + ' row(s)');
    console.log('PASS a watched file is still in Recently watched after the app is opened again.');
    await br.close(); srv.close();
  } catch (e) { console.log('FAIL ' + e.message); try { await br.close(); } catch (x) {} srv.close(); process.exit(1); }
})();
