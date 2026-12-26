// GUARD-BUDGET: 45 s - measured 20 to 26 s on this box in the lane's own runs at 2026-12-26 03:2x, with a second
// browser running beside it; the number is the measurement plus a margin, not the measurement.
// Round 14466 (lane w27): the cap does not keep the file it dropped.
//
// Measured on the tip (2026-12-26, app-1.ee5bfc39.js): forty files on the Recommended shelf and a saved place on the
// oldest of them. Opening one more file made the card say "Recommended holds 40 files - k00.mp4 dropped off it." and the
// same card still listed k00.mp4, as a "Continue from 0:30" row - the percentage gone with the row the cap had just
// dropped. The place for it stayed in vp-lp-pos.v1, so the file the card said it forgot kept its place for good.
//
// The guard reads the card: the sentence names the dropped file, and no row on that card is that file. The control keeps
// the shelf one short of the cap, where the same file's place must stay and its row must be there - so a fix that simply
// drops places cannot pass this. The clip it opens is its own (tests/fixtures/w27-cap-clip.mp4), not one from /tmp.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  const tries = [process.env.VP_PLAYWRIGHT, 'playwright', '/tmp/vbr-fast/node_modules/playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) {} }
  throw new Error('playwright not found - set VP_PLAYWRIGHT to the playwright package this box has');
})();

const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const clip = path.join(root, 'tests', 'fixtures', 'w27-cap-clip.mp4');

(async () => {
  if (!fs.existsSync(clip)) throw new Error('the guard carries its own clip and it is missing: ' + clip);
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1400 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const now = Math.floor(Date.now() / 1000);
  const seed = (count) => {
    const hist = {};
    for (let i = 0; i < count; i++) {
      const n = 'k' + String(i).padStart(2, '0') + '.mp4';
      hist['file:' + n + '|' + (7000 + i) + '|1700000' + String(400000 + i)] = { p: 1, t: now - (4000 - i * 10), d: 60, n };
    }
    const pos = { 'k00.mp4|7000|1700000400000': { t: 30, a: now } };
    return { hist, pos };
  };
  const boot = async (cb, data) => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-lphist.v1', JSON.stringify(d.hist));
      localStorage.setItem('vp-lp-pos.v1', JSON.stringify(d.pos));
    }, data);
    await p.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1400);
  };
  const read = () => p.evaluate(() => {
    const words = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const ul = document.getElementById('lpRecsList505');
    const rows = ul ? Array.from(ul.querySelectorAll('li')).filter((li) => li.getClientRects().length).map((li) => ({
      name: ((li.querySelector('.pl-name') || {}).textContent || '').trim(),
      sub: ((li.querySelector('.rec-sub') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    })) : [];
    return { rows, msg: words(document.getElementById('lpRecsMsg505')) };
  });
  const openClip = async () => { const i = await p.$('#lpFile'); await i.setInputFiles(clip); await p.waitForTimeout(3000); };
  try {
    await boot('w27capplace' + Date.now(), seed(40));
    await openClip();
    const atCap = await read();
    assert.match(atCap.msg, /Recommended holds 40 files - k00\.mp4 dropped off it\./,
      'the cap must say which file it dropped - the card said "' + atCap.msg + '"');
    const kept = atCap.rows.filter((r) => r.name === 'k00.mp4');
    assert.equal(kept.length, 0,
      'the card says it dropped k00.mp4, so k00.mp4 must not be on that card - it is there as "' + (kept[0] ? kept[0].sub : '') + '"');

    await boot('w27capplace39' + Date.now(), seed(39));
    await openClip();
    const under = await read();
    assert.equal(under.msg, '', 'forty files are the cap, so a shelf one short must say nothing about a drop - it said "' + under.msg + '"');
    const still = under.rows.filter((r) => r.name === 'k00.mp4');
    assert.equal(still.length, 1,
      'under the cap the file keeps its saved place, so its row must be there - the card drew ' + under.rows.length + ' rows and ' + still.length + ' of them were k00.mp4');
    assert.match(still[0].sub, /^Continue from 0:30 · 50%$/,
      'under the cap the row keeps its place and its percentage - it read "' + still[0].sub + '"');
    console.log('ok: the cap takes the dropped file off the card, and a shelf under the cap keeps the same row with its percentage');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('GUARD-FAIL ' + (e && e.message || e)); process.exit(1); });
