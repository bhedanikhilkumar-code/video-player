// Round 11004 (worker 11): the other three feed branches roll back a pull the device refused.
//
// Round 11003 fixed the channel branch of qFeedPull: a refused save takes the row back out of the queue, takes the pull count
// down and drops the feed's mark. The playlist, favourites and Watch later branches had the same hole - they pushed, counted
// and saved, then only withheld their toast - and the Watch later branch is worse: it splices the row out of its own list
// before the save, so a refused write lost it from Watch later for the session as well.
//
// Mutation check: drop the rollback from any branch and the census assertion goes red; drop it from the helper and the first
// behavioural assertion does.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

function block(marker) {
  const start = html.indexOf(marker);
  assert.ok(start > 0, 'the branch is where this test expects it: ' + marker);
  let i = html.indexOf('{', start), depth = 0;
  for (; i < html.length; i++) {
    if (html[i] === '{') depth++;
    else if (html[i] === '}') { depth--; if (depth === 0) { i++; break; } }
  }
  return html.slice(start, i);
}

// 1. Every branch that can pull a video rolls back when the store refuses it.
for (const marker of ['    if (fi >= 300000) {', '    if (fi >= 200000) {', '    if (fi >= 100000) {']) {
  const b = block(marker);
  assert.ok(/feedPullRollback11004\(/.test(b), 'the branch rolls back: ' + marker);
}
assert.ok(/feedPullRollback11004\(it\.id/.test(html), 'the Watch later branch rolls its row back into its list');

// 2. The rollback itself: the queue row comes out, the count goes down, the mark is dropped.
const helperAt = html.indexOf('function feedPullRollback11004(');
assert.ok(helperAt > 0, 'the rollback helper exists');
let hEnd = html.indexOf('{', helperAt), d = 0;
for (; hEnd < html.length; hEnd++) {
  if (html[hEnd] === '{') d++;
  else if (html[hEnd] === '}') { d--; if (d === 0) { hEnd++; break; } }
}
const helper = html.slice(helperAt, hEnd);

function rollback(laterRow, laterIndex) {
  const ctx = vm.createContext({
    TR_MSG: {},
    lib: { queue: [{ id: 'pulled' }], later: [] },
    feedCount272: 3,
    feedIds272: { pulled: 1 },
    findIn: (arr, id) => (arr || []).findIndex((x) => x && x.id === id),
    renderLib() {},
    T: (x) => x
  });
  vm.runInContext(helper + '\nthis.__r = feedPullRollback11004;', ctx);
  const out = ctx.__r('pulled', laterIndex === undefined ? 0 : laterIndex, laterRow);
  return { out, queue: ctx.lib.queue.map((x) => x.id), count: ctx.feedCount272, ids: Object.keys(ctx.feedIds272), later: ctx.lib.later.map((x) => x.id) };
}

const plain = rollback(null, 0);
assert.deepEqual(plain.queue, [], 'the pulled row comes back out: ' + JSON.stringify(plain.queue));
assert.equal(plain.count, 2, 'the pull count goes back down: ' + plain.count);
assert.deepEqual(plain.ids, [], 'and the feed mark is dropped');

// 3. A row taken out of Watch later goes back where it was.
const later = rollback({ id: 'pulled', title: 't' }, 0);
assert.deepEqual(later.later, ['pulled'], 'a Watch later row goes back into its list: ' + JSON.stringify(later.later));

console.log('PASS the other three feed branches roll back a pull the device refused');
