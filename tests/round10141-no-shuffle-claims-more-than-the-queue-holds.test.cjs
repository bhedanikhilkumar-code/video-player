// Round 10141 (worker 11): no shuffle chip claims more videos than the queue can hold.
//
// The shuffle chips build a queue from a card's rows and then say how many videos are playing, using lib.queue.length. The
// store keeps 50 (saveLib slices the queue on the way out), and the load path names anything over 50 that it has to drop. One
// of the six chips already capped the queue at 50 - the "everything saved" shuffle - and the other five did not: Watch later,
// favourites, Continue watching, history and unwatched. With 60 saved rows those five queued 60, the store wrote 50, and the
// sentence claimed 60 were playing.
//
// Round 10144 moved the cap into one helper so the cut can be named, so this guard measures the property rather than the line:
// no shuffle fills the queue without the cap, every pool fill goes through the helper, and the helper holds the queue to 50.
//
// Mutation check: take the cap out of the helper and the last assertion goes red; point one chip back at a bare fill and the
// second goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

// 1. No shuffle fills the queue from a pool without going through the cap.
const uncapped = (html.match(/lib\.queue = plShuffled\(pool\);/g) || []).length;
assert.equal(uncapped, 0, 'no shuffle fills the queue past its cap: ' + uncapped + ' still uncapped');
const fills = (html.match(/queueShuffleFill10144\(pool\);/g) || []).length;
assert.ok(fills >= 6, 'every pool shuffle goes through the cap: ' + fills);

// 2. And the cap is the one the store keeps: a 60-row pool leaves 50 in the queue.
const at = html.indexOf('function queueShuffleFill10144(pool) {');
assert.ok(at > 0, 'the shuffle fill is where this test expects it');
let i = html.indexOf('{', at), depth = 0;
for (; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
}
const code = html.slice(at, i + 1);

function shuffle(poolSize) {
  const ctx = vm.createContext({
  // Round 14117: the feed and the shuffle read the page's own cap, so the sandbox gets the number it declares.
  QUEUE_CAP: Number((html.match(/var QUEUE_CAP\s*=\s*(\d+);/) || [])[1]),
    TR_MSG: {},
    lib: { queue: [] },
    pool: Array.from({ length: poolSize }, (_, k) => ({ id: 'v' + k })),
    plShuffled: (items) => items.slice(),
    toastFail9064: () => {},
    T: (x) => x
  });
  vm.runInContext(code + '\nthis.__fill = queueShuffleFill10144;', ctx);
  ctx.__fill(ctx.pool);
  return ctx.lib.queue.length;
}
assert.equal(shuffle(60), 50, 'a pool of 60 fills the queue to 50');
assert.equal(shuffle(12), 12, 'a pool under the cap is untouched');

console.log('PASS no shuffle chip claims more videos than the queue can hold');
