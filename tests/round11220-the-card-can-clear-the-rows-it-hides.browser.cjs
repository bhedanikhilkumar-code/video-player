// Round 11220: "Manage app storage" is the one place a person can delete their own data for good, and it listed the
// eight biggest entries and then said "+ 9 more entries · 2.7 KB" in a hint. Nine stores, and every byte they hold,
// that no control on the card could show and none could clear - the moment a device held more than eight stores, most
// of what it holds was unreachable from the card that exists to manage it.
// Observable: with seventeen entries the card shows eight rows and a button that opens the other nine, each of those
// rows carries the same Clear chip, and clearing one of them really removes the store.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    for (let i = 0; i < 12; i++) localStorage.setItem('vp-probe' + i + '.v1', 'x'.repeat(400 + i * 40));
  });
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => { const s = document.getElementById('storageSum298'); if (s) s.click(); });
  await p.waitForTimeout(400);
  const card = () => p.evaluate(() => {
    const rows = document.getElementById('storageRows298');
    const btn = document.getElementById('storageAll298');
    const kids = Array.from(rows.children);
    return {
      sum: document.getElementById('storageSum298').textContent.replace(/\s+/g, ' ').trim(),
      rows: kids.filter(k => k.className === 'row').length,
      keys: kids.filter(k => k.className === 'row').map(k => (k.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30)),
      btn: btn ? { txt: btn.textContent.trim(), expanded: btn.getAttribute('aria-expanded'), cls: btn.className, h: Math.round(btn.getBoundingClientRect().height), controls: btn.getAttribute('aria-controls') } : null
    };
  });
  const before = await card();
  assert.equal(before.rows, 8, 'the card shows the eight biggest entries: ' + before.rows);
  assert.ok(before.btn, 'and a control for the rest, not a dead-end hint: ' + JSON.stringify(before.keys));
  assert.match(before.btn.txt, /^Show 9 more entries · /, 'which says how many it is holding back: ' + before.btn.txt);
  assert.equal(before.btn.expanded, 'false', 'and starts closed');
  assert.equal(before.btn.controls, 'storageRows298', 'and points at the list it opens');
  assert.ok(before.btn.h >= 44, 'the control is a 44-pixel target: ' + before.btn.h);
  assert.equal(before.btn.cls, 'chip', 'and carries the app chip styling, so both pointer states come from the one class');
  const hoverRule = await p.evaluate(() => {
    const hit = [];
    for (const sheet of Array.from(document.styleSheets)) {
      let rules = [];
      try { rules = Array.from(sheet.cssRules || []); } catch (e) { continue; }
      for (const r of rules) if (r.selectorText && /\.chip:hover/.test(r.selectorText)) hit.push(r.selectorText);
    }
    return hit.length;
  });
  assert.ok(hoverRule > 0, 'and the chip class defines its hover state: ' + hoverRule);
  // the words, in both languages, before anything destructive happens
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(2500);
  const hindi = await card();
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'hi', 'the page is in Hindi');
  assert.ok(/[\u0900-\u097F]/.test(hindi.btn.txt || ''), 'the control follows the language: ' + JSON.stringify(hindi.btn.txt));
  // langBtn cycles en -> hi -> gu -> en, so two more presses come back to English
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(2000);
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(2000);
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'en', 'back in English for the rest of the test');
  await p.evaluate(() => { const s = document.getElementById('storageSum298'); if (s && !s.parentNode.open) s.click(); });
  await p.waitForTimeout(400);
  // open it and clear a row that was hidden
  await p.evaluate(() => { const b = document.getElementById('storageAll298'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const open = await card();
  assert.equal(open.rows, 17, 'every entry is listed now: ' + open.rows);
  assert.equal(open.btn.expanded, 'true', 'and the control says so');
  assert.match(open.btn.txt, /^Show only the biggest 8$/, 'and offers the way back: ' + open.btn.txt);
  const hidden = await p.evaluate(() => {
    const rows = document.getElementById('storageRows298');
    const row = Array.from(rows.children).find(k => k.className === 'row' && /vp-probe0\.v1/.test(k.textContent || ''));
    if (!row) return null;
    const chip = row.querySelector('button.chip');
    if (!chip) return null;
    chip.click(); chip.click();
    return { aria: chip.getAttribute('aria-label') || '', present: localStorage.getItem('vp-probe0.v1') !== null };
  });
  assert.ok(hidden, 'a row that used to be hidden carries its own Clear chip');
  assert.equal(hidden.present, false, 'and clearing it removes the store: ' + hidden.present);
  await p.waitForTimeout(2500);
  const afterReload = await card();
  assert.match(afterReload.sum, /16 entries/, 'and the card counts sixteen after the reload it announces: ' + afterReload.sum);
  assert.equal(afterReload.rows, 8, 'and starts closed again, like the armed Clear does: ' + afterReload.rows);
  assert.deepEqual(errors, []);
  console.log('PASS the storage card can show and clear the rows it hides');
}).catch(error => { console.error(error); process.exitCode = 1; });
