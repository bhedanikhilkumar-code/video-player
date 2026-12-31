// Round 16823 (w29): the Watch later clear answers its own card before it says anything. Its Undo toast sits behind the result of saveLib(),
// so on a device that refuses the write the list is emptied in memory and the person is not told it was cleared.
// The clear asks first, in its own card (vpConfirm: .vp-ask-card, "Clear Watch later? 2 videos will be removed.",
// Cancel/Clear), so a click alone leaves the list untouched and says nothing - this guard answers the card.
// Mutation check: drop the "okLib7445_1 !== false &&" from that condition and this pin goes red.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  // The clear asks in its own card first, so answer it; the note follows the save.
  const clearLater = async () => {
    await p.locator('#laterClearBtn').click();
    const ok = p.locator('.vp-ask-card .vp-ask-row button').last();
    await ok.waitFor({ state: 'visible', timeout: 5000 });
    await ok.click();
  };
  await p.evaluate(() => { localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [{ id: 'aaaaaaaaaaa', title: 'one' }, { id: 'bbbbbbbbbbb', title: 'two' }], hist: [] })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(300);

  await p.evaluate(() => {
    window.__setWL = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new DOMException('QuotaExceededError'); return window.__setWL.call(this, k, v); };
    var t = document.getElementById('vpToast'); if (t) t.textContent = '';
    // the storage warning arrives about a second after the clear's own note, so every note is recorded, not the last
    window.__toastsWL = [];
    var grab = function () { var el = document.getElementById('vpToast'); var x = el ? el.textContent : ''; if (x && window.__toastsWL.indexOf(x) < 0) window.__toastsWL.push(x); };
    new MutationObserver(grab).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await clearLater();
  await p.waitForTimeout(1500);
  const notes = await p.evaluate(() => window.__toastsWL || []);
  assert.ok(notes.length, 'something was said: ' + JSON.stringify(notes));
  assert.ok(!notes.some(function (x) { return /Watch later list cleared/.test(x); }), 'a refused clear never claims it cleared: ' + JSON.stringify(notes));
  assert.ok(notes.some(function (x) { return /Could not save/.test(x); }), 'the storage warning speaks instead: ' + JSON.stringify(notes));
  const still = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).length);
  assert.equal(still, 2, 'and the list is still stored: ' + still);

  await p.evaluate(() => { Storage.prototype.setItem = window.__setWL; var t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(300);
  await clearLater();
  await p.waitForTimeout(900);
  const done = await p.evaluate(() => { var t = document.getElementById('vpToast'); return t ? t.textContent : ''; });
  assert.match(done, /Watch later list cleared/, 'and a real clear says so: ' + JSON.stringify(done));
  assert.deepEqual(errors, []);
  console.log('PASS the Watch later clear speaks only when the save landed');
}).catch(e => { console.error(e); process.exitCode = 1; });
