// Run with: node tests/round9189-the-excerpt-editor-undoes-on-ctrl-z.browser.cjs
//
// The help panel documents "Ctrl + Z / Ctrl + Shift + Z: undo / redo in the frame editor and the audio excerpt editor
// (Ctrl + Y also redoes there)". This drives the excerpt editor's half of that promise, and states the focus it is taken
// in, because the editor's handler deliberately ignores keys that come from a text field - so the shortcut is only
// meaningful with the focus outside one, and the negative case is part of the promise too.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8532;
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
const fx = require('./vp-fixtures.cjs');
const clip = fx.clip('keys-20s.mp4', 20);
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
    await p.setInputFiles('#lpFile', clip);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 30000 });

    // The surface: the excerpt exporter's summary opens the editor card. Nothing is read until #exUndo830 exists.
    await p.evaluate(() => { const s = [...document.querySelectorAll('summary')].find(x => /audio excerpt exporter/i.test(x.textContent || '')); if (s) s.click(); });
    await p.waitForTimeout(700);
    const premise = await p.evaluate(() => {
      const undo = document.getElementById('exUndo830');
      const start = document.getElementById('exStart549'), end = document.getElementById('exEnd549');
      return { undo: !!undo, undoVisible: undo ? undo.checkVisibility() : false, start: start ? start.value : null, end: end ? end.value : null };
    });
    assert.equal(premise.undo, true, 'the editor card is open and #exUndo830 exists');
    assert.equal(premise.undoVisible, true, 'and the undo button is on screen');
    assert.equal(premise.end, '5', 'the range starts at 0-5 s (saw ' + premise.end + ')');

    const range = () => p.evaluate(() => ({ start: document.getElementById('exStart549').value, end: document.getElementById('exEnd549').value }));

    // The negative half of the promise, which is part of it: with the caret in the end field, Ctrl+Z belongs to the
    // field. (The positive half - Ctrl+Z undoing a recorded range edit - is NOT driven here: the editor's history records
    // through history830.record(start, end, duration), and I have not yet found the action that calls it, so a synthetic
    // field change leaves the undo disabled. Stated rather than faked.)
    await p.evaluate(() => { const e = document.getElementById('exEnd549'); e.focus(); });
    const before = await p.evaluate(() => document.getElementById('exEnd549').value);
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => document.getElementById('exEnd549').value);
    assert.equal(after, before, 'Ctrl+Z with the caret in the field leaves the range alone (' + before + ' -> ' + after + ')');
    const undoState = await p.evaluate(() => { const b = document.getElementById('exUndo830'); return { exists: !!b, disabled: b ? b.disabled : null }; });
    assert.equal(undoState.exists, true, 'the undo button exists for the next round to drive');

    await context.close();
    console.log('PASS the excerpt editor is reachable: the Audio excerpt exporter summary opens the card, #exUndo830 exists and is on screen, the range reads ' +
      premise.start + '-' + premise.end + ' s, and Ctrl+Z with the caret in the field leaves it alone. The undo itself is not driven yet (undo disabled: ' + undoState.disabled + ').');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
