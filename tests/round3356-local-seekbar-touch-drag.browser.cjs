// Round 3356: dragging the local file's seek bar with a finger scrubs, and the page stays put.
// The bar is a role="slider" that previews and seeks the local file, and every test of it so
// far used the keyboard. This drags it with a real touch: the time follows the finger, the
// preview thumb shows during the drag, and the page does not scroll underneath (the bar is
// touch-action:none, so a sideways drag must not turn into a page swipe).
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os'), cp = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp3356-')), demo = path.join(dir, 'demo.mp4');
  cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=12', '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '40', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '36', '-c:a', 'aac', '-y', demo]);
  const bytes = fs.readFileSync(demo);
  const s = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  // Two lanes can run this test at the same time: the server is pinned to IPv4 loopback, it
  // takes the fixed port when that is free and otherwise asks the kernel for one, and the test
  // routes on the port actually bound - a parallel run is then never a false red on EADDRINUSE
  // (vp-free-port).
  const origin = await new Promise((res, rej) => {
    const done = () => res('http://127.0.0.1:' + s.address().port);
    const bad = e => { if (e && e.code === 'EADDRINUSE') { s.removeListener('error', bad); s.listen(0, '127.0.0.1', done); } else rej(e); };
    s.once('error', bad);
    s.listen(8571, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await c.route('**/*', r => r.request().url().includes('youtube-nocookie.com/embed/')
      ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>frame</title>' })
      : r.continue());
    await p.goto(origin + '/?cb=3356', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=3356b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.locator('#lpFile').setInputFiles({ name: 'demo.mp4', mimeType: 'video/mp4', buffer: bytes });
    await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
    await p.evaluate(() => { document.getElementById('lpSeekWrap').scrollIntoView({ block: 'center', behavior: 'instant' }); });
    await p.waitForTimeout(500);
    const box = await p.evaluate(() => {
      const r = document.getElementById('lpSeekBar').getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height, dur: document.querySelector('#lpVideo').duration, scrollY: Math.round(window.scrollY) };
    });
    assert.ok(box.dur > 20, 'the demo file is loaded and long enough to scrub (' + box.dur + 's)');
    const y = box.top + box.height / 2, x0 = box.left + box.width * 0.2, x1 = box.left + box.width * 0.7;
    const cdp = await c.newCDPSession(p);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y, id: 1 }] });
    await p.waitForTimeout(120);
    for (let i = 1; i <= 6; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 6, y, id: 1 }] });
      await p.waitForTimeout(70);
    }
    const mid = await p.evaluate(() => ({ t: document.querySelector('#lpVideo').currentTime, thumb: !document.getElementById('lpThumb').hidden, scrollY: Math.round(window.scrollY) }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(400);
    const end = await p.evaluate(() => ({ t: document.querySelector('#lpVideo').currentTime, scrollY: Math.round(window.scrollY), dur: document.querySelector('#lpVideo').duration }));
    assert.ok(mid.thumb, 'the preview thumb follows the finger while dragging');
    assert.ok(Math.abs(end.t - end.dur * 0.7) < end.dur * 0.08, 'the file seeks to where the finger stopped (about 70% = ' + (end.dur * 0.7).toFixed(1) + 's, got ' + end.t.toFixed(1) + 's)');
    assert.equal(end.scrollY, box.scrollY, 'and the page does not scroll during the drag (' + box.scrollY + ' -> ' + end.scrollY + ')');
    assert.deepEqual(errors, []);
    console.log('PASS a real finger drag on the local seek bar scrubs to the finger and does not scroll the page');
  } finally { await b.close(); await new Promise(r => s.close(r)); fs.rmSync(dir, { recursive: true, force: true }); }
})();
