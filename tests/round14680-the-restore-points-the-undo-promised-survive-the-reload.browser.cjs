// Round 14680 (w5): the app called its own restore points damage on the next load.
// Removing a favourite promises "Still undoable after the reload" and writes a restore point - an array, which is
// what the restore-points card reads with load().filter(...). Round 14609 put that store in the plain-object group,
// so the next load treated the list as damage: measured, the toast read "Could not read your saved restorepoints.
// Starting fresh. A copy was kept." while the store still held the point the undo had just promised.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const toast = () => p.evaluate(() => (document.querySelector('.vp-toast-text3391') || {}).textContent || '');
  const store = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-restorepoints.v1') || 'null'); return Array.isArray(a) ? a.length : a; } catch (e) { return 'unreadable'; } });
  await p.evaluate(() => {
    const mk = (id, title) => ({ id, title });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [mk('dQw4w9WgXcQ', 'one two three'), mk('aBcDeFgHiJk', 'a bone dry day')], later: [], hist: [], pls: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1400);
  await p.evaluate(() => { const it = Array.from(document.querySelectorAll('.lib-item')).filter((x) => x.getClientRects().length)[1]; const b = it && Array.from(it.querySelectorAll('button')).find((x) => /remove/i.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(900);
  const said = await toast();
  assert.ok(/undoable after the reload/i.test(said), 'the removal promises the undo survives the reload (' + JSON.stringify(said) + ')');
  const before = await store();
  assert.ok(typeof before === 'number' && before >= 1, 'and a restore point was kept (' + JSON.stringify(before) + ')');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1600);
  const after = await toast();
  assert.ok(!/could not read your saved restorepoints/i.test(after), 'the reload does not call the app\'s own restore points damage (' + JSON.stringify(after) + ')');
  const kept = await store();
  assert.ok(typeof kept === 'number' && kept >= 1, 'and the restore point the undo promised is still there (' + JSON.stringify(kept) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the restore points the undo promised survive the reload instead of being read as damage');
});
