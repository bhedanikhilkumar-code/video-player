// Round 10095 (worker 11): the feed's stop message reads its number when it is spoken, not when it stopped.
//
// qFeedPeek says "Feed stopped after {n} videos." from a timer 300 ms after the stop, and it substitutes the limit it finds
// when the timer fires. The Feed limit chip sits in the same row and cycles 3, 5, 10, off; turning it off inside that window
// makes the message read "Feed stopped after 0 videos." - a sentence about a limit that is no longer set, over a stop that
// the chip click has already undone. The number has to be the one the stop happened at, and a stop that no longer stands is
// not worth a word.
//
// Mutation check: put the substitution back to fire time (feedMax272() inside the timer) and the first assertion goes red.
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

function run() {
  const said = [];
  const timers = [];
  const state = { feedCount272: 3, feedStopped272: false, feedMax: 3 };
  const ctx = vm.createContext({
  // Round 14117: the feed and the shuffle read the page's own cap, so the sandbox gets the number it declares.
  QUEUE_CAP: Number((html.match(/var QUEUE_CAP\s*=\s*(\d+);/) || [])[1]),
    TR_MSG: {},
    lib: { queue: [] },
    prefs: { laterFeed: false, r271: { feedMax: 3 } },
    get feedCount272() { return state.feedCount272; },
    set feedCount272(v) { state.feedCount272 = v; },
    get feedStopped272() { return state.feedStopped272; },
    set feedStopped272(v) { state.feedStopped272 = v; },
    feedIds272: {},
    feedStoppedQ10092: false,
    feedMax272() { return state.feedMax; },
    qNext272() { return 0; },
    laterSnoozed() { return false; }, neverHas316() { return false; }, findIn() { return -1; },
    setTimeout(f) { timers.push(f); },
    toast(m) { said.push(m); }, toastFail9064(m) { said.push(m); },
    T: (x) => x
  });
  vm.runInContext(fn + '\nthis.__peek = qFeedPeek;', ctx);
  const got = ctx.__peek();
  return { got, said, timers, state };
}

// 1. The feed stops at its limit, then the chip turns the limit off before the message is spoken.
const r = run();
assert.equal(r.got, -1, 'the limit stops the feed');
assert.equal(r.timers.length, 1, 'and one message is queued');
r.state.feedMax = 0;              // the chip click: limit off
r.state.feedCount272 = 0;
r.state.feedStopped272 = false;   // and the chip click clears the stop
r.timers.forEach((f) => f());
assert.ok(!r.said.some((t) => /after 0 videos/.test(t)), 'no message about a limit of zero: ' + JSON.stringify(r.said));
assert.equal(r.said.length, 0, 'and none about a stop that no longer stands: ' + JSON.stringify(r.said));

// 2. Nothing changes in the window: the message still speaks, with the number the stop happened at.
const s = run();
s.timers.forEach((f) => f());
assert.ok(s.said.some((t) => /Feed stopped after 3 videos/.test(t)), 'it speaks the limit the stop happened at: ' + JSON.stringify(s.said));

console.log('PASS the feed stop message reads its number from the stop, not from the clock');
