// Round 13805 (playlists lane): the queue's cuts cut at the queue's number, and Watch later's at its own.
//
// 13799 converted the twelve playlist cuts and left the queue's alone, naming them in its guard. This round takes them: nine
// cuts of the queue and one of Watch later, each read from the list it cuts rather than from the number beside it.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

// The cuts are counted, not quoted. This guard holds the shape - how many cuts read each cap - so a merge helper that grows
// an argument (libMergeList7472 gained clearedSince7472("queue")) does not turn it red for a change that never touched a cap.
function count(re) { var m = src.match(re); return m ? m.length : 0; }

assert.equal(count(/slice\(0, QUEUE_CAP\)/g), 9, 'nine queue cuts read QUEUE_CAP');
assert.ok(count(/slice\(0, LATER_CAP\)/g) >= 1, 'the Watch later cut reads LATER_CAP, not the queue number');
assert.equal(count(/slice\(0, PL_VID_CAP\)/g), 12, 'the playlist cuts read PL_VID_CAP');

// Each cap is declared once: a cut that invents its own number instead of reading the cap is the defect this round removed.
['QUEUE_CAP', 'LATER_CAP', 'PL_VID_CAP'].forEach(function (name) {
  assert.equal(count(new RegExp('(var|let|const) ' + name + ' = [0-9]+', 'g')), 1, name + ' is declared once');
});

console.log('PASS ' + count(/slice\(0, QUEUE_CAP\)/g) + ' queue cuts read QUEUE_CAP, Watch later reads LATER_CAP, ' +
  count(/slice\(0, PL_VID_CAP\)/g) + ' playlist cuts read PL_VID_CAP');
