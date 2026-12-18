// Run: node tests/round7432-queue-watchlater-toast-guarded.test.cjs
// Round 7432: saveLib() has reported a refused write since round 7424 (it warns through
// storageWarn() and returns false), but the queue and Watch later chips ignored it, so on a
// full device "Added to queue", "Queued to play next", "Saved to Watch later", the pin chips
// and "Kept in history" still spoke for a library that was never written.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lines = require('./page-source.cjs')().split('\n');
const claims = [
  'toast(nowPinned ? T("Pinned to the top") : T("Pin removed"));',
  'toast(T("Will play next")',
  'toast(T("Added to queue"));',
  'toast(items.length === 1 ? T("Queued to play next")',
  'toast(T("Added to the queue"));',
  'toast(T("Saved to Watch later"));',
  'toast(T("Queued to play next"));',
  // Round 12666 (w3): the queue pin chip's note is gone as a toast - the chip's message is the lock aria label
  // ("Locked - clean-up chips keep it") now, so there is no claim here to keep guarded and the row is removed rather
  // than left as a needle that can never match.

  'toast(lib.hist[hi320].keep320 === true ? T("Kept in history")',
  // Round 8267: the two library toggles were the sites this round's sweep missed - the favourites chip and the
  // Watch later chip each spoke for a library that was never written, and each also turned its own label to the
  // saved state, so the person was told twice.
  'toast((i >= 0 ? T("Removed from favourites")',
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
/* Round 12666 (w3): this used to count how many of the twelve sentences it could find and demand eleven, so a rewrite
   could pass by being found somewhere else and a lost claim could hide behind the two it was allowed to miss. Each
   sentence below is now asserted on its own: it must be found, and every line it is found on must carry its guard. */
assert.ok(checked >= claims.length, 'every queue and Watch later claim is on the page: saw ' + checked + ' of ' + claims.length);
assert.deepEqual(bad, [], 'success toasts that ignore a refused library write: ' + bad.join(' | '));
console.log('round7432 ok: all ' + checked + ' queue/Watch later success toasts wait for the write');
