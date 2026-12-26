// Round 11009 (worker 11): the search feed is the fifth branch, and it still left a refused pull in the queue.
//
// Round 471 wrapped qFeedPull to add the search feed after the four branches were written, so the wrapper never got round
// 11004's rollback: it pushed the pulled row, counted the pull, marked the video, saved, and then only withheld the toast
// when the device refused the write - and it returned true, so the player was told a video had been pulled over a queue
// the device does not have. Same rule as 11003 and 11004, on the branch that was added last.
//
// Mutation check: put the branch back to "withhold the toast and return true" and the refused case goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

function closeOf(src, from) {
  const open = src.indexOf('{', from);
  assert.ok(open > 0, 'expected a block');
  let depth = 0, q = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '/' && src[i + 1] === '/') { const nl = src.indexOf('\n', i); i = nl < 0 ? src.length : nl; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i + 1; }
  }
  assert.fail('unclosed block');
}

const helperStart = html.indexOf('  function feedPullRollback11004(');
assert.ok(helperStart > 0, 'the shared rollback is where this test expects it');
const helperSrc = html.slice(helperStart, closeOf(html, helperStart)).trim();

const wrapperStart = html.indexOf('    qFeedPull = function () {');
assert.ok(wrapperStart > 0, 'the search feed wrapper is where this test expects it');
const wrapperSrc = html.slice(wrapperStart, closeOf(html, wrapperStart)).trim();

function pull(saveOk) {
  const said = [];
  const ctx = vm.createContext({
    lib: { queue: [] },
    feedCount272: 0,
    feedIds272: {},
    curId: 'cur',
    saveLib: function () { return saveOk; },
    renderLib: function () {},
    toast: function (m) { said.push(String(m)); },
    // Round 12856 made this branch announce the video by the name the person gave it, so the wrapper calls customName480.
    // The sandbox answers it the way the page does, or the guard reports the app broken for a global it never provided.
    customName480: function (id) { return id === 'cand9' ? 'Cand 9 (mine)' : ''; },
    T: function (x) { return x; },
    findIn: function (arr, id) { return (arr || []).findIndex(function (x) { return x && x.id === id; }); },
    qFeedPeek: function () { return 400000; },
    qSearchFeedCand471: function () { return { id: 'cand9', title: 'Cand 9', term: 'lofi' }; },
    qFeedPullOrig471: function () { throw new Error('the search branch must answer before the four branches'); }
  });
  vm.runInContext(helperSrc, ctx);
  vm.runInContext(wrapperSrc, ctx);
  const pulled = ctx.qFeedPull();
  return { pulled: pulled, said: said, queue: ctx.lib.queue, count: ctx.feedCount272, ids: ctx.feedIds272 };
}

const refused = pull(false);
assert.equal(refused.pulled, false, 'a pull the device refused reports that nothing was pulled');
assert.equal(refused.queue.length, 0, 'and the row comes back out of the queue: ' + JSON.stringify(refused.queue));
assert.equal(refused.count, 0, 'the pull is not counted');
assert.equal(Object.keys(refused.ids).length, 0, 'and the video is not marked as the feed\'s own');
assert.equal(refused.said.length, 0, 'nothing is announced: ' + JSON.stringify(refused.said));

const took = pull(true);
assert.equal(took.pulled, true, 'a pull the store took reports it');
assert.equal(took.queue.length, 1, 'the row is in the queue');
assert.equal(took.count, 1, 'the pull is counted');
assert.equal(took.ids.cand9, 1, 'and the video is marked');
assert.ok(took.said.some(function (m) { return m.indexOf('Next up from search') >= 0; }), 'and it names the search and the video: ' + JSON.stringify(took.said));
assert.ok(took.said.some(function (m) { return m.indexOf('Cand 9 (mine)') >= 0; }), 'and it names the video by the name the app shows, not the stored title: ' + JSON.stringify(took.said));

console.log('PASS the search feed branch rolls back a pull the device refused');
