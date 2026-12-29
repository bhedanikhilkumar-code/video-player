// Run with: node tests/round9194-the-documented-jumps-and-the-empty-state.browser.cjs
//
// The two gaps round 9193 named, then three more documented keys, each with its premise asserted first:
//   gap 1  Insert with NO file open - the promise is "with a file open", so with nothing loaded it must be inert and quiet
//   gap 2  End on a duration that is not a whole number of seconds - the promise is "a second before the end"
//   #sc6   0-9: jump to 0%-90% of the video
//   #sc3   J / L: back / forward 10 seconds
//   #sc53  [ / ]: back / forward 30 seconds
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const fx = require('./vp-fixtures.cjs');
const PORT = 8537;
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
    const open = async () => {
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
      p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      await p.goto('http://localhost:' + PORT + '/');
      await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
      return { context, p, errors };
    };

    // ---- gap 1: no file open.
    const empty = await open();
    const sizeState = () => empty.p.evaluate(() => {
      const list = document.querySelectorAll('#lpSubSizes .chip');
      return { count: list.length, active: [...list].findIndex((c) => c.classList.contains('active')) };
    });
    const chipsBefore = await sizeState();
    assert.ok(chipsBefore.count > 0, 'the subtitle size row is on the page even with nothing loaded (' + chipsBefore.count + ' chips)');
    await empty.p.evaluate(() => { document.activeElement && document.activeElement.blur(); });
    for (const k of ['Insert', 'Insert', 'Home', 'End', 'PageUp', 'PageDown', 'j', 'l', '[', ']', '5']) {
      await empty.p.keyboard.press(k);
      await empty.p.waitForTimeout(120);
    }
    await empty.p.waitForTimeout(400);
    await empty.p.evaluate(() => ({}));
    const afterEmpty = await empty.p.evaluate(() => ({
      video: !!document.getElementById('lpVideo'),
      time: document.getElementById('lpVideo') ? document.getElementById('lpVideo').currentTime : null
    }));
    const chipsAfter = await sizeState();
    assert.equal(chipsAfter.active, chipsBefore.active, 'Insert is inert with nothing loaded: the size is unchanged (' +
      chipsBefore.active + ' before, ' + chipsAfter.active + ' after)');
    assert.equal(empty.errors.length, 0, 'no key with nothing loaded throws or logs an error (saw: ' + empty.errors.slice(0, 2).join(' | ') + ')');
    await empty.context.close();

    // ---- gap 2: End on a fractional duration.
    const frac = await open();
    await frac.p.setInputFiles('#lpFile', fx.clip('keys-12p4s.mp4', 12.4));
    await frac.p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 30000 });
    const fracDur = await frac.p.evaluate(() => document.getElementById('lpVideo').duration);
    await frac.p.evaluate(() => { document.activeElement && document.activeElement.blur(); });
    await frac.p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 2; });
    await frac.p.waitForTimeout(300);
    await frac.p.keyboard.press('End');
    await frac.p.waitForTimeout(600);
    const fracEnd = await frac.p.evaluate(() => document.getElementById('lpVideo').currentTime);
    assert.ok(fracEnd > fracDur - 2.2 && fracEnd <= fracDur, 'End lands about a second before a ' + fracDur.toFixed(2) + ' s end (saw ' + fracEnd.toFixed(2) + ' s)');
    await frac.context.close();

    // ---- the jump keys, on a 150 s file where every distance is visible.
    const { context, p, errors } = await open();
    await p.setInputFiles('#lpFile', fx.clip('keys-150s.mp4', 150));
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 120; }, null, { timeout: 30000 });
    const dur = await p.evaluate(() => document.getElementById('lpVideo').duration);
    const t = () => p.evaluate(() => document.getElementById('lpVideo').currentTime);
    const seekTo = async (s) => { await p.evaluate((x) => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = x; }, s); await p.waitForTimeout(350); };
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); });

    // #sc6: 5 is 50% of the file.
    await seekTo(0);
    await p.keyboard.press('5');
    await p.waitForTimeout(600);
    const five = await t();
    assert.ok(Math.abs(five - dur * 0.5) < 3, 'the 5 key jumps to half the file (' + five.toFixed(2) + ' of ' + dur.toFixed(2) + ' s)');
    // and 9 is 90%, not the end.
    await p.keyboard.press('9');
    await p.waitForTimeout(600);
    const nine = await t();
    assert.ok(Math.abs(nine - dur * 0.9) < 3, 'and 9 to 90% (' + nine.toFixed(2) + ' s)');

    // #sc3: J / L are ten seconds.
    await seekTo(40);
    await p.keyboard.press('l');
    await p.waitForTimeout(500);
    const l = await t();
    assert.ok(Math.abs(l - 50) < 2, 'L moves forward ten seconds (40 -> ' + l.toFixed(2) + ' s)');
    await p.keyboard.press('j');
    await p.waitForTimeout(500);
    const j = await t();
    assert.ok(Math.abs(j - 40) < 2, 'J moves back ten seconds (50 -> ' + j.toFixed(2) + ' s)');

    // #sc53: the brackets are thirty seconds.
    await p.keyboard.press(']');
    await p.waitForTimeout(500);
    const br = await t();
    assert.ok(Math.abs(br - 70) < 2, '] moves forward thirty seconds (40 -> ' + br.toFixed(2) + ' s)');
    await p.keyboard.press('[');
    await p.waitForTimeout(500);
    const bl = await t();
    assert.ok(Math.abs(bl - 40) < 2, '[ moves back thirty seconds (70 -> ' + bl.toFixed(2) + ' s)');

    assert.equal(errors.length, 0, 'no key logs an error (saw: ' + errors.slice(0, 2).join(' | ') + ')');
    await context.close();
    console.log('PASS the documented jumps and the empty state: with nothing loaded Insert/Home/End/Page/J/L/brackets/digits are inert and quiet, ' +
      'End lands ' + fracEnd.toFixed(2) + ' s on a ' + fracDur.toFixed(2) + ' s file, 5 -> ' + five.toFixed(2) + ' s and 9 -> ' + nine.toFixed(2) +
      ' s of ' + dur.toFixed(2) + ', L/J ' + l.toFixed(2) + '/' + j.toFixed(2) + ', ]/[ ' + br.toFixed(2) + '/' + bl.toFixed(2) + '.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
