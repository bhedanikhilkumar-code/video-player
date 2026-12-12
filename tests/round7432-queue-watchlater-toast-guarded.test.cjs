// Run: node tests/round7432-queue-watchlater-toast-guarded.test.cjs
// Round 7432: saveLib() has reported a refused write since round 7424 (it warns through
// storageWarn() and returns false), but the queue and Watch later chips ignored it, so on a
// full device "Added to queue", "Queued to play next", "Saved to Watch later", the pin chips
// and "Kept in history" still spoke for a library that was never written.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lines = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').split('\n');
const claims = [
  'toast(nowPinned ? T("Pinned to the top") : T("Pin removed"));',
  'toast(T("Will play next"));',
  'toast(T("Added to queue"));',
  'toast(items.length === 1 ? T("Queued to play next")',
  'toast(T("Added to the queue"));',
  'toast(T("Saved to Watch later"));',
  'toast(T("Queued to play next"));',
  'toast(lib.queue[i].pin ? T("Pinned in the queue',
  'toast(lib.hist[hi320].keep320 === true ? T("Kept in history")',
  // Round 8267: the two library toggles were the sites this round's sweep missed - the favourites chip and the
  // Watch later chip each spoke for a library that was never written, and each also turned its own label to the
  // saved state, so the person was told twice.
  'toast(i >= 0 ? T("Removed from favourites") : T("Added to favourites"));',
  'toast(i >= 0 ? T("Removed from Watch later.") : T("Saved to Watch later."));',
];
const bad = [];
let checked = 0;
lines.forEach(function (line, i) {
  claims.forEach(function (claim) {
    const at = line.indexOf(claim);
    if (at < 0) return;
    checked++;
    if (line.slice(0, at).indexOf('!== false) ') < 0) bad.push((i + 1) + ': ' + claim.slice(0, 40));
  });
});
assert.ok(checked >= 11, 'expected the queue and Watch later chips to be present, saw ' + checked);
assert.deepEqual(bad, [], 'success toasts that ignore a refused library write: ' + bad.join(' | '));
console.log('round7432 ok: all ' + checked + ' queue/Watch later success toasts wait for the write');
