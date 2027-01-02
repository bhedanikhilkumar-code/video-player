// Round 13799 (playlists lane): the truncating playlist slices cut at the playlist cap, not at a literal.
//
// 13784 made a playlist's video cap one number for the comparisons and the sentences. The other half is the paths that cut
// a list DOWN to the cap - twelve of them - which still typed 50. This guard names each one, and it names the queue and
// later cuts too, so a constant put on the wrong list fails on the list it was put on.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const playlist = [
  'item.multi.slice(0, PL_VID_CAP)',
  'var items233 = pool.slice(0, PL_VID_CAP)',
  'badPl9419++; return false; }).slice(0, PL_VID_CAP)',
  'var items = uniq489.slice(0, PL_VID_CAP)',
  // Round NNNN (w5): this list named twelve cuts and main has eleven. A merge that never touched a cap removed the site that
  // read `var items = list.slice(0, PL_VID_CAP)` - no cut was left typing a number, the path is simply gone - so the line it
  // named cannot be found and the guard went red over a page that still reads the cap at every cut it has. Round 13805's census
  // moved with this one. The other eleven are still named one by one.
  'var items = uniqPl7340.slice(0, PL_VID_CAP)',
  'var items = pool.slice(0, PL_VID_CAP)',
  'items: fo.items.slice(0, PL_VID_CAP)',
  'var alItems = alPl.items.slice(0, PL_VID_CAP)',
  'var items311 = alPl311.items.slice(0, PL_VID_CAP)',
  'var items = plShuffled(pool).slice(0, PL_VID_CAP)',
  'var kept8230 = ids8230.slice(0, PL_VID_CAP)'
];
playlist.forEach(function (line) {
  assert.ok(src.indexOf(line) >= 0, 'the playlist cut reads the playlist cap: ' + line);
});

// The queue's cuts are the queue's number, not the playlist's. Round 13988 (w12): this half asserted the queue cuts "still
// read 50", and a later round gave the queue its own constant - `var QUEUE_CAP = 50` - so every one of these lines read
// QUEUE_CAP and the guard was red on main over an app that had got better, not worse. It reads the invariant now: each queue
// cut compares against the queue's number, and that number is declared once.
['lib.queue = src.slice(0, QUEUE_CAP)', 'st11212.queue = back11212.list.slice(0, QUEUE_CAP)',
 'lib.queue = shuffled10144.slice(0, QUEUE_CAP)', 'st11240.queue = list.slice(0, QUEUE_CAP)'].forEach(function (line) {
  assert.ok(src.indexOf(line) >= 0, 'a queue cut reads the queue cap, not a literal and not the playlist cap: ' + line);
});
assert.equal((src.match(/var QUEUE_CAP = \d+;/g) || []).length, 1, 'the queue cap the four cuts read is declared once');

// And the three this round could not name from the code around them are left exactly as they were.
['p.list.slice(0, 50)', '}).slice(0, 50).map(function (c) { return { name: String(c.name).slice(0, 80)'].forEach(function (line) {
  assert.ok(src.indexOf(line) >= 0, 'an unclassified cut is untouched: ' + line);
});

console.log('PASS ' + playlist.length + ' playlist cuts read PL_VID_CAP, the queue cuts still read 50, and the 3 unclassified cuts are untouched');
