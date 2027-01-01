// Round 3363: an Undo toast stays tappable while a video sits in the docked mini player.
// The dock is a popover, so it painted over the toast: with a video docked and a queue row
// removed, the point in the middle of the toast's Undo button hit the dock's bar instead
// (measured on a 390x844 and an 844x390 phone), so the undo could not be taken. The toast now
// sits above the dock's measured height in portrait and beside it on a landscape phone.
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const seed = () => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  const now = Date.now(), d = 864e5;
  localStorage.setItem('vp-library.v1', JSON.stringify({
    hist: [{ id: 'dQw4w9WgXcQ', title: 'One', ts: now - d * 2, dur: 600, t: 120 }],
    favs: [],
    queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: 'abcdefghijk', title: 'Two' }],
    later: []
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
    // Scroll away from the player so the dock goes mini, then remove a queue row for an Undo toast.
    await p.evaluate(() => { document.getElementById('lhQueue').scrollIntoView({ block: 'start', behavior: 'instant' }); });
    await p.waitForTimeout(800);
    const mini = await p.evaluate(() => document.getElementById('playerDock').classList.contains('is-mini'));
    assert.equal(mini, true, label + ': the dock is in its mini state');
    const rm = await p.evaluate(() => {
      const row = document.querySelector('#queueList .lib-item');
      const chip = Array.from(row.querySelectorAll(':scope > .chip')).find(c => c.textContent.trim() === 'Remove');
      const r = chip.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: Math.round(r.height) };
    });
    // w8-guardrepair-press: a coordinate tap that misses looks exactly like a note that never came. The press is made on
    // the chip itself and then asserted: the row has to leave the list before the note is read. Measured 2027-01-01: with
    // a coordinate tap the row stayed (2 rows before and after) and the guard blamed the app for a note it never raised.
    const rowsBefore = await p.evaluate(()=>document.querySelectorAll('#queueList .lib-item').length);
    const pressed = await p.evaluate(()=>{ const row=document.querySelector('#queueList .lib-item'); if(!row) return false;
      const chip=[...row.querySelectorAll('.chip')].find(c=>/^Remove/.test(c.getAttribute('aria-label')||'')||(c.textContent||'').trim()==='Remove');
      if(!chip) return false; chip.click(); return true; });
    assert.equal(pressed,true,label+': the Remove chip is there to press');
    const pressLanded = await p.waitForFunction((n)=>document.querySelectorAll('#queueList .lib-item').length<n,rowsBefore,{polling:100,timeout:8000}).then(()=>true).catch(()=>false);
    assert.equal(pressLanded,true,label+': the press landed - the row left the list');
    await p.waitForTimeout(300);
    const m = await p.evaluate(() => {
      const t = document.getElementById('vpToast'), tr = t.getBoundingClientRect(), cs = getComputedStyle(t);
      const u = t.querySelector('.vp-undo') || t.querySelector('button');
      const ur = u.getBoundingClientRect();
      const top = document.elementFromPoint(ur.left + ur.width / 2, ur.top + ur.height / 2);
      return {
        shown: t.classList.contains('show'), opacity: cs.opacity,
        toast: { x: Math.round(tr.x), y: Math.round(tr.y), w: Math.round(tr.width), h: Math.round(tr.height) },
        undo: { x: Math.round(ur.x), y: Math.round(ur.y), w: Math.round(ur.width), h: Math.round(ur.height) },
        topIsUndo: !!(top && (top === u || u.contains(top))),
        topId: top ? (top.id || top.className || top.tagName) : null,
        vw: innerWidth, vh: innerHeight
      };
    });
    assert.equal(m.shown, true, label + ': the undo toast is up');
    assert.equal(m.topIsUndo, true, label + ': the Undo button is the element under the finger, not the dock (' + m.topId + ')');
    assert.ok(m.toast.y >= 0 && m.toast.y + m.toast.h <= m.vh, label + ': the toast stays inside the screen (' + m.toast.y + '..' + (m.toast.y + m.toast.h) + ' of ' + m.vh + ')');
    assert.ok(m.undo.w >= 44 && m.undo.h >= 44, label + ': the Undo button is finger sized (' + m.undo.w + 'x' + m.undo.h + ')');
    // and a real touch on it undoes the removal
    await p.touchscreen.tap(m.undo.x + m.undo.w / 2, m.undo.y + m.undo.h / 2);
    await p.waitForTimeout(600);
    const q = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).queue.length);
    assert.equal(q, 2, label + ': a real touch on Undo puts the row back (' + q + ' in the queue)');
    assert.deepEqual(errors, []);
    console.log('PASS ' + label + ': the undo toast is above the docked mini player and its Undo works on a real touch');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
}
(async () => { await run(390, 844, 8652, 'portrait'); await run(844, 390, 8653, 'landscape'); })();
