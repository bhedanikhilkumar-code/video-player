// GUARD-BUDGET: 30 s - one python-free driver over the assembled page, a few dozen vm runs, about 1 s.
//
// Round 13627 (w3-storage): the queue's sentence and the queue's cap are two separate numbers in the source - the check reads
// `lib.queue.length >= 50` and the refusal says "The queue is full (50 videos)." - and the same pair is written again for the
// Watch later feed and for the manual add. Nothing makes them move together, so the day the cap changes, the sentence keeps
// telling a person fifty while the app refuses at something else.
//
// This guard does not pin fifty. It finds the cap the code actually enforces by driving qFeedPull() over a queue of every
// length until the pull refuses, and then asserts the sentence it refused with names that same number. The words are checked
// against the behaviour, so raising the cap without touching the sentence goes red here and nowhere else.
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

function pull(queueLength) {
  const queue = [];
  for (let n = 0; n < queueLength; n++) queue.push({ id: 'q' + n, title: 'Queued ' + n });
  const later = [{ id: 'later1', title: 'Later one' }];
  const said = [];
  const refused = [];
  const box = {
    lib: { queue: queue, later: later, favs: [] },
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
  return { got, queue: box.lib.queue.length, later: box.lib.later.length, said, refused };
}

// The cap the code enforces, found by asking it rather than by reading the number out of the source.
let cap = -1, refusal = '';
for (let n = 0; n <= 400; n++) {
  const r = pull(n);
  if (r.got === false && r.refused.length) { cap = n; refusal = String(r.refused[0]); break; }
}
assert.ok(cap > 0, 'a full queue refuses the pull at some length: ' + cap);
assert.ok(pull(cap - 1).got === true, 'and one row short of that length it still pulls: ' + cap);

const named = (String(refusal).match(/\d+/g) || []).map(Number);
assert.ok(named.includes(cap), 'the refusal names the cap it enforces, ' + cap + ': ' + refusal);
assert.match(refusal, /queue is full/i, 'and says the queue is full: ' + refusal);

// The same sentence is what the manual add says, so the two paths cannot drift apart in wording either.
const uses = html.split(refusal).length - 1;
assert.ok(uses >= 2, 'the queue-full sentence is written once and reused by every path that refuses at the cap, found ' + uses + ': ' + refusal);

// Every sentence that tells a person the playback queue is full has to name the cap the code enforces, not a number typed
// once. This is the sweep the single-sentence check above cannot do: the manual add, a row's + Queue chip, the drop path and
// the left-out note each carry their own words, and each carries its own copy of the number. The download card's own
// "queue is full (20 items)" is a different queue and is deliberately not in this sweep.
const everyNumber = [...html.matchAll(/queue is full \((?:at )?(\d+) videos?\)/gi)].map((m) => Number(m[1]))
  .concat([...html.matchAll(/queue holds (\d+) videos/gi)].map((m) => Number(m[1])));
assert.ok(everyNumber.length >= 5, 'the queue-full sentences are in the page: ' + everyNumber.length);
everyNumber.forEach((n) => assert.equal(n, cap, 'a queue-full sentence says ' + n + ' while the code refuses at ' + cap));

console.log('PASS the queue-full sentence names the cap the feed enforces (' + cap + '), and every path that refuses uses it');
