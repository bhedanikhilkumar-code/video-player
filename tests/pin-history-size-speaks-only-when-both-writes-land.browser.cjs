// Pin: the History size chip speaks only when both writes landed. Round 7458 put its two notes behind the results of
// savePrefs() and saveLib(), because the cap lives in prefs and the trim in the library - a full device used to be
// told the new size while both came back as they were.
// Mutation check: drop the "okPrefs7458 !== false && okLib7458 !== false" condition and this pin goes red.
//
// Round 9370 repair: this pin had been red since the toast line became a queue (round 9283). It wiped the warning's
// text with textContent = "" and clicked again, so the new note was not refused - it was waiting its turn behind a
// warning that still had the line for six seconds. The pin now waits the line out instead of pretending it is empty,
// and it waits for the whole window in which a wrong note would have shown, so the mutation it names still goes red:
// a change note queued behind the warning paints when the warning ends, and that is what the first half catches.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(200);
  const lineFree = () => p.waitForFunction(() => { const el = document.getElementById('vpToast'); return !el || !el.classList.contains('show'); }, null, { timeout: 15000 });
  await lineFree();
  await p.evaluate(() => {
    window.__setHS = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-prefs.v1') throw new DOMException('QuotaExceededError'); return window.__setHS.call(this, k, v); };
    window.__toastsHS = [];
    var grab = function () { var el = document.getElementById('vpToast'); var x = el ? el.textContent : ''; if (x && window.__toastsHS.indexOf(x) < 0) window.__toastsHS.push(x); };
    new MutationObserver(grab).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await p.locator('#histKeepBtn395').click();
  await p.waitForFunction(() => (window.__toastsHS || []).some(function (x) { return /Could not save/.test(x); }), null, { timeout: 8000 });
  await lineFree();
  await p.waitForTimeout(400);
  const notes = await p.evaluate(() => window.__toastsHS || []);
  assert.ok(!notes.some(function (x) { return /History now keeps up to|History trimmed to the newest/.test(x); }), 'a refused change is not announced, even after the warning has had the line: ' + JSON.stringify(notes));
  assert.ok(notes.some(function (x) { return /Could not save/.test(x); }), 'the storage warning speaks instead: ' + JSON.stringify(notes));

  await p.evaluate(() => { Storage.prototype.setItem = window.__setHS; window.__toastsHS = []; });
  await p.locator('#histKeepBtn395').click();
  await p.waitForFunction(() => (window.__toastsHS || []).some(function (x) { return /History now keeps up to|History trimmed to the newest/.test(x); }), null, { timeout: 8000 });
  const done = await p.evaluate(() => window.__toastsHS || []);
  assert.ok(done.some(function (x) { return /History now keeps up to|History trimmed to the newest/.test(x); }), 'and a real change is announced: ' + JSON.stringify(done));
  assert.deepEqual(errors, []);
  console.log('PASS the history size chip speaks only when both writes landed');
}).catch(e => { console.error(e); process.exitCode = 1; });
