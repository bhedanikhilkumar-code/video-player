// Round 11021 (worker 11): every feed pull counts and marks the video it pulled, and a rollback undoes both.
//
// A feed pull pushes the row, counts it in the "videos in a row" total, marks the video as the feed's own and saves. The count is
// what the Feed limit chip reads and the mark is what makes a hand pick start the count again, so a pull that counts without
// marking (or the reverse) is a limit that lies in one direction. The five paths and the shared rollback are separate copies;
// this pin holds them together.
//
// Mutation check: drop the mark from any branch, or the count from the rollback, and this goes red.
const assert = require('node:assert/strict');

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

const fnAt = html.indexOf('  function qFeedPull() {');
assert.ok(fnAt > 0, 'qFeedPull is where this test expects it');
const fnBody = html.slice(fnAt, closeOf(html, fnAt));
const wrapAt = html.indexOf('    qFeedPull = function () {');
assert.ok(wrapAt > 0, 'the search wrapper is where this test expects it');
const wrapBody = html.slice(wrapAt, closeOf(html, wrapAt));

// Each path that pushes a row has to count it and mark it in the same block.
for (const region of [fnBody, wrapBody]) {
  const pushes = region.split('\n').filter(function (l) { return l.indexOf('lib.queue.push(') >= 0; });
  const counts = region.split('\n').filter(function (l) { return l.indexOf('feedCount272++') >= 0; });
  const marks = region.split('\n').filter(function (l) { return l.indexOf('feedIds272[') >= 0 && l.indexOf('= 1') >= 0; });
  assert.equal(counts.length, pushes.length, 'every row a feed pulls is counted: ' + pushes.length + ' pushed, ' + counts.length + ' counted');
  assert.equal(marks.length, pushes.length, 'and marked as the feed\'s own: ' + pushes.length + ' pushed, ' + marks.length + ' marked');
}

// The shared rollback has to take back both, and put a Watch later row back where it came from.
const rbAt = html.indexOf('  function feedPullRollback11004(');
assert.ok(rbAt > 0, 'the shared rollback is where this test expects it');
const rb = html.slice(rbAt, closeOf(html, rbAt));
assert.ok(/feedCount272 = Math\.max\(0, feedCount272 - 1\)/.test(rb), 'the rollback takes the count back down');
assert.ok(/delete feedIds272\[/.test(rb), 'and drops the mark');
assert.ok(/lib\.queue\.splice/.test(rb), 'and takes the row out of the queue');
assert.ok(/lib\.later\.splice/.test(rb), 'and puts a Watch later row back');

console.log('PASS every feed pull counts and marks its row, and the rollback takes both back');
