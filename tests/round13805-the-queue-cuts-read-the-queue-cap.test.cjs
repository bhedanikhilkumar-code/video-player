// Round 13805 (playlists lane): the queue's cuts cut at the queue's number, and Watch later's at its own.
//
// 13799 converted the twelve playlist cuts and left the queue's alone, naming them in its guard. This round takes them: nine
// cuts of the queue and one of Watch later, each read from the list it cuts rather than from the number beside it.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const queue = [
  'overQ9429 = Math.max(0, qKept9429.length - QUEUE_CAP); lib.queue = qKept9429.slice(0, QUEUE_CAP);',
  'queue: libMergeList7472(stored7472.queue, libBase7472.queue, lib.queue).slice(0, QUEUE_CAP),',
  'st11212.queue = back11212.list.slice(0, QUEUE_CAP);',
  'lib.queue = src.slice(0, QUEUE_CAP).map(qRow7382);',
  'lib.queue = shuffled10144.slice(0, QUEUE_CAP);',
  'st11240.queue = list.slice(0, QUEUE_CAP);',
  'lib.queue = pl.items.slice(0, QUEUE_CAP)',
  'queue: libMergeList7472(o.queue, base7472.queue, lib.queue).slice(0, QUEUE_CAP),',
  'o.queue.filter(validItem).slice(0, QUEUE_CAP)'
];
queue.forEach(function (line) {
  assert.ok(src.indexOf(line) >= 0, 'a queue cut reads the queue cap: ' + line);
});
assert.ok(src.indexOf('later: libMergeList7472(o.later, base7472.later, lib.later).slice(0, LATER_CAP),') >= 0,
  'the Watch later cut reads the Watch later cap');

// The playlist's twelve are the playlist's, and this round must not have touched them.
['item.multi.slice(0, PL_VID_CAP)', 'var kept8230 = ids8230.slice(0, PL_VID_CAP)'].forEach(function (line) {
  assert.ok(src.indexOf(line) >= 0, 'a playlist cut still reads the playlist cap: ' + line);
});

// The three that no code around them names are still untouched, by name.
['p.list.slice(0, 50)',
 'items.slice(0, 50).map(function (x) { return [x.id, String(x.title || "").slice(0, 120)]; })',
 '}).slice(0, 50).map(function (c) { return { name: String(c.name).slice(0, 80)'].forEach(function (line) {
  assert.ok(src.indexOf(line) >= 0, 'an unclassified cut is untouched: ' + line);
});

console.log('PASS 9 queue cuts read QUEUE_CAP, Watch later reads LATER_CAP, the playlist cuts and the 3 unclassified ones are untouched');
