// Round 10123 (worker 11): the Feed limit chip's promise holds for a video the person picks again.
//
// The chip says "Stops every feed after this many videos in a row. Picking a video yourself starts the count again." The count
// resets when a video loads that the feed did not pull. The feed marks every video it pulls in feedIds272 and never cleared the
// mark, so the same video picked by hand later - from history, from a playlist, by replaying it - still counted as the feed's
// own and the count did not restart, against the sentence on the chip. The mark is consumed when its video loads, so the next
// load of that video is the person's.
//
// Mutation check: drop the consume and the second assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const mark = html.indexOf('if (!feedIds272[curId])');
assert.ok(mark > 0, 'the feed count listener is where this test expects it');
const start = html.lastIndexOf('document.addEventListener("vp-video-loaded"', mark);
assert.ok(start > 0, 'the listener opening is found');
let i = html.indexOf('{', start), depth = 0;
for (; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
}
const end = html.indexOf(');', i) + 2;
const code = html.slice(start, end);

const state = { feedCount272: 2, feedIds272: { 'AAAAAAAAAAA': 1 }, feedStopped272: true };
const ctx = vm.createContext({
  TR_MSG: {},
  curId: 'AAAAAAAAAAA',
  get feedCount272() { return state.feedCount272; },
  set feedCount272(v) { state.feedCount272 = v; },
  get feedStopped272() { return state.feedStopped272; },
  set feedStopped272(v) { state.feedStopped272 = v; },
  get feedIds272() { return state.feedIds272; },
  set feedIds272(v) { state.feedIds272 = v; },
  document: { addEventListener: (ev, fn) => { state.fire = fn; } },
  T: (x) => x
});
vm.runInContext(code, ctx);
assert.equal(typeof state.fire, 'function', 'the listener was registered');

// 1. The feed's own video loads: the count carries on, as it must.
state.fire();
assert.equal(state.feedCount272, 2, 'the feed\'s own video does not reset the count');

// 2. The same video is picked by hand later: that is the person picking, and the count starts again.
state.feedCount272 = 3;
state.fire();
assert.equal(state.feedCount272, 0, 'picking that video yourself starts the count again');
assert.equal(state.feedStopped272, false, 'and clears the stop');

console.log('PASS picking the same video yourself starts the feed count again');
