// Guard: the device dock has a play/pause chip, its label follows the file, three chips fit the dock at 320px, and the
// two chips that were there before still do what they say.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.env.ROOT || process.cwd();
const fail = (m) => { console.log('FAIL ' + m); process.exitCode = 1; };
(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 320, height: 720 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
    await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 30000 });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 3; v.play().catch(() => {}); });
    await p.waitForTimeout(700);
    const state = () => p.evaluate(() => {
      const w = document.getElementById('lpViewWrap'), v = document.getElementById('lpVideo');
      const bar = document.querySelector('.lpMiniBar447');
      const wr = w.getBoundingClientRect();
      const chips = bar ? [...bar.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect();
        return { id: b.id, txt: b.textContent.trim(), aria: b.getAttribute('aria-label'),
          rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
          inside: r.right <= wr.right + 0.5 && r.left >= wr.left - 0.5 }; }) : [];
      return { docked: w.classList.contains('lpMini447'), paused: v.paused, ended: v.ended,
        wrap: [Math.round(wr.left), Math.round(wr.top), Math.round(wr.width), Math.round(wr.height)],
        barOverflow: bar ? bar.scrollWidth - bar.clientWidth : null, chips };
    });
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(1500);
    const d = await state();
    if (!d.docked) { fail('the device dock did not dock at 320px: ' + JSON.stringify(d)); return; }
    const byId = (id) => d.chips.find((c) => c.id === id);
    const play = byId('lpMiniPlay447'), back = byId('lpMiniBack447'), close = byId('lpMiniClose447');
    if (!play) { fail('the dock has no play/pause chip: ' + JSON.stringify(d.chips)); return; }
    if (!back || !close) { fail('the back or close chip went missing: ' + JSON.stringify(d.chips)); return; }
    if (d.chips.some((c) => c.rect[2] < 20 || c.rect[3] < 20 || !c.inside)) { fail('a chip is off the dock at 320px: ' + JSON.stringify(d.chips)); return; }
    if (d.barOverflow > 0) { fail('the bar overflows the dock at 320px by ' + d.barOverflow + 'px'); return; }
    if (d.paused) { fail('the file is not playing, so the label cannot be checked'); return; }
    if (play.txt !== 'Pause' || play.aria !== 'Pause the file') { fail('a playing file shows "' + play.txt + '" / "' + play.aria + '" instead of Pause the file'); return; }
    console.log('reachable: dock ' + JSON.stringify(d.wrap) + ', chips ' + JSON.stringify(d.chips.map((c) => [c.id, c.txt, c.rect[2]])) + ', bar overflow ' + d.barOverflow);

    // play/pause chip: pauses, says Play, plays again, says Pause
    await p.evaluate(() => document.getElementById('lpMiniPlay447').click());
    await p.waitForTimeout(800);
    const paused = await state();
    if (!paused.paused) { fail('the play/pause chip did not pause the file: ' + JSON.stringify(paused)); return; }
    const pl2 = paused.chips.find((c) => c.id === 'lpMiniPlay447');
    if (pl2.txt !== 'Play' || pl2.aria !== 'Play the file') { fail('a paused file shows "' + pl2.txt + '" / "' + pl2.aria + '" instead of Play the file'); return; }
    await p.evaluate(() => document.getElementById('lpMiniPlay447').click());
    await p.waitForTimeout(900);
    const playing = await state();
    if (playing.paused) { fail('the same chip did not play the file again: ' + JSON.stringify(playing)); return; }
    const pl3 = playing.chips.find((c) => c.id === 'lpMiniPlay447');
    if (pl3.txt !== 'Pause') { fail('a playing file shows "' + pl3.txt + '" after the second press'); return; }

    // the two chips that were already there still do what they say
    await p.evaluate(() => document.getElementById('lpMiniBack447').click());
    await p.waitForTimeout(1600);
    const afterBack = await state();
    if (afterBack.docked) { fail('the back chip left the dock docked'); return; }
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(1500);
    await p.evaluate(() => document.getElementById('lpMiniClose447').click());
    await p.waitForTimeout(900);
    const afterClose = await state();
    if (!afterClose.paused) { fail('the close chip did not pause the file: ' + JSON.stringify(afterClose)); return; }
    if (afterClose.docked) { fail('the close chip left the dock docked'); return; }
    console.log('PASS play/pause pauses and plays with a matching label at 320px; back and close unchanged');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { fail('threw: ' + (e && e.message)); });
