// Run with: node tests/round9190-the-excerpt-editor-undoes-on-ctrl-z.browser.cjs
//
// The help panel documents "Ctrl + Z / Ctrl + Shift + Z: undo / redo in the frame editor and the audio excerpt editor
// (Ctrl + Y also redoes there)", and the excerpt card's own hint says "In this card use Ctrl/Cmd+Z to undo, Ctrl+Shift+Z
// or Ctrl+Y to redo". The card's handler was bound to the card, which is right - the keys are scoped to the card - but
// its guard also tested `!box.open`, and `box` is not a <details>, so `box.open` is undefined and the guard returned on
// every press: the undo button worked, the documented key never did.
//
// So this test drives the key with the focus INSIDE the card (the state the shortcut is documented for), and the
// negative case beside it: with the caret in a text field the key belongs to the field.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const fx = require('./vp-fixtures.cjs');
const PORT = 8534;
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
    await p.setInputFiles('#lpFile', fx.clip('keys-20s.mp4', 20));
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 30000 });

    // The surface: the exporter's summary opens the card, and nothing is read until the undo button is there.
    await p.evaluate(() => { const s = [...document.querySelectorAll('summary')].find((x) => /audio excerpt exporter/i.test(x.textContent || '')); if (s) s.click(); });
    await p.waitForTimeout(700);
    const premise = await p.evaluate(() => {
      const u = document.getElementById('exUndo830'), e = document.getElementById('exEnd549');
      return { exists: !!u, visible: u ? u.checkVisibility() : false, end: e ? e.value : null };
    });
    assert.equal(premise.exists, true, 'the card is open and #exUndo830 exists');
    assert.equal(premise.visible, true, 'and it is on screen');
    assert.equal(premise.end, '5', 'the range starts at 0-5 s');

    const read = () => p.evaluate(() => ({
      end: document.getElementById('exEnd549').value,
      undoDisabled: document.getElementById('exUndo830').disabled,
      redoDisabled: document.getElementById('exRedo831').disabled
    }));

    // A range edit, the way the card records one: an input event on the field.
    await p.evaluate(() => { const e = document.getElementById('exEnd549'); e.focus(); e.value = '8'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(500);
    const edited = await read();
    assert.equal(edited.end, '8', 'the range moved to 0-8 s');
    assert.equal(edited.undoDisabled, false, 'and the undo button became available');

    // The negative case: with the caret in the field the key belongs to the field.
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(400);
    assert.equal((await read()).end, '8', 'Ctrl+Z with the caret in a text field leaves the range alone');

    // The documented case: focus inside the card, but not in a field.
    await p.evaluate(() => document.getElementById('exUndo830').focus());
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(600);
    const undone = await read();
    assert.equal(undone.end, '5', 'Ctrl+Z inside the card undoes the range edit (saw ' + undone.end + ')');
    assert.equal(undone.redoDisabled, false, 'and redo becomes available');
    await p.keyboard.press('Control+Shift+z');
    await p.waitForTimeout(600);
    const redone = await read();
    assert.equal(redone.end, '8', 'Ctrl+Shift+Z redoes it (saw ' + redone.end + ')');

    // The hint offers two spellings of redo, so both are driven: after the redo the focus is on #exUndo830, which is
    // enabled, so the chain keeps going without a click.
    await p.keyboard.press('Control+z');
    await p.waitForTimeout(600);
    assert.equal((await read()).end, '5', 'a second Ctrl+Z undoes again');
    await p.keyboard.press('Control+y');
    await p.waitForTimeout(600);
    assert.equal((await read()).end, '8', 'Ctrl+Y redoes it as well (saw ' + (await read()).end + ')');

    await context.close();
    console.log('PASS the excerpt editor undoes on Ctrl+Z: 0-5 -> 0-8 s, the key does nothing with the caret in the field, ' +
      'and inside the card it undoes to ' + undone.end + ' and redoes to ' + redone.end + ', by Ctrl+Shift+Z and by Ctrl+Y.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
