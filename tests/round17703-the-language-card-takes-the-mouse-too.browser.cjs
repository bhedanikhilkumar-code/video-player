// Round 17703 (w6), re-landing round 16412 (w4): the first-open language card says it is a modal dialog (role=dialog, aria-modal=true) and it takes
// the keyboard away from the player behind it - every keydown is stopped in the capture phase. Its pointer did not agree:
// the card is a top-layer popover with pointer-events:none over the whole screen, so a mouse click went straight through
// to the player underneath. A first-time visitor could start a video with the mouse while Space, M and the arrows did
// nothing, with no way to see why. This guard drives the real entry path: a fresh profile, the app's own card, the app's
// own file picker, the player's own element - and asks what the person gets at that point.
//
// It is written to fail on the tree it lives in before the fix:
//   A  the point over the player is intercepted by the card (elementFromPoint lands inside #lp360)
//   B  a click there does not start the video
//   C  the card's own "Keep English" still closes it, and then the player answers both mouse and keyboard - the accept
//      case, so a fix that simply locks the page cannot pass.
const path = require('node:path'), fs = require('node:fs'), http = require('node:http');
const { chromium } = require('playwright');
const ROOT = process.env.VP_APP || path.resolve(__dirname, '..');
const CLIP = Buffer.from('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', 'base64');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webm': 'video/webm' };
const fails = [];
const say = (s) => console.log(s);
function want(cond, msg) { if (cond) say('  ok   ' + msg); else { say('  FAIL ' + msg); fails.push(msg); } }
const server = http.createServer((q, r) => {
  const u = decodeURIComponent((q.url || '/').split('?')[0]);
  if (u === '/clip.webm') { r.writeHead(200, { 'Content-Type': 'video/webm', 'Content-Length': CLIP.length }); r.end(CLIP); return; }
  const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  say('guard: measuring ' + ROOT);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1000 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips-off.v1', '1'); } catch (e) {} });
    const p = await ctx.newPage();
    await p.goto('http://127.0.0.1:' + port + '/index.html');
    await p.waitForSelector('#lp360', { timeout: 15000 });
    await p.waitForTimeout(900);
    const open = await p.evaluate(() => { const o = document.getElementById('lp360'); return !!(o && o.matches(':popover-open')); });
    want(open, 'the first-open language card is up, as a real popover (a fresh profile sees it)');
    if (!open) throw new Error('no card to measure');
    await p.setInputFiles('#lpFile', { name: 'clip.webm', mimeType: 'video/webm', buffer: CLIP });
    let ready = 0;
    for (let i = 0; i < 40; i++) { ready = await p.evaluate(() => { const v = document.querySelector('video#lpVideo'); return v ? v.readyState : 0; }); if (ready >= 2) break; await p.waitForTimeout(250); }
    want(ready >= 2, 'a file from this device is loaded and decodable (readyState ' + ready + '), so the player is really there');
    if (ready < 2) throw new Error('no playable file');
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.pause(); });
    for (let k = 0; k < 14; k++) {
      const r = await p.evaluate(() => { const v = document.getElementById('lpVideo'); const q = v.getBoundingClientRect(); return { y: q.y, h: q.height }; });
      if (r.y > 40 && r.y + 60 < await p.evaluate(() => window.innerHeight)) break;
      await p.evaluate(({ dy }) => {
        try { document.documentElement.style.scrollBehavior = 'auto'; document.body.style.scrollBehavior = 'auto'; } catch (e) {}
        let n = document.getElementById('lpVideo');
        let moved = false;
        while (n && n !== document.documentElement) {
          try { n.style.scrollBehavior = 'auto'; } catch (e) {}
          if (n.scrollHeight > n.clientHeight + 4) { n.scrollTop = n.scrollTop + dy; moved = true; }
          n = n.parentElement;
        }
        if (!moved) window.scrollTo(0, window.scrollY + dy);
      }, { dy: Math.round(r.y - 80) });
      await p.waitForTimeout(250);
    }
    const pt = await p.evaluate(() => {
      const v = document.getElementById('lpVideo'), c = document.querySelector('.lp360-card');
      const r = v.getBoundingClientRect(), q = c.getBoundingClientRect();
      const inside = (x, y) => x >= q.x && x <= q.x + q.width && y >= q.y && y <= q.y + q.height;
      const W = window.innerWidth, H = window.innerHeight;
      const x0 = Math.max(r.x, 0), x1 = Math.min(r.x + r.width, W), y0 = Math.max(r.y, 0), y1 = Math.min(r.y + r.height, H);
      if (x1 - x0 < 20 || y1 - y0 < 20) return null;
      // a point over the player, inside the viewport, that the card itself does not cover
      const cands = [[x0 + 10, y0 + 10], [x1 - 10, y0 + 10], [x0 + 10, y1 - 10], [x1 - 10, y1 - 10], [(x0 + x1) / 2, y0 + 10]];
      for (const [x, y] of cands) if (!inside(x, y) && x > 0 && x < W && y > 0 && y < H) return { x, y, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } };
      return null;
    });
    want(!!pt, 'a point over the player exists that the card itself does not cover' + (pt ? '' : ' [video ' + JSON.stringify(await p.evaluate(() => { const v = document.getElementById('lpVideo'), c = document.querySelector('.lp360-card'); const r = v.getBoundingClientRect(), q = c.getBoundingClientRect(); return { v: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], card: [Math.round(q.x), Math.round(q.y), Math.round(q.width), Math.round(q.height)], wh: [window.innerWidth, window.innerHeight], pe: getComputedStyle(c.parentNode).pointerEvents }; })) + ']'));
    if (!pt) throw new Error('nowhere to click');
    const hit = await p.evaluate(({ x, y }) => {
      const e = document.elementFromPoint(x, y);
      if (!e) return { what: 'nothing' };
      const card = e.closest ? e.closest('#lp360') : null;
      return { what: e.tagName + '#' + (e.id || '') + (card ? ' inside #lp360' : ''), inCard: !!card };
    }, pt);
    want(hit.inCard, 'the point over the player is intercepted by the open card, not handed to the player (it hit ' + hit.what + ')');
    await p.mouse.click(pt.x, pt.y);
    await p.waitForTimeout(700);
    const after = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return { paused: v.paused, t: Math.round(v.currentTime * 100) / 100 }; });
    want(after.paused === true, 'a click there does not start the video behind the card (paused ' + after.paused + ', t ' + after.t + ')');
    // C: the card's own control still works, and then the player answers mouse and keyboard both.
    await p.click('#lp360 .lp360-x');
    await p.waitForTimeout(500);
    const gone = await p.evaluate(() => !document.getElementById('lp360'));
    want(gone, 'the card\'s own "Keep English" still closes it');
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 0; v.pause(); });
    await p.click('#lpVideo', { position: { x: 8, y: 8 } });
    await p.waitForTimeout(700);
    const playing = await p.evaluate(() => !document.getElementById('lpVideo').paused);
    want(playing, 'with the card gone a click on the player starts it (the fix does not lock the page)');
    await p.keyboard.press('Space');
    await p.waitForTimeout(500);
    const paused = await p.evaluate(() => document.getElementById('lpVideo').paused);
    want(paused, 'and Space pauses it - mouse and keyboard agree again');
  } catch (e) {
    say('  FAIL ' + (e && e.message ? e.message : e));
    fails.push(String(e && e.message ? e.message : e));
  } finally {
    await b.close(); server.close();
  }
  if (fails.length) { say('GUARD FAILED: ' + fails.length + ' check(s)'); process.exit(1); }
  say('GUARD PASSED');
});
