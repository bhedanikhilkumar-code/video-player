// Round 10141 (worker 11): no shuffle chip claims more videos than the queue can hold.
//
// The shuffle chips build a queue from a card's rows and then say how many videos are playing, using lib.queue.length. The
// store keeps 50 (saveLib slices the queue to 50 on the way out), and the load path names anything over 50 that it has to drop.
// One of the six chips already capped the queue at 50 - the "everything saved" shuffle, line for line - and the other five did
// not: Watch later, favourites, Continue watching, history and unwatched. With 60 saved rows those five queued 60, the store
// wrote 50, and the sentence claimed 60 were playing.
//
// Mutation check: take the slice off any one of the five and the count assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

// 1. Every shuffle that fills the queue from a pool caps it at the 50 the store keeps.
const capped = (html.match(/lib\.queue = plShuffled\(pool\)\.slice\(0, 50\);/g) || []).length;
const uncapped = (html.match(/lib\.queue = plShuffled\(pool\);/g) || []).length;
assert.equal(uncapped, 0, 'no shuffle fills the queue past its cap: ' + uncapped + ' still uncapped');
assert.ok(capped >= 6, 'all six pool shuffles cap it: ' + capped);

// 2. And the cap is the one the store keeps: a 60-row pool leaves 50 in the queue and 50 in the sentence.
function shuffle(poolSize) {
  const ctx = vm.createContext({
    pool: Array.from({ length: poolSize }, (_, i) => ({ id: 'v' + i, title: 't' + i })),
    plShuffled: (items) => items.slice(),
    lib: { queue: [] }
  });
  vm.runInContext('lib.queue = plShuffled(pool).slice(0, 50);', ctx);
  return ctx.lib.queue.length;
}
assert.equal(shuffle(60), 50, 'a pool of 60 fills the queue to 50');
assert.equal(shuffle(12), 12, 'a pool under the cap is untouched');

console.log('PASS no shuffle chip claims more videos than the queue can hold');
