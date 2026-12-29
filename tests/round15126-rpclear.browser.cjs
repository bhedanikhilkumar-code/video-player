/* Round 15126 (w3-storage): clearing Restore points sticks - the app does not put an automatic point back at boot. */
require('./round538-harness.cjs')(async ({ p }) => {
  const assert = require('node:assert/strict');
  const store = async () => p.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-restorepoints.v1') || 'null'); } catch (e) { return 'unreadable'; }
  });
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear(); sessionStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'A video' }], favs: [], later: [], hist: [] }));
    });
    await p.reload({ waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  };
  const boot = async () => {
    await p.reload({ waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
  };

  await seed();
  await p.waitForTimeout(1200);
  const held = await store();
  assert.ok(Array.isArray(held) && held.length === 1, 'the app keeps one automatic restore point to begin with: ' + JSON.stringify(held));
  assert.equal(held[0].kind, 'auto', 'and it is the automatic one: ' + JSON.stringify(held[0]));

  // clear it through the storage card's own chip, which reloads the page itself
  const chip = await p.evaluate(() => {
    const c = document.getElementById('storageCard298'); if (c) { c.open = true; c.scrollIntoView(); }
    const row = [...((document.getElementById('storageRows298') || {}).children || [])].find((li) => /Restore points/.test(li.textContent));
    if (!row) return 'no row';
    const b = row.querySelector('button'); if (!b) return 'no chip';
    b.click(); b.click(); return b.textContent.trim();
  });
  assert.equal(chip, 'Clear', 'the card offered its Clear chip on the Restore points row (' + chip + ')');
  await p.waitForTimeout(2600);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(1200);

  const after = await store();
  assert.ok(after === null || (Array.isArray(after) && after.length === 0),
    'the clear survives the reload the card itself does - no automatic point comes back: ' + JSON.stringify(after));

  const card = await p.evaluate(() => ({
    row: [...((document.getElementById('storageRows298') || {}).children || [])].map((li) => li.textContent.replace(/\s+/g, ' ').trim()).filter((x) => /Restore points/.test(x)),
    rp: (document.getElementById('rpRows') || {}).textContent.replace(/\s+/g, ' ').trim(),
  }));
  assert.deepEqual(card.row, [], 'and the card does not grow the Restore points row back: ' + JSON.stringify(card.row));
  assert.match(card.rp, /No restore points yet/, 'and the restore-point card says there are none: ' + card.rp);

  // a second, manual reload: the clear holds there too, not only on the card's own reload
  await boot();
  const second = await store();
  assert.ok(second === null || (Array.isArray(second) && second.length === 0),
    'a manual reload after that leaves it empty as well: ' + JSON.stringify(second));

  // and a fresh session - the marker is not in the page's session, so a new tab reads it too
  await p.evaluate(() => { try { sessionStorage.clear(); } catch (e) {} });
  await boot();
  const fresh = await store();
  assert.ok(fresh === null || (Array.isArray(fresh) && fresh.length === 0),
    'a fresh session does not bring an automatic point back either: ' + JSON.stringify(fresh));

  // saving one by hand still works, and it is the only one
  const saved = await p.evaluate(() => { const b = document.getElementById('rpSave'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
  await p.waitForTimeout(900);
  const manual = await store();
  assert.equal(saved, 'clicked', 'the Save a restore point chip is there (' + saved + ')');
  assert.ok(Array.isArray(manual) && manual.length === 1, 'a point saved by hand is kept: ' + JSON.stringify(manual));
  assert.equal(manual[0].kind, 'manual', 'and it is the manual one: ' + JSON.stringify(manual[0]));

  // a later boot does not add an automatic one on top of it
  await boot();
  const later = await store();
  assert.ok(Array.isArray(later) && later.length === 1, 'a boot after a hand-saved point adds nothing: ' + JSON.stringify(later));

  // and automatic points are switched back on by that save, not left off: a change to the lists gets one
  await p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    l.favs = [{ id: 'dQw4w9WgXcQ', title: 'A video' }];
    localStorage.setItem('vp-library.v1', JSON.stringify(l));
  });
  await boot();
  const resumed = await store();
  assert.ok(Array.isArray(resumed) && resumed.length === 2, 'saving a point by hand turns automatic points back on: ' + JSON.stringify(resumed));
  assert.equal(resumed[0].kind, 'auto', 'and the new one is automatic: ' + JSON.stringify(resumed[0]));
  console.log('PASS clearing Restore points is permanent: the card\'s reload does not put an automatic point back, and saving one by hand still works');
});
