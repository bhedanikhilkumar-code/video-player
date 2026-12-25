// GUARD-BUDGET: 30 s - one python-free driver over the assembled page, about 1 s.
//
// Round 13565 (w3-storage): the queue says it holds fifty, and every manual add refuses at fifty - but the up-next feed did
// not ask. With fifty queued videos and no repeat, playing to the end pulled a fifty-first from Watch later, and the pull
// also took the row out of Watch later, so the queue grew past its own sentence and the list it fed from shrank.
//
// This drives qFeedPull() out of the assembled page with a full queue rather than reading the source: the function is
// pulled out by brace matching and given a Watch later row, and the guard asserts both halves of the refusal - the queue
// stays at fifty, and the row is still in Watch later because a refused pull is not a pull.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const start = html.indexOf('function qFeedPull()');
assert(start >= 0, 'the up-next feed is in the page');
let i = html.indexOf('{', start), depth = 0, end = -1;
for (; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
}
assert(end > start, 'and its body is closed');
const SRC = html.slice(start, end);

// Round 14096: the feed reads the page's own cap, so the sandbox gets the number the page declares.
const QUEUE_CAP = Number((html.match(/var QUEUE_CAP\s*=\s*(\d+);/) || [])[1]);
assert.ok(QUEUE_CAP > 1, 'the page declares the queue cap: ' + QUEUE_CAP);

function pull(queueLength) {
  const queue = [];
  for (let n = 0; n < queueLength; n++) queue.push({ id: 'q' + n, title: 'Queued ' + n });
  const later = [{ id: 'later1', title: 'Later one' }];
  const said = [];
  const refused = [];
  const box = {
    lib: { queue: queue, later: later, favs: [] },
    QUEUE_CAP: QUEUE_CAP,
    qFeedPeek: () => 0,
    saveLib: () => true,
    renderLib: () => {},
    toast: (t) => said.push(t),
    T: (s) => s,
    feedCount272: 0,
    feedIds272: {},
    customName480: () => '',
    feedPullRollback11004: () => false,
    window: { toastFail9064: (t) => refused.push(t) },
    curId: 'cur',
    chanMap: {},
  };
  const got = vm.runInNewContext('(' + SRC + ')()', box);
  return { got, queue: box.lib.queue.length, later: box.lib.later.length, said, refused, added: box.feedCount272 };
}

const full = pull(QUEUE_CAP);
assert.equal(full.got, false, 'a full queue refuses the pull: ' + JSON.stringify(full));
assert.equal(full.queue, QUEUE_CAP, 'and the queue is still at its cap, not one past it: ' + JSON.stringify(full));
assert.equal(full.later, 1, 'and the Watch later row is still there, because a refused pull is not a pull: ' + JSON.stringify(full));
assert.equal(full.added, 0, 'and the pull was not counted: ' + JSON.stringify(full));
assert.ok(full.refused.length, 'and the refusal is said, in the same words the manual add uses: ' + JSON.stringify(full));
assert.match(String(full.refused[0]), /queue is full/i, 'the sentence names the queue being full: ' + full.refused[0]);

const room = pull(QUEUE_CAP - 1);
assert.equal(room.got, true, 'a queue with room still pulls: ' + JSON.stringify(room));
assert.equal(room.queue, QUEUE_CAP, 'and lands on the cap, not beyond: ' + JSON.stringify(room));
assert.equal(room.later, 0, 'and the Watch later row it used is gone: ' + JSON.stringify(room));

console.log('round 13565: the up-next feed refuses a full queue and leaves the Watch later row where it was');
