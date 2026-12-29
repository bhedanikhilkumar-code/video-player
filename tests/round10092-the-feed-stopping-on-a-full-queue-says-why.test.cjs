// Round 10092 (worker 11): the feed stopping because the queue is full says why.
//
// qFeedPeek is where every feed asks whether it may pull one more video. It has two ways to say no: the feed limit, which
// speaks ("Feed stopped after {n} videos."), and a full queue, which returns -1 and says nothing at all. A person with the
// feed on and a queue that has just reached 50 sees the feed stop mid-run with no word about it, while every other add path
// in the app says "The queue is full (50 videos)." The queue-full row is already there; this is the path that never used it.
//
// Mutation check: drop the spoken row and the first assertion goes red while the second stays green.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

function sliceFn(src, name) {
  const start = src.indexOf('function ' + name + '(');
  assert.ok(start > 0, name + ' is where this test expects it');
  let i = src.indexOf('{', start), depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) { i++; break; } }
  }
  return src.slice(start, i);
}
const fn = sliceFn(html, 'qFeedPeek');

function run(queueLen, feedMax, count) {
  const said = [];
  let picked = 0;
  const ctx = vm.createContext({
  // Round 14117: the feed and the shuffle read the page's own cap, so the sandbox gets the number it declares.
  QUEUE_CAP: Number((html.match(/var QUEUE_CAP\s*=\s*(\d+);/) || [])[1]),
    TR_MSG: {},
    lib: { queue: new Array(queueLen).fill(0).map((_, k) => ({ id: 'v' + k })) },
    prefs: { laterFeed: false, r271: { feedMax: feedMax } },
    feedCount272: count || 0, feedIds272: {}, feedStopped272: false, feedStoppedQ10092: false,
    feedMax272() { return feedMax; },
    qNext272() { picked++; return 0; },
    laterSnoozed() { return false; }, neverHas316() { return false; }, findIn() { return -1; },
    setTimeout(f) { f(); },
    toast(m) { said.push(m); }, toastFail9064(m) { said.push(m); },
    T: (x) => x
  });
  vm.runInContext(fn + '\nthis.__peek = qFeedPeek;', ctx);
  const got = ctx.__peek();
  return { got, said, picked };
}

// 1. The queue is full: nothing is pulled, and the app says why instead of stopping in silence.
const full = run(50, 0);
assert.equal(full.got, -1, 'a full queue pulls nothing');
assert.ok(full.said.some((t) => /queue is full/i.test(t)),
  'and the reason is spoken: ' + JSON.stringify(full.said));

// 2. Room in the queue and no limit: the feed pulls as it always did, and says nothing.
const room = run(49, 0);
assert.equal(room.got, 0, 'with room the feed picks a video');
assert.equal(room.said.length, 0, 'and nothing is said: ' + JSON.stringify(room.said));

// 3. The limit still speaks in its own words, not the queue's.
const limited = run(10, 3, 3);
assert.equal(limited.got, -1, 'the limit still stops the feed');
assert.ok(limited.said.some((t) => /Feed stopped after 3 videos/.test(t)),
  'with the limit row: ' + JSON.stringify(limited.said));

console.log('PASS the feed stopping on a full queue says why');
