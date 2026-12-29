// Round 9903 (w18): the playlists store has the shape round 9900 fixed for the library. Its cross-tab listener returns
// on a removal (it only adopts a copy with a value), so a tab that read the playlists at load keeps them, and its next
// save writes them back over a clear. Measured on the tip: tab A clears the vp-playlists.v1 entry from the Manage app
// storage card, the store goes, tab B then saves its queue as a playlist, and the store comes back ["FromA","FromB"] -
// the playlist that had just been cleared, back beside the new one.
//
// The guard drives the card's own two-tap Clear and a person's own action in the second tab, and asks the one question
// the card's sentence promises: what was cleared in one tab stays cleared.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Q1' }], favs: [], later: [], hist: [], qcur: null }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'FromA', items: [{ id: 'aaaaaaaaaaa', title: 'A' }] }]));
  });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700);
  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9903B', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(800);
  const names = (pg) => pg.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || 'null'); return a === null ? null : a.map((x) => x.name); } catch (e) { return 'ERR'; } });
  assert.deepEqual(await names(B), ['FromA'], 'the device holds one playlist before the clear');
  // tab A: the storage card's own Clear on the playlists entry, two taps
  await p.evaluate(() => { const d = document.getElementById('storageCard298'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
  await p.waitForTimeout(400);
  const chip = p.locator('#storageRows298 .row', { hasText: 'vp-playlists.v1' }).locator('button').first();
  await chip.click(); await p.waitForTimeout(200); await chip.click();
  await p.waitForTimeout(1800);
  assert.equal(await names(p), null, 'the card cleared the playlists store');
  // tab B: a person saves their queue as a playlist, a save of its own
  await B.fill('#plName', 'FromB');
  await B.evaluate(() => { const b = document.getElementById('plSaveBtn'); if (b) b.click(); });
  await B.waitForTimeout(1500);
  const after = await names(B);
  assert.ok(Array.isArray(after) && after.indexOf('FromB') >= 0, 'the playlist tab B made is stored: ' + JSON.stringify(after));
  assert.equal(after.indexOf('FromA'), -1, 'and the playlist cleared in tab A did not come back: ' + JSON.stringify(after));
  console.log('PASS a playlist clear in one tab stays cleared (' + JSON.stringify(after) + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
