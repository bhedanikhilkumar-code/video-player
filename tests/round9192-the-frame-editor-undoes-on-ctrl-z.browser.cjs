// Run with: node tests/round9192-the-frame-editor-undoes-on-ctrl-z.browser.cjs
//
// The help panel promises the same pair in the frame editor: "Ctrl + Z / Ctrl + Shift + Z: undo / redo in the frame
// editor and the audio excerpt editor (Ctrl + Y also redoes there)". The frame editor is its own <details id="frameMarkup490">
// ("Frame markup studio") with its own keydown handler, guarded by hasFrame rather than by open, and its own undo/redo
// buttons. This drives it: capture a frame, put one label on it (which is what records history), then run the keys from
// inside the card and read the history back through the buttons' own enabled state.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const fx = require('./vp-fixtures.cjs');
const PORT = 8535;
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
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.setInputFiles('#lpFile', fx.clip('frame-20s.mp4', 20));
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 30000 });

    // The surface, named: the "Frame markup studio" card, not "Save this frame" (#lpShotBtn), which is a different thing.
    await p.evaluate(() => { const s = [...document.querySelectorAll('#frameMarkup490 > summary')][0]; if (s) s.click(); });
    await p.waitForTimeout(600);
    const premise = await p.evaluate(() => {
      const card = document.getElementById('frameMarkup490'), cap = document.getElementById('fmCapture490');
      return { cardOpen: !!(card && card.open), capture: !!(cap && cap.checkVisibility()) };
    });
    assert.equal(premise.cardOpen, true, 'the frame markup studio card is open');
    assert.equal(premise.capture, true, 'and its capture button is on screen');

    await p.click('#fmCapture490');
    await p.waitForTimeout(900);

    // One label, placed by the card's own centre button, is what records a history step.
    const read = () => p.evaluate(() => ({
      undoDisabled: document.getElementById('fmUndo490').disabled,
      redoDisabled: document.getElementById('fmRedo492').disabled,
      focus: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : 'none'
    }));
    const before = await read();
    assert.equal(before.undoDisabled, true, 'a fresh capture has nothing to undo');

    await p.fill('#fmText490', 'x');
    await p.click('#fmCentre490');
    await p.waitForTimeout(500);
    const placed = await read();
    assert.equal(placed.undoDisabled, false, 'placing a label records a history step');

    // The negative case first: with the caret in a field the key belongs to the field, so nothing is undone.
    await p.evaluate(() => document.getElementById('fmText490').focus());
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(500);
    assert.equal((await read()).undoDisabled, false, 'Ctrl+Z with the caret in the label field leaves the history alone');

    // The key, from inside the card and away from the fields - the state the help panel describes.
    await p.evaluate(() => document.getElementById('fmCanvas490').focus());
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(700);
    const undone = await read();
    assert.equal(undone.undoDisabled, true, 'Ctrl+Z inside the card undoes the label placement');
    assert.equal(undone.redoDisabled, false, 'and redo becomes available');
    await p.keyboard.press('Control+Shift+z');
    await p.waitForTimeout(700);
    const redone = await read();
    assert.equal(redone.redoDisabled, true, 'Ctrl+Shift+Z redoes it (redo then has nothing left)');
    assert.equal(redone.undoDisabled, false, 'and undo is available again');

    await context.close();
    console.log('PASS the frame editor undoes on Ctrl+Z and redoes on Ctrl+Shift+Z: fresh capture nothing to undo, ' +
      'a placed label gives undo, the key takes it back (focus went to ' + undone.focus + ') and the redo follows.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
