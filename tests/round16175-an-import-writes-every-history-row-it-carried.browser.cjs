// Guard: an import writes every history row the backup carried, and the list still draws only the cap.
// Round 16175 (w3-storage): the store may hold more rows than the cap (a device that was at 200 and then chose 20 keeps
// all of them, and the load path keeps them in histHeld395), but the import's merge ran histCapNow() over the merged
// list and dropped the rows above the cap for good. Measured on the tip: 25 rows at cap 20 exported, imported on an
// empty device, the store came back with 20 and the 5 the old device still held were gone.
const assert = require('node:assert/strict');
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.cwd();
const BACKUP = '/tmp/round16175-import-held-backup.json';
const ROWS = 25, CAP = 20;

function toneWav(secs) {
  const rate = 8000, frames = Math.round(rate * secs);
  const b = Buffer.alloc(44 + frames * 4);
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28);
  b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) { const t = i / rate; const s = Math.round(4000 * Math.sin(2 * Math.PI * 220 * t)); b.writeInt16LE(s, 44 + i * 4); b.writeInt16LE(s, 46 + i * 4); }
  return b;
}
const CLIP = '/tmp/round16175-import-held.mp4';
if (!fs.existsSync(CLIP)) fs.writeFileSync(CLIP, toneWav(0.5));

const rows = [];
for (let i = 1; i <= ROWS; i++) {
  const n = String(i).padStart(3, '0');
  // the row check accepts only an 11-character id, so a seeded row carries one (round 16169 is the file: key's own bug)
  rows.push({ id: ('histrow' + n + 'x').slice(0, 11), title: 'clip-' + n + '.mp4', ts: 1798316679576 + i, t: 0, dur: 0, done: true });
}
rows.sort((a, b) => b.ts - a.ts);

(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const device = async (seed) => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    // seed once: an init script runs on every navigation, and the import reloads the page
    await ctx.addInitScript(({ seed, CAP }) => {
      if (location.hostname !== '127.0.0.1') return;
      if (localStorage.getItem('vp-seeded-once') === '1') return;
      localStorage.setItem('vp-seeded-once', '1');
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histCap395: CAP }));
      localStorage.setItem('vp-library.v1', JSON.stringify(seed || { hist: [], favs: [], queue: [], later: [] }));
    }, { seed, CAP });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    return { ctx, p };
  };
  const shape = async (p) => {
    const l = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1') || '{}'));
    const hist = (l.hist || []).map((x) => ({ id: x.id, title: x.title, done: x.done === true }));
    const capMax = await p.evaluate(() => (typeof window.__vpHistCapMax === 'function' ? window.__vpHistCapMax() : null));
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button,a,[role=tab]')).find((x) => /^Library$/i.test((x.textContent || '').trim())); if (b) b.click(); });
    await p.waitForTimeout(1200);
    const drawn = await p.evaluate(() => { const ul = document.getElementById('histList'); return ul ? Array.from(ul.querySelectorAll('li.lib-item')).filter((li) => li.getClientRects().length).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()) : []; });
    return { store: hist.length, hist, drawn: drawn.length, done: hist.filter((x) => x.done).length, capMax };
  };
  try {
    const A = await device({ hist: rows, favs: [], queue: [], later: [] });
    const onA = await shape(A.p);
    console.log('A: store ' + onA.store + ', drawn ' + onA.drawn + ', watched ' + onA.done + ', cap ' + onA.capMax);
    assert.equal(onA.store, ROWS, 'premise: the old device holds all ' + ROWS + ' rows (' + onA.store + ')');
    assert.equal(onA.drawn, CAP, 'premise: the list draws the cap (' + onA.drawn + ' of ' + onA.store + ')');
    await A.p.evaluate(() => { const b = document.getElementById('libCopyBackup'); if (b) b.click(); });
    await A.p.waitForTimeout(1800);
    const backup = await A.p.evaluate(async () => await navigator.clipboard.readText());
    fs.writeFileSync(BACKUP, backup || '');
    assert.ok((backup || '').length > 100, 'premise: the backup was written (' + (backup || '').length + ' bytes)');
    await A.ctx.close();

    const B = await device(null);
    await B.p.setInputFiles('#libImportFile', BACKUP);
    await B.p.waitForTimeout(2200);
    const nav = B.p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null);
    await B.p.evaluate(() => { const d = document.getElementById('vpAskBg'); if (!d) return; const b = [...d.querySelectorAll('button')].find((x) => /^\s*Import\s*$/i.test((x.textContent || '').trim())); if (b) b.click(); });
    await nav; await B.p.waitForTimeout(2600);
    const onB = await shape(B.p);
    console.log('B after the import: store ' + onB.store + ', drawn ' + onB.drawn + ', watched ' + onB.done + ', cap ' + onB.capMax);
    assert.equal(onB.store, ROWS, 'the import dropped rows the backup carried and the old device held: store ' + onB.store + ' of ' + ROWS);
    assert.equal(onB.done, ROWS, 'the import dropped watched marks: ' + onB.done + ' of ' + ROWS);
    assert.equal(onB.drawn, CAP, 'the list draws more than the cap: ' + onB.drawn);
    assert.equal(onB.capMax, CAP, 'the cap setting did not come across: ' + onB.capMax);

    // no regression: the normal add path still trims to the cap
    await B.p.evaluate(() => { const e = document.getElementById('lpFile'); if (e) { e.hidden = false; e.removeAttribute('hidden'); e.style.cssText = 'position:fixed;top:0;left:0;width:2px;height:2px;opacity:1;z-index:2147483647'; } });
    await B.p.setInputFiles('#lpFile', CLIP, { timeout: 15000 });
    await B.p.evaluate(() => { const el = document.getElementById('lpFile'); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); });
    // Round 16175 (w3-storage): wait on the app's own signal - the video element carrying a source - with the deadline as
    // safety behind it, not in front of it. A played file costs about 15 s on this box, and a flat 15 s deadline for that
    // work failed once with the A/B pair already printed ("A: store 25, drawn 20, watched 25, cap 20" / "B after the
    // import: store 25, drawn 20, watched 25, cap 20"): the import had done its work and the wait, not the app, ran out.
    await B.p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 60000, polling: 40 });
    await B.p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v && typeof window.__vpFileHist14925 === 'function') window.__vpFileHist14925(v); });
    await B.p.waitForTimeout(900);
    const afterAdd = await shape(B.p);
    console.log('after one more play on the new device: store ' + afterAdd.store + ', drawn ' + afterAdd.drawn);
    // the store keeps the rows the cap is not drawing (that is the rule this round restores); the list is what holds the cap
    assert.ok(afterAdd.drawn <= CAP, 'the list drew past its cap after one more play: ' + afterAdd.drawn + ' rows at cap ' + CAP);
    assert.ok(afterAdd.store >= CAP, 'the store lost the rows it was holding: ' + afterAdd.store + ' at cap ' + CAP);
    assert.ok(afterAdd.hist.some((x) => /import-held\.mp4/.test(x.title || '')), 'the newly played file is not in the list');
    console.log('PASS an import writes every history row the backup carried, the list draws the cap, and a new play still trims.');
    await br.close(); srv.close();
  } catch (e) { console.log('FAIL ' + e.message); try { await br.close(); } catch (x) {} srv.close(); process.exit(1); }
})();
