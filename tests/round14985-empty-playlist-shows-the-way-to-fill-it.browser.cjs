// Round 14985 (w2): an empty playlist still shows the way to fill it.
//
// Measured on the base before the round was written: a saved playlist with no videos draws its card, and the card's
// "Add the queue to this playlist" chip is the one control that fills it from the queue. This guard asks for that chip
// on the empty card, reachable - connected to the page, with a box, inside the card's own row, and not disabled.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');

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

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1400 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'DDDDDDDDDDD', title: 'Queue one', dur: 600 }], favs: [], later: [], hist: [],
    }));
    if (!localStorage.getItem('vp-playlists.v1')) localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { id: 'PL1', name: 'Empty one', items: [] },
    ]));
  } catch (e) {} });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1600);

  const card = await p.evaluate(() => {
    const list = document.getElementById('plList');
    const row = list ? Array.from(list.querySelectorAll('li')).find((li) => /Empty one/.test(li.textContent || '')) : null;
    if (!row) return { row: false };
    const chip = Array.from(row.querySelectorAll('button')).find((b) => /Add the queue to/i.test(b.textContent || ''));
    const total = document.getElementById('plTotalLine');
    const box = chip ? chip.getBoundingClientRect() : null;
    return {
      row: true,
      line: total ? (total.textContent || '').replace(/\s+/g, ' ').trim() : null,
      cardText: (row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      chip: chip ? {
        text: (chip.textContent || '').trim(),
        connected: chip.isConnected,
        disabled: chip.disabled === true || chip.getAttribute('aria-disabled') === 'true',
        inRow: row.contains(chip),
        box: box ? { w: Math.round(box.width), h: Math.round(box.height) } : null,
        visible: chip.offsetParent !== null && !chip.hidden && box.width > 0 && box.height > 0,
      } : null,
    };
  });

  assert.equal(card.row, true, 'the empty playlist draws its card: ' + JSON.stringify(card).slice(0, 300));
  assert.ok(card.chip, 'the empty card carries the way to fill it from the queue: ' + JSON.stringify(card).slice(0, 400));
  assert.equal(card.chip.connected, true, 'the chip is on the page: ' + JSON.stringify(card.chip));
  assert.equal(card.chip.inRow, true, 'inside its own card: ' + JSON.stringify(card.chip));
  assert.equal(card.chip.disabled, false, 'and not disabled: ' + JSON.stringify(card.chip));
  assert.equal(card.chip.visible, true, 'and reachable, with a box on screen: ' + JSON.stringify(card.chip));

  // and it does what it says: the queue lands in the empty playlist
  await p.evaluate(() => {
    const list = document.getElementById('plList');
    const row = Array.from(list.querySelectorAll('li')).find((li) => /Empty one/.test(li.textContent || ''));
    const chip = Array.from(row.querySelectorAll('button')).find((b) => /Add the queue to/i.test(b.textContent || ''));
    chip.click();
  });
  await p.waitForTimeout(1000);
  const after = await p.evaluate(() => {
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    const total = document.getElementById('plTotalLine');
    return {
      line: total ? (total.textContent || '').replace(/\s+/g, ' ').trim() : null,
      items: pls.map((x) => (x.items || []).map((i) => i && i.id)),
    };
  });
  assert.deepEqual(after.items, [['DDDDDDDDDDD']], 'the queue video is in the playlist: ' + JSON.stringify(after));
  assert.match(String(after.line), /1 playlist · 1 video\b/, 'and the line says one video: ' + JSON.stringify(after));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round14985: an empty playlist shows the way to fill it - ' + JSON.stringify({ chip: card.chip, after }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });
