// Round 8902 (w6): a refused save said "browser storage is full or blocked" whichever error the browser threw. Measured on
// main: QuotaExceededError and SecurityError both produced that one sentence, though the fixes are opposite - free space, or
// allow site data. The card now says which one applies, and keeps the old wording when it cannot tell.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const run = (name, code) => p.evaluate(async ([n, c]) => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { const e = new Error('nope'); e.name = n; if (c) e.code = c; throw e; };
    localStorage.removeItem('vp-restorepoints.v1');
    document.getElementById('rpSave').click();
    await new Promise((r) => setTimeout(r, 300));
    const msg = document.getElementById('rpMsg').textContent;
    Storage.prototype.setItem = orig;
    return msg;
  }, [name, code]);

  const quota = await run('QuotaExceededError', 22);
  assert.equal(quota, 'Could not save: browser storage is full. Delete a restore point or free some space.', 'a full store names the full store and the next step: ' + quota);

  const blocked = await run('SecurityError', 0);
  assert.equal(blocked, 'Could not save: this browser is blocking site data for this page. Allow site data for this site, or leave private browsing, then try again.', 'a blocked store names the block and its own next step: ' + blocked);

  const unknown = await run('TypeError', 0);
  assert.equal(unknown, 'Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.', 'an error the card cannot place keeps the old sentence: ' + unknown);
  console.log('Round 8902: a refused save names the cause it was given, and says what to do about that one');
});
