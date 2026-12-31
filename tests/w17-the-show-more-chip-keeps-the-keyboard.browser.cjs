// GUARD-BUDGET: 60 s - one boot and one card opened; measured 15 s on this box 2026-12-26
// Round w17: the storage card's show-more chip keeps the keyboard.
//
// Measured today on main: the Storage check card lists its five biggest stores and a chip "Show 3 more kinds of saved
// data". Pressing that chip (keyboard or click) rebuilds the whole card, so the chip that was pressed is gone and the
// keyboard fell to the page body - the next Tab started again at "Skip to the player", and the person who wanted the
// hidden rows could not press the chip again to close them without tabbing back through the page. The chip now comes
// back with its new label ("Show only the biggest 5") and takes the keyboard.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)));
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 1000, height: 1000 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-done441', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'First clip' }], later: [], favs: [], hist: [] })); });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(900);
    const chipState = () => p.evaluate(() => {
      const chip = document.getElementById('storMore7668');
      const a = document.activeElement;
      const panel = document.getElementById('storChkPanel');
      return { exists: !!chip, text: chip ? (chip.textContent || '').trim() : '',
        expanded: chip ? chip.getAttribute('aria-expanded') : null,
        focusId: a ? a.id : '', focusTag: a ? a.tagName : '', focusText: a ? (a.textContent || '').trim().slice(0, 40) : '',
        rows: panel ? panel.querySelectorAll('.bin-row').length : 0 };
    });
    // open the card
    await p.locator('#storChkBtn').focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(800);
    const opened = await chipState();
    console.log('card open: ' + JSON.stringify(opened));
    assert.ok(opened.exists, 'the storage card did not draw its show-more chip');
    assert.equal(opened.expanded, 'false', 'the chip did not start closed: ' + JSON.stringify(opened.expanded));
    const closedRows = opened.rows;

    // press it once: more rows, chip says so, keyboard stays on it
    await p.locator('#storMore7668').focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(600);
    const once = await chipState();
    console.log('after one press: ' + JSON.stringify(once));
    assert.ok(once.rows > closedRows, 'the chip did not show the rows it promised (' + closedRows + ' -> ' + once.rows + ')');
    assert.equal(once.expanded, 'true', 'the chip does not say it is open: ' + JSON.stringify(once.expanded));
    assert.ok(/Show only the biggest/.test(once.text), 'the chip still reads as the closed label: ' + JSON.stringify(once.text));
    assert.equal(once.focusId, 'storMore7668', 'the keyboard is not on the chip after it was pressed (it is on ' + JSON.stringify(once.focusTag + ' ' + once.focusId + ' ' + once.focusText) + ')');

    // press it again: back to five rows, keyboard still on it
    await p.keyboard.press('Enter');
    await p.waitForTimeout(600);
    const twice = await chipState();
    console.log('after a second press: ' + JSON.stringify(twice));
    assert.equal(twice.expanded, 'false', 'the second press did not close the list: ' + JSON.stringify(twice.expanded));
    assert.equal(twice.rows, closedRows, 'the second press did not put the five rows back (' + twice.rows + ' vs ' + closedRows + ')');
    assert.ok(/Show .* more kinds of saved data/.test(twice.text), 'the chip did not go back to its closed label: ' + JSON.stringify(twice.text));
    assert.equal(twice.focusId, 'storMore7668', 'the keyboard left the chip after the second press (it is on ' + JSON.stringify(twice.focusTag + ' ' + twice.focusId) + ')');
    console.log('PASS the storage card\'s show-more chip keeps the keyboard');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.message || e); process.exit(1); });
