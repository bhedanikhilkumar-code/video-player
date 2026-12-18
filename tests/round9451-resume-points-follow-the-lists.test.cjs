// Run: node tests/round9451-resume-points-follow-the-lists.test.cjs
// Round 9451: the browser test beside this one drives the load, Delete empty playlists and Merge into. The two
// restore paths swap the whole playlist list the same way and cannot be driven without building a restore point
// first, so they are held here, at the source: every path that removes playlists calls the one rule, and the two
// that offer an Undo put the point back. A later round that drops one of these call sites takes this red.
const assert = require('node:assert/strict');
const lines = require('./page-source.cjs')().split('\n');
const at = (needle) => lines.map((l, i) => (l.indexOf(needle) >= 0 ? i : -1)).filter((i) => i >= 0);
/* Round 12650 (w3): the call is read inside the statement that carries the needle, not on the line after it. A later
   round put three lines of comment and a guard between the restore point and the prune, and this check - which read the
   needle's line and the next one - counted zero calls on a path that still prunes. Six real lines, comments skipped, is
   the statement; a call further away than that is a different statement and should not count. */
const calls = (needle, call) => at(needle).filter((i) => {
  let real = 0;
  for (let k = 0; k < 8 && real < 6; k++) {
    const line = lines[i + k] || '';
    if (k > 0) {
      if (/^\s*\/\//.test(line)) continue;
      real++;
    }
    if (line.indexOf(call) >= 0) return true;
  }
  return false;
});

// The rule itself, and the prune that runs at load.
assert.equal(at('window.__vpPlResumePrune9451 = function ()').length, 1, 'the one rule is defined once');
assert.equal(at('    window.__vpPlResumePrune9451();').length, 1, 'and it runs at load, before anything renders');

// Every path that removes playlists calls it.
['playlists.indexOf(sm)', "T('Empty playlists deleted:')", 'Restore only this list from this point', 'qPos=-1;qAfter=-1;'].forEach((needle) => {
  assert.ok(at(needle).length >= 1, 'the path at "' + needle + '" is in the source');
  assert.equal(calls(needle, '__vpPlResumePrune9451').length, 1, 'and it prunes the store');
});

// The two paths with an Undo put the point back with the list.
["T('Merged playlists:')", "T('Empty playlists deleted:')"].forEach((needle) => {
  assert.ok(calls(needle, '__vpPlResumeKeep9451').length >= 1, 'the Undo at "' + needle + '" keeps the point');
});
