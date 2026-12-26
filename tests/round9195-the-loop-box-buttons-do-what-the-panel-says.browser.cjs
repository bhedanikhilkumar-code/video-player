// Run with: node tests/round9195-the-loop-box-buttons-do-what-the-panel-says.browser.cjs
//
// #sc9 "A / B: set loop points A and B, X: clear the A-B loop" and #sc7616 "Next end: jumps between the loop's two ends,
// pausing on each. It is a button in the loop box and has no key of its own."
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const fx = require('./vp-fixtures.cjs');
const PORT = 8538;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.setInputFiles('#lpFile', fx.clip('loop-150s.mp4', 150));
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 120; }, null, { timeout: 30000 });
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); });

    const t = () => p.evaluate(() => document.getElementById('lpVideo').currentTime);
    const paused = () => p.evaluate(() => document.getElementById('lpVideo').paused);
    const seekTo = async (s) => { await p.evaluate((x) => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = x; }, s); await p.waitForTimeout(350); };
    const nextBtn = () => p.evaluate(() => { const b = document.getElementById('lpNextEnd7616'); return b ? { exists: true, disabled: b.disabled, text: b.textContent.trim() } : { exists: false }; });

    // Premise: the button is there and refused before both ends exist.
    const fresh = await nextBtn();
    assert.equal(fresh.exists, true, 'the Next end button is in the loop box');
    assert.equal(fresh.disabled, true, 'and it is refused until both ends are set');

    // #sc9: A at 20 s, B at 50 s, through the keys.
    await seekTo(20);
    await p.keyboard.press('a');
    await p.waitForTimeout(400);
    await seekTo(50);
    await p.keyboard.press('b');
    await p.waitForTimeout(400);
    const armed = await nextBtn();
    assert.equal(armed.disabled, false, 'with both ends set the Next end button is available');

    // #sc7616: it jumps between the two ends and pauses on each. Start between them so either end is a change.
    await seekTo(35);
    await p.evaluate(() => document.getElementById('lpVideo').play());
    await p.waitForTimeout(300);
    await p.click('#lpNextEnd7616');
    await p.waitForTimeout(700);
    const first = await t(), firstPaused = await paused();
    assert.ok(Math.abs(first - 20) < 2 || Math.abs(first - 50) < 2, 'the first press lands on an end (saw ' + first.toFixed(2) + ' s)');
    assert.equal(firstPaused, true, 'and it pauses there');
    await p.click('#lpNextEnd7616');
    await p.waitForTimeout(700);
    const second = await t(), secondPaused = await paused();
    assert.ok(Math.abs(second - 20) < 2 || Math.abs(second - 50) < 2, 'the second press lands on an end (saw ' + second.toFixed(2) + ' s)');
    assert.notEqual(Math.round(second), Math.round(first), 'and it is the other end (' + first.toFixed(2) + ' -> ' + second.toFixed(2) + ' s)');
    assert.equal(secondPaused, true, 'pausing on that one too');

    // #sc9: X clears the loop, and the button goes back to refused.
    await p.keyboard.press('x');
    await p.waitForTimeout(600);
    const cleared = await nextBtn();
    assert.equal(cleared.disabled, true, 'X clears the loop and the Next end button is refused again');
    const why = await p.evaluate(() => { const w = document.getElementById('lpJumpWhy7615'); return w ? w.textContent.trim() : ''; });
    assert.ok(/set both ends/i.test(why), 'and the box says why it is refused ("' + why + '")');

    assert.equal(errors.length, 0, 'nothing threw (saw: ' + errors.slice(0, 2).join(' | ') + ')');
    await context.close();
    console.log('PASS the loop box: Next end refused until both ends exist, A at 20 s and B at 50 s arm it, ' +
      'the button jumps ' + first.toFixed(2) + ' -> ' + second.toFixed(2) + ' s pausing on each, and X clears it back to refused with the reason shown.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
