// Round 9900 (w18): the Manage app storage card says "Clearing is permanent - export a backup first", and it is not
// while the app is open in another tab. Clearing the library entry there deletes vp-library.v1, but the library's
// storage listener returned on a removal (it only adopted a copy with a value), so the other tab kept the lists it had
// read at load and wrote them back on its next save. Measured: tab A clears the library from the card, the store goes,
// then tab B clears its own queue and the store comes back holding the favourite that had just been cleared.
//
// The guard drives the card's own two-tap Clear and a person's own action in the second tab, and asks the one question
// the card's sentence promises: the rows cleared in one tab are still gone after the other tab saves.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaaaaaaaaaa', title: 'Q1' }], favs: [{ id: 'bbbbbbbbbbb', title: 'F1' }], later: [], hist: [], qcur: null
    }));
  });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700);
  // tab B is opened before the clear, so it holds the lists in memory
  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9900B', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(700);
  const store = (pg) => pg.evaluate(() => { try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); return l ? { q: (l.queue || []).length, f: (l.favs || []).length } : null; } catch (e) { return 'ERR'; } });
  const before = await store(B);
  assert.deepEqual(before, { q: 1, f: 1 }, 'the device holds one queue row and one favourite: ' + JSON.stringify(before));
  // tab A: the storage card's own Clear, the two taps it asks for
  await p.evaluate(() => { const d = document.getElementById('storageCard298'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
  await p.waitForTimeout(400);
  const chip = p.locator('#storageRows298 .row', { hasText: 'vp-library.v1' }).locator('button').first();
  await chip.click(); await p.waitForTimeout(200); await chip.click();
  await p.waitForTimeout(1800);
  assert.equal(await store(p), null, 'the card cleared the library store');
  // tab B: a person's own action in that tab, which saves the library it still holds
  const clicked = await B.evaluate(() => { const b = document.getElementById('clearQueueBtn'); if (!b) return false; b.click(); return true; });
  assert.ok(clicked, 'tab B has the Clear queue chip to press');
  await B.waitForTimeout(1500);
  const after = await store(B);
  assert.ok(after === null || after.f === 0, 'the favourite cleared in tab A is still gone after tab B saves (store ' + JSON.stringify(after) + ')');
  assert.ok(after === null || after.q === 0, 'and the queue tab B cleared stays cleared (store ' + JSON.stringify(after) + ')');
  const shown = await B.evaluate(() => { const l = document.getElementById('favList'); return l ? l.textContent : ''; });
  assert.equal(/F1|bbbbbbbbbbb/.test(shown), false, 'and tab B no longer shows the favourite it does not hold: ' + JSON.stringify(shown.slice(0, 200)));
  console.log('PASS a clear in one tab stays cleared (' + JSON.stringify(before) + ' -> ' + JSON.stringify(after) + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
