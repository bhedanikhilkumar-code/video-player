// GUARD-BUDGET: 90 s - two page loads and one reload with a seeded queue, plus the 2.6 s the undo-after-reload note takes; measured 20 s on this box 2026-12-26
// Round w17: an undo that finishes after the reload says what came back and keeps the keyboard on that row.
//
// Measured today: removing a queue row says "Removed from queue" and keeps the keyboard on the next row's open control.
// The Undo the note offers finishes with a reload, and on the base that reload put the row back in silence - the stored
// sentence "Queue restored" was read and dropped, no live region carried it - and the keyboard landed on the page body,
// so the next Tab started again at the top of the page. A screen reader heard nothing at all.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const LIB = { queue: [{ id: 'aaaaaaaaaaa', title: 'First clip' }, { id: 'bbbbbbbbbbb', title: 'Second clip' }], later: [], favs: [], playlists: [], hist: [] };
(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)));
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 1000, height: 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript((lib) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-done441', '1');
      if (!sessionStorage.getItem('w17-seeded')) { localStorage.setItem('vp-library.v1', JSON.stringify(lib)); sessionStorage.setItem('w17-seeded', '1'); } }, LIB);
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    const boot = async () => { await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }); await p.waitForTimeout(900); };
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await boot();
    const rows = () => p.evaluate(() => [...document.querySelectorAll('#queueList .lib-item')].map((li) => li.dataset.vid));
    const state = () => p.evaluate(() => {
      const a = document.activeElement;
      const region = document.getElementById('vpUndoSaid13901');
      const row = a && a.closest ? a.closest('.lib-item') : null;
      return { said: region ? (region.textContent || '') : null,
        live: region ? (region.getAttribute('aria-live') || '') : '',
        activeTag: a ? a.tagName : '', activeCls: a ? String(a.className || '') : '',
        activeLabel: a && a.getAttribute ? (a.getAttribute('aria-label') || '') : '',
        activeRow: row ? (row.dataset.vid || '') : '',
        activeText: a ? String(a.textContent || '').trim().slice(0, 30) : '',
        rows: [...document.querySelectorAll('#queueList .lib-item')].map((li) => li.dataset.vid) };
    });
    const before = await rows();
    assert.deepEqual(before, ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'the seeded queue did not paint two rows: ' + JSON.stringify(before));

    // 1. remove the first row, then take the Undo the note offers
    await p.locator('#queueList .lib-item[data-vid="aaaaaaaaaaa"] .lib-act').focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(800);
    const afterRemove = await rows();
    // the note that survives a reload takes the line about 2.6 s after the page reads its store; its Undo is the one
    // that reloads, and that is the press this guard measures
    await p.waitForFunction(() => {
      const b = document.querySelector('#vpToast .vp-undo');
      return !!(b && /Still undoable after the reload/.test(b.getAttribute('aria-label') || ''));
    }, null, { timeout: 15000 });
    const undo = await p.$('#vpToast .vp-undo');
    assert.ok(undo, 'the removal offered no Undo chip to press');
    const undoLabel = await undo.getAttribute('aria-label');
    await undo.focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(1200);
    await boot();
    await p.waitForTimeout(2600);

    // 2. the row is back, the page said so, and the keyboard is on that row
    const after = await state();
    console.log('rows before: ' + JSON.stringify(before));
    console.log('rows after the removal: ' + JSON.stringify(afterRemove));
    console.log('undo chip: ' + JSON.stringify(undoLabel));
    console.log('after the undo: ' + JSON.stringify(after));
    assert.deepEqual(after.rows, ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'the undo did not put the removed row back: ' + JSON.stringify(after.rows));
    assert.equal(after.live, 'polite', 'no polite live region carries the restore sentence (region ' + JSON.stringify(after.said) + ')');
    assert.ok(/Queue restored/.test(after.said || ''), 'the restore was not said: the live region reads ' + JSON.stringify(after.said));
    assert.equal(after.activeRow, 'aaaaaaaaaaa', 'the keyboard is not on the row that came back (row ' + JSON.stringify(after.activeRow) + ')');
    assert.ok(/lib-open/.test(after.activeCls), 'the keyboard landed on ' + JSON.stringify(after.activeCls) + ' instead of the row\'s open control');
    assert.ok(!/Remove/.test(after.activeLabel), 'the keyboard landed on a destructive chip: ' + JSON.stringify(after.activeLabel));

    // 3. a plain reload says nothing - the sentence is not invented on every boot
    await p.reload({ waitUntil: 'domcontentloaded' });
    await boot();
    await p.waitForTimeout(2600);
    const quiet = await state();
    console.log('after a plain reload: ' + JSON.stringify(quiet));
    assert.ok(!quiet.said, 'a plain reload announced something: ' + JSON.stringify(quiet.said));
    console.log('PASS the undo after the reload says what came back and keeps the keyboard on that row');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.message || e); process.exit(1); });
