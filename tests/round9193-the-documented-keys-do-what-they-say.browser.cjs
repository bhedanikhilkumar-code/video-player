// Run with: node tests/round9193-the-documented-keys-do-what-they-say.browser.cjs
//
// The help panel makes four promises this round drives on a real local file, in the state each one names:
//   #sc26  Home / End: jump to the start, or a second before the end
//   #sc54  Page Up / Page Down: back / forward 1 minute
//   #sc46  Insert with a file open: next subtitle size (Small, Medium, Large)
// and the frame editor's second redo spelling (Ctrl+Y), which round 9192 left unmeasured.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const fx = require('./vp-fixtures.cjs');
const PORT = 8536;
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
const SRT = '1\n00:00:01,000 --> 00:00:04,000\nfirst line\n\n2\n00:00:06,000 --> 00:00:09,000\nsecond line\n';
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
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    // 150 s, so a one-minute jump is visible in both directions and End is well away from 0.
    await p.setInputFiles('#lpFile', fx.clip('keys-150s.mp4', 150));
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 120; }, null, { timeout: 30000 });

    const t = () => p.evaluate(() => document.getElementById('lpVideo').currentTime);
    const seekTo = async (s) => { await p.evaluate((x) => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = x; }, s); await p.waitForTimeout(350); };
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); });

    // #sc26 - Home to the start, End to a second before the end.
    await seekTo(40);
    await p.keyboard.press('Home');
    await p.waitForTimeout(500);
    const home = await t();
    assert.ok(home < 1, 'Home jumps to the start (saw ' + home.toFixed(2) + ' s)');
    await p.keyboard.press('End');
    await p.waitForTimeout(600);
    const end = await t(), dur = await p.evaluate(() => document.getElementById('lpVideo').duration);
    assert.ok(end > dur - 2.5 && end <= dur, 'End jumps to a second before the end (saw ' + end.toFixed(2) + ' of ' + dur.toFixed(2) + ' s)');

    // #sc54 - Page Up and Page Down move a whole minute.
    await seekTo(30);
    await p.keyboard.press('PageDown');
    await p.waitForTimeout(500);
    const down = await t();
    assert.ok(Math.abs(down - 90) < 2, 'Page Down moves forward one minute (30 -> ' + down.toFixed(2) + ' s)');
    await p.keyboard.press('PageUp');
    await p.waitForTimeout(500);
    const up = await t();
    assert.ok(Math.abs(up - 30) < 2, 'Page Up moves back one minute (90 -> ' + up.toFixed(2) + ' s)');

    // #sc46 - Insert cycles the subtitle size chips, and only with a file open.
    await p.setInputFiles('#lpSubFile', { name: 'keys.srt', mimeType: 'application/x-subrip', buffer: Buffer.from(SRT) });
    await p.waitForTimeout(1200);
    const chips = () => p.evaluate(() => {
      const list = document.querySelectorAll('#lpSubSizes .chip');
      return { count: list.length, active: [...list].findIndex((c) => c.classList.contains('active')), values: [...list].map((c) => c.dataset.value || '') };
    });
    const before = await chips();
    assert.equal(before.count, 3, 'the subtitle size chips exist (Small, Medium, Large)');
    assert.ok(before.active >= 0, 'one of them is the current size');
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); });
    await p.keyboard.press('Insert');
    await p.waitForTimeout(600);
    const after = await chips();
    assert.equal(after.active, (before.active + 1) % 3, 'Insert moves to the next subtitle size (' + before.active + ' -> ' + after.active + ')');
    await p.keyboard.press('Insert');
    await p.waitForTimeout(600);
    const third = await chips();
    assert.equal(third.active, (after.active + 1) % 3, 'and again on the second press (' + after.active + ' -> ' + third.active + ')');

    // The frame editor's Ctrl+Y, the leg round 9192 left unmeasured.
    await p.evaluate(() => { const s = document.querySelector('#frameMarkup490 > summary'); if (s) s.click(); });
    await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => document.getElementById('frameMarkup490').open), true, 'the frame markup studio card is open');
    await p.click('#fmCapture490');
    await p.waitForTimeout(800);
    await p.fill('#fmText490', 'x');
    await p.click('#fmCentre490');
    await p.waitForTimeout(500);
    const read = () => p.evaluate(() => ({ undo: document.getElementById('fmUndo490').disabled, redo: document.getElementById('fmRedo492').disabled }));
    assert.equal((await read()).undo, false, 'the label placement gives the frame card something to undo');
    await p.evaluate(() => document.getElementById('fmCanvas490').focus());
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(600);
    assert.equal((await read()).redo, false, 'Ctrl+Z undoes it and leaves a redo');
    await p.keyboard.press('Control+y');
    await p.waitForTimeout(600);
    const redoY = await read();
    assert.equal(redoY.redo, true, 'Ctrl+Y redoes it in the frame editor too (redo then has nothing left)');
    assert.equal(redoY.undo, false, 'and undo is available again');

    await context.close();
    console.log('PASS the documented keys do what they say: Home ' + home.toFixed(2) + ' s, End ' + end.toFixed(2) + '/' + dur.toFixed(2) + ' s, ' +
      'Page Down 30 -> ' + down.toFixed(2) + ' s and Page Up back to ' + up.toFixed(2) + ' s, Insert walks the subtitle chips ' +
      before.active + ' -> ' + after.active + ' -> ' + third.active + ', and the frame editor redoes on Ctrl+Y.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
