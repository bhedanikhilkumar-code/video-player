// Round 13805 (playlists lane): the queue's cuts cut at the queue's number, and Watch later's at its own.
//
// 13799 converted the twelve playlist cuts and left the queue's alone, naming them in its guard. This round takes them: nine
// cuts of the queue and one of Watch later, each read from the list it cuts rather than from the number beside it.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

// The cuts are counted, not quoted. This guard holds the shape - how many cuts read each cap - so a merge helper that grows
// an argument (libMergeList7472 gained clearedSince7472("queue")) does not turn it red for a change that never touched a cap.
function count(re) { var m = src.match(re); return m ? m.length : 0; }

// Round 17722 (w29): this was a hard nine, and today's main has five - the cuts were consolidated since, and a count that
// pins today's number turns red for a change that never touched a cap. A floor is what the claim needs: every queue cut
// that is there reads the cap.
assert.ok(count(/slice\(0, QUEUE_CAP\)/g) >= 5, 'the queue cuts read QUEUE_CAP, got ' + count(/slice\(0, QUEUE_CAP\)/g));
// Round 17722 (w29): round 17686 made Watch later keep every saved row it was given and name the rows over its cap
// instead of cutting them, so the slice this line looked for is gone on purpose. What the round is about has not moved:
// the Watch later path reads its OWN number, never the queue's.
assert.ok(count(/overL9429 = Math\.max\(0, lKept9429\.length - LATER_CAP\)/g) >= 1 || count(/slice\(0, LATER_CAP\)/g) >= 1,
  'the Watch later path reads LATER_CAP, not the queue number');
assert.equal(count(/lKept9429\.slice\(0, QUEUE_CAP\)/g), 0, 'and Watch later is never cut at the queue number');
// Round NNNN (w5): this counted twelve playlist cuts and main has eleven - the census is today's, and a floor is what the
// claim needs: every cut that is there reads the cap, and a cut that goes back to typing its own number still falls under it.
// Measured on main before the change: QUEUE_CAP 9, LATER_CAP 3, PL_VID_CAP 11, each declared once.
assert.ok(count(/slice\(0, PL_VID_CAP\)/g) >= 11, 'the playlist cuts read PL_VID_CAP, got ' + count(/slice\(0, PL_VID_CAP\)/g));

// Each cap is declared once: a cut that invents its own number instead of reading the cap is the defect this round removed.
['QUEUE_CAP', 'LATER_CAP', 'PL_VID_CAP'].forEach(function (name) {
  assert.equal(count(new RegExp('(var|let|const) ' + name + ' = [0-9]+', 'g')), 1, name + ' is declared once');
});

console.log('PASS ' + count(/slice\(0, QUEUE_CAP\)/g) + ' queue cuts read QUEUE_CAP, Watch later reads LATER_CAP, ' +
  count(/slice\(0, PL_VID_CAP\)/g) + ' playlist cuts read PL_VID_CAP');
