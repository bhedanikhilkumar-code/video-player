// Round 10173: the storage card can empty any store, the archive's included. The shelf keeps its rows in memory
// (archData388), so a Clear that emptied vp-archive388.v1 behind it would leave the shelf listing rows that no longer
// exist - and the next archive action would write them straight back, which is cleared data coming back to life.
// Measured on the tip: Clear on the archive row (then its "Tap again to clear" confirmation) removes the store, reloads
// the page, and the shelf comes back empty with the chip reading "📥 Archived" and no rows.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const parked = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: pre + String(i).padStart(4, '0'), title: pre + ' ' + i, archTs: 1700000000000 + i }));
  await p.evaluate((rows) => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify(rows));
  }, parked(200, 'devpark'));
  await boot();
  await p.waitForTimeout(900);
  const open = await p.evaluate(() => {
    const c = document.getElementById('storageCard298');
    if (c && c.tagName === 'DETAILS' && !c.open) { c.open = true; c.dispatchEvent(new Event('toggle')); }
    const rows = document.getElementById('storageRows298');
    const row = rows && Array.from(rows.children).find(r => /vp-archive388/.test(r.textContent || ''));
    return row ? (row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) : null;
  });
  assert.ok(open, 'the storage card lists the archive store: ' + String(open));
  const beforeChip = await p.evaluate(() => document.getElementById('laterArchBtn388').textContent.trim());
  /* Round 16898 (lane w17): on boot the chip's icon is an inline SVG, so its textContent is " Archived (200)" with no
     emoji - the count at the end is what holds whether or not the app has written the emoji. */
  assert.match(beforeChip, /Archived \(200\)$/, 'the shelf starts with 200 parked rows: ' + beforeChip);
  await p.evaluate(() => { window.__markClear10173 = 1; });
  const armed = await p.evaluate(() => {
    const rows = document.getElementById('storageRows298');
    const row = Array.from(rows.children).find(r => /vp-archive388/.test(r.textContent || ''));
    const b = row && row.querySelector('button');
    if (!b) return null;
    b.click();
    return (b.textContent || '').trim();
  });
  assert.equal(armed, 'Clear', 'the archive row offers Clear: ' + String(armed));
  await p.waitForTimeout(500);
  const confirmed = await p.evaluate(() => {
    const rows = document.getElementById('storageRows298');
    const row = Array.from(rows.children).find(r => /vp-archive388/.test(r.textContent || ''));
    const b = row && Array.from(row.querySelectorAll('button')).find(x => /Tap again to clear/.test((x.textContent || '') + (x.getAttribute('aria-label') || '')));
    if (!b) return null;
    b.click();
    return (b.getAttribute('aria-label') || b.textContent || '').trim();
  });
  assert.ok(confirmed, 'and asks for the second tap: ' + String(confirmed));
  await p.waitForTimeout(1500);
  /* Round 16940 (w3): the reload the Clear causes paints the shelf chip a moment after the document is back, and this guard
     read it too early - it failed with "Cannot read properties of null" instead of measuring the shelf. Wait for the
     chip itself, so the line measures the app and not the box. */
  await p.waitForFunction(() => !!document.getElementById('laterArchBtn388'), null, { timeout: 15000 });
  const cleared = await p.evaluate(() => ({
    samePage: window.__markClear10173 === 1,
    store: localStorage.getItem('vp-archive388.v1'),
    chip: document.getElementById('laterArchBtn388').textContent.trim()
  }));
  assert.equal(cleared.store, null, 'the store is gone: ' + String(cleared.store));
  assert.equal(cleared.samePage, false, 'and the page reloads, which is what refreshes the shelf’s own copy');
  assert.match(String(cleared.chip).trim(), /* iconPassW3 */ /Archived$/, 'so the shelf does not come back holding cleared rows: ' + cleared.chip);
  /* Round 16940 (w3): the chip is still moving as the shelf opens, so a driver click waits for it to be stable and times out
     on a loaded box. Press it in the page and wait for the shelf itself. */
  await p.evaluate(() => { const b = document.getElementById('laterArchBtn388'); if (b) b.click(); });
  await p.waitForFunction(() => !!document.querySelector('#archList388'), null, { timeout: 15000 });
  await p.waitForTimeout(700);
  const shelf = await p.evaluate(() => ({
    head: document.getElementById('lhArch388').textContent.trim(),
    count: document.querySelectorAll('#archList388 .lib-item').length
  }));
  assert.equal(shelf.count, 0, 'the shelf lists nothing: ' + shelf.count);
  assert.equal(shelf.head, 'Archived', 'and its heading carries no count: ' + shelf.head);
  assert.deepEqual(errors, []);
  console.log('PASS clearing the archive store empties the shelf');
}).catch(error => { console.error(error); process.exitCode = 1; });
