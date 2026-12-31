// Round 10144 (worker 11): a shuffle that fills the queue past 50 says what did not fit.
//
// Six chips fill the queue from a card's rows. Round 10141 capped them at the 50 the store keeps, which made the count in their
// sentence true - and left the cut silent: a card with 60 saved rows put 50 in the queue and said nothing about the other 10,
// while every queue-add path in the app carries the row "{n} not added: the queue is full at 50 videos." The shuffle says it
// too now, from the same row.
//
// Mutation check: drop the note and the first assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const at = html.indexOf('function queueShuffleFill10144(pool) {');
assert.ok(at > 0, 'the shuffle fill is where this test expects it');
let i = html.indexOf('{', at), depth = 0;
for (; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
}
const code = html.slice(at, i + 1);

function fill(poolSize) {
  const said = [];
  const ctx = vm.createContext({
  // Round 14117: the feed and the shuffle read the page's own cap, so the sandbox gets the number it declares.
  QUEUE_CAP: Number((html.match(/var QUEUE_CAP\s*=\s*(\d+);/) || [])[1]),
    TR_MSG: {},
    lib: { queue: [] },
    pool: Array.from({ length: poolSize }, (_, k) => ({ id: 'v' + k })),
    plShuffled: (items) => items.slice(),
    toastFail9064: (m) => said.push(m),
    T: (x) => x
  });
  vm.runInContext(code + '\nthis.__fill = queueShuffleFill10144;', ctx);
  ctx.__fill(ctx.pool);
  return { queue: ctx.lib.queue.length, said };
}

// 1. A card bigger than the queue: it fills to 50 and says how many did not fit.
const big = fill(60);
assert.equal(big.queue, 50, 'the queue fills to 50');
assert.ok(big.said.some((t) => /^10 not added: the queue is full at 50 videos\.$/.test(t)),
  'and the 10 that did not fit are named: ' + JSON.stringify(big.said));

// 2. A card that fits: nothing to say.
const small = fill(12);
assert.equal(small.queue, 12, 'a card under the cap is untouched');
assert.equal(small.said.length, 0, 'and nothing is said: ' + JSON.stringify(small.said));

console.log('PASS a shuffle that fills the queue past 50 says what did not fit');
