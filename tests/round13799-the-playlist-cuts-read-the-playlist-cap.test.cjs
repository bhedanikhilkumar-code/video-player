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
  'var items = list.slice(0, PL_VID_CAP)',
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

// The queue's cuts are the queue's number, not the playlist's.
['lib.queue = src.slice(0, 50)', 'st11212.queue = back11212.list.slice(0, 50)',
 'lib.queue = shuffled10144.slice(0, 50)', 'st11240.queue = list.slice(0, 50)'].forEach(function (line) {
  assert.ok(src.indexOf(line) >= 0, 'a queue cut still cuts at the queue cap and was not converted: ' + line);
});

// And the three this round could not name from the code around them are left exactly as they were.
['p.list.slice(0, 50)', '}).slice(0, 50).map(function (c) { return { name: String(c.name).slice(0, 80)'].forEach(function (line) {
  assert.ok(src.indexOf(line) >= 0, 'an unclassified cut is untouched: ' + line);
});

console.log('PASS 12 playlist cuts read PL_VID_CAP, the queue cuts still read 50, and the 3 unclassified cuts are untouched');
