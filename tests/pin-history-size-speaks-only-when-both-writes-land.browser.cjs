// Pin: the History size chip speaks only when both writes landed. Round 7458 put its two notes behind the results of
// savePrefs() and saveLib(), because the cap lives in prefs and the trim in the library - a full device used to be
// told the new size while both came back as they were.
// Mutation check: drop the "okPrefs7458 !== false && okLib7458 !== false" condition and this pin goes red.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(200);
  await p.evaluate(() => {
    window.__setHS = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-prefs.v1') throw new DOMException('QuotaExceededError'); return window.__setHS.call(this, k, v); };
    var t = document.getElementById('vpToast'); if (t) t.textContent = '';
    window.__toastsHS = [];
    var grab = function () { var el = document.getElementById('vpToast'); var x = el ? el.textContent : ''; if (x && window.__toastsHS.indexOf(x) < 0) window.__toastsHS.push(x); };
    new MutationObserver(grab).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await p.locator('#histKeepBtn395').click();
  await p.waitForTimeout(1600);
  const notes = await p.evaluate(() => window.__toastsHS || []);
  assert.ok(!notes.some(function (x) { return /History now keeps up to|History trimmed to the newest/.test(x); }), 'a refused change is not announced: ' + JSON.stringify(notes));
  assert.ok(notes.some(function (x) { return /Could not save/.test(x); }), 'the storage warning speaks instead: ' + JSON.stringify(notes));

  await p.evaluate(() => { Storage.prototype.setItem = window.__setHS; var t = document.getElementById('vpToast'); if (t) t.textContent = ''; window.__toastsHS = []; });
  await p.locator('#histKeepBtn395').click();
  await p.waitForTimeout(900);
  const done = await p.evaluate(() => window.__toastsHS || []);
  assert.ok(done.some(function (x) { return /History now keeps up to|History trimmed to the newest/.test(x); }), 'and a real change is announced: ' + JSON.stringify(done));
  assert.deepEqual(errors, []);
  console.log('PASS the history size chip speaks only when both writes landed');
}).catch(e => { console.error(e); process.exitCode = 1; });
