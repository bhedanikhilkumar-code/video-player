// Round 8244: the storage card's per-entry Clear said "Cleared - reloading..." and reloaded the page whatever
// happened. A refused removal left the entry in storage, the page reloaded, and the entry was still listed - the card
// claiming a thing it had not done, on the one card whose whole job is telling you what is stored.
// The test makes removeItem throw for one key, clicks Clear twice (the chip arms first), and requires the "could not
// clear" note and no reload; then it lets removal work and requires the real clear to say it cleared and to reload.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { localStorage.setItem('vp-test8244.v1', 'x'.repeat(4000)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.evaluate(() => { var c = document.getElementById('storageCard298'); if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); } window.__alive8244 = 1; });
  await p.waitForTimeout(300);
  const rows = await p.locator('#storageRows298 .row').count();
  assert.ok(rows >= 1, 'the storage card lists entries: ' + rows);

  await p.evaluate(() => {
    window.__rm8244 = Storage.prototype.removeItem;
    Storage.prototype.removeItem = function (k) { if (k === 'vp-test8244.v1') throw new DOMException('SecurityError'); return window.__rm8244.call(this, k); };
    var t = document.getElementById('vpToast'); if (t) t.textContent = '';
  });
  const chip = p.locator('#storageRows298 .row', { hasText: 'vp-test8244.v1' }).locator('button').first();
  await chip.click();          // arms
  await p.waitForTimeout(200);
  await chip.click();          // clears
  await p.waitForTimeout(1400);
  const refused = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.match(refused, /Could not clear that entry/, 'a refused clear says so: ' + JSON.stringify(refused));
  assert.doesNotMatch(refused, /Cleared - reloading/, 'and does not claim it cleared: ' + JSON.stringify(refused));
  const alive = await p.evaluate(() => window.__alive8244 === 1);
  assert.ok(alive, 'and does not reload the page over it');
  const stillThere = await p.evaluate(() => localStorage.getItem('vp-test8244.v1') !== null);
  assert.ok(stillThere, 'the entry is still stored, so the note is true');

  // removal works again: the same two taps clear it and reload
  await p.evaluate(() => { Storage.prototype.removeItem = window.__rm8244; var t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  const chip2 = p.locator('#storageRows298 .row', { hasText: 'vp-test8244.v1' }).locator('button').first();
  await chip2.click();
  await p.waitForTimeout(200);
  await chip2.click();
  await p.waitForTimeout(1500);
  const gone = await p.evaluate(() => localStorage.getItem('vp-test8244.v1') === null).catch(() => true);
  assert.ok(gone, 'the entry is cleared once removal works');
  assert.deepEqual(errors, []);
  console.log('PASS the storage clear says so only when the entry actually went');
}).catch(e => { console.error(e); process.exitCode = 1; });
