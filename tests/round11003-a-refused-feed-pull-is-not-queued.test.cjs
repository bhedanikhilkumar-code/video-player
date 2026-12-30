// Round 11003 (worker 11): a channel-feed pull the device refused is not a queued video.
//
// The channel branch of qFeedPull pushes the candidate into the queue, counts it as a feed pull, saves, and then withholds its
// toast when the save is refused - but the row stays in lib.queue in memory and the pull is still counted, so the queue shows a
// video the device does not have and the feed's count of "videos in a row" includes one that never played. Round 8724 set the
// rule for the channel list ("a refused write is not a saved channel") and round 10096 applied it to the chip's removal; this
// is the same rule on the feed's own pull.
//
// Mutation check: drop the rollback and the first assertion goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const start = html.indexOf('    if (fi >= 300000) {');
assert.ok(start > 0, 'the channel branch is where this test expects it');
let i = html.indexOf('{', start), depth = 0;
for (; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
}
const body = html.slice(start, i);
const hStart = html.indexOf('  function feedPullRollback11004(');
assert.ok(hStart > 0, 'the shared rollback helper is where this test expects it');
let hi = html.indexOf('{', hStart), hd = 0;
for (; hi < html.length; hi++) {
  if (html[hi] === '{') hd++;
  else if (html[hi] === '}') { hd--; if (hd === 0) { hi++; break; } }
}
const helper = html.slice(hStart, hi);
const code = helper + '\nfunction __pull(fi) {' + body + '\n  return false;\n}';

function pull(saveOk) {
  const said = [];
  const ctx = vm.createContext({
    TR_MSG: {},
    fi: 300000,
    lib: { queue: [] },
    curId: 'cur',
    chanMap: { cur: 'Lofi Girl' },
    feedCount272: 0,
    feedIds272: {},
    qChanFeedCand320: () => ({ id: 'cand1', title: 'Cand 0' }),
    saveLib: () => saveOk,
    renderLib() {},
    toast(m) { said.push(m); },
    findIn: (arr, id) => (arr || []).findIndex((x) => x && x.id === id),
    customName480: () => '',
    T: (x) => x
  });
  vm.runInContext(code + '\nthis.__go = __pull;', ctx);
  const got = ctx.__go(300000);
  return { got, said, queue: ctx.lib.queue.map((x) => x.id), count: ctx.feedCount272, ids: Object.keys(ctx.feedIds272) };
}

// 1. The device refuses the write: the row comes back out, the pull is not counted, and nothing claims it.
const refused = pull(false);
assert.deepEqual(refused.queue, [], 'a refused pull leaves the queue as it was: ' + JSON.stringify(refused.queue));
assert.equal(refused.got, false, 'and reports that nothing was pulled');
assert.equal(refused.count, 0, 'and does not count it as a feed pull: ' + refused.count);
assert.deepEqual(refused.ids, [], 'and does not mark it as the feed\'s own');
assert.equal(refused.said.length, 0, 'and says nothing about a next video: ' + JSON.stringify(refused.said));

// 2. The write lands: the row is queued, counted, marked and named.
const landed = pull(true);
assert.deepEqual(landed.queue, ['cand1'], 'a landed pull queues the video');
assert.equal(landed.got, true, 'and reports the pull');
assert.equal(landed.count, 1, 'and counts it');
assert.ok(landed.said.some((t) => /^Next up from the channel Lofi Girl: Cand 0$/.test(t)), 'and names it: ' + JSON.stringify(landed.said));

console.log('PASS a channel-feed pull the device refused is not a queued video');
