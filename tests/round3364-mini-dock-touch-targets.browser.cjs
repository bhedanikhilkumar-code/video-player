// Round 3364: the docked mini player's buttons are finger sized.
// In the dock the chips were 40px tall and as narrow as 30px on a 390x844 phone (30x38 for the
// mark, A-B and copy chips, 32-36px for favourite, later and mute), all under the 44px a finger
// needs. Every chip in the dock now has a 44px floor in both directions, and the dock still fits
// the screen with a real touch on one of them still doing its job.
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const seed = () => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  localStorage.setItem('vp-library.v1', JSON.stringify({
    hist: [{ id: 'dQw4w9WgXcQ', title: 'One', ts: Date.now() - 864e5, dur: 600, t: 120 }],
    favs: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }], later: []
  }));
};
const stubPlayer = () => {
  let n = 0;
  const t = setInterval(() => {
    document.querySelectorAll('iframe').forEach(f => { try {
      f.contentWindow.postMessage(JSON.stringify({ event: 'onStateChange', info: 1 }), '*');
      f.contentWindow.postMessage(JSON.stringify({ event: 'infoDelivery', info: { currentTime: 30, duration: 100, playerState: 1 } }), '*');
    } catch (e) {} });
    if (++n >= 8) clearInterval(t);
  }, 250);
};
async function run(vw, vh, port, label) {
  const s = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  await new Promise(r => s.listen(port, r));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: vw, height: vh }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await c.route('**/*', r => r.request().url().includes('youtube-nocookie.com/embed/')
      ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>frame</title>' })
      : r.continue());
    await p.goto('http://localhost:' + port + '/?cb=' + label, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(seed);
    await p.goto('http://localhost:' + port + '/?cb=' + label + 'b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(800);
    await p.evaluate(stubPlayer);
    await p.evaluate(() => { const l = document.getElementById('linkInput'); if (l) l.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
    await p.waitForTimeout(2400);
    await p.evaluate(() => { document.getElementById('lhStats').scrollIntoView({ block: 'start', behavior: 'instant' }); });
    // The dock slides in with a scale animation. A fixed wait once measured every chip at 41x41 - the 0.93
    // scale still running - which is a timing artefact, not a small target. Wait for the dock's animations to
    // finish and for its transform to be identity before measuring anything.
    const settled = await p.evaluate(async () => {
      const d = document.getElementById('playerDock');
      // The dock carries a looping decoration, so "no animations running" never becomes true here. Its scale
      // does settle, so hold the measured chip boxes still across frames instead.
      const sig = () => Array.from(d.querySelectorAll('#miniTools .chip, #miniTools button'))
        .map(e => { const r = e.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); })
        .join(',');
      const deadline = performance.now() + 5000;
      let last = null, still = 0;
      while (performance.now() < deadline) {
        const now = sig();
        if (now === last && now) { if (++still >= 4) return true; } else still = 0;
        last = now;
        await new Promise(r => requestAnimationFrame(r));
      }
      return false;
    });
    assert.equal(settled, true, label + ': the dock animation settled before measuring');
    await p.waitForTimeout(150);
    const dock = await p.evaluate(() => {
      const d = document.getElementById('playerDock');
      const r = d.getBoundingClientRect();
      const chips = Array.from(d.querySelectorAll('#miniTools .chip, #miniTools button')).map(e => {
        const cr = e.getBoundingClientRect();
        return { id: e.id || (e.textContent || '').trim().slice(0, 10), w: Math.round(cr.width), h: Math.round(cr.height) };
      }).filter(x => x.w > 0 && x.h > 0);
      return {
        mini: d.classList.contains('is-mini'),
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        chips, vw: innerWidth, vh: innerHeight
      };
    });
    assert.equal(dock.mini, true, label + ': the dock is in its mini state');
    assert.ok(dock.chips.length >= 10, label + ': the dock tools are on screen (' + dock.chips.length + ')');
    const small = dock.chips.filter(ch => ch.w < 44 || ch.h < 44).map(ch => ch.id + ' ' + ch.w + 'x' + ch.h);
    assert.deepEqual(small, [], label + ': every dock chip is at least 44x44 for a finger');
    assert.ok(dock.rect.x >= 0 && dock.rect.x + dock.rect.w <= dock.vw + 1, label + ': the dock still fits the screen width');
    assert.ok(dock.rect.y >= 0 && dock.rect.y + dock.rect.h <= dock.vh + 1, label + ': and the screen height');
    // a real touch on the favourite chip still favourites the video
    const fav = await p.evaluate(() => {
      const e = document.getElementById('miniFav');
      const r = e.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const top = document.elementFromPoint(cx, cy);
      return { x: cx, y: cy, topId: top ? (top.id || top.className) : null, onTop: !!(top && (top === e || e.contains(top))) };
    });
    assert.equal(fav.onTop, true, label + ': the favourite chip is under the finger (' + fav.topId + ')');
    await p.touchscreen.tap(fav.x, fav.y);
    await p.waitForTimeout(500);
    const favs = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1')).favs || []).map(x => x.id));
    assert.deepEqual(favs, ['dQw4w9WgXcQ'], label + ': a real touch on the dock favourite chip saves the video');
    assert.deepEqual(errors, []);
    console.log('PASS ' + label + ': every docked mini player chip is 44x44 or more and a real touch on one still works');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
}
(async () => { await run(390, 844, 8656, 'portrait'); await run(844, 390, 8657, 'landscape'); })();
