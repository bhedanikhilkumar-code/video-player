// Round 11013 (worker 11): a backup carrying only per-channel captions was told "Nothing new to import".
//
// The import closes with a base line chosen by a list of counters: when every one is zero it says "Nothing new to import - use
// a backup file made by this app.", and when only caps fired it says the rows did not fit. The list left out the channel
// captions count, so a file carrying nothing but saved per-channel captions printed "Channel captions restored: 2." and then,
// one line under it, "Nothing new to import" - round 11251's own class, one counter short.
//
// Mutation check: drop the captions count from the condition and the first case goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

const marker = 'var baseLine10112 = null; if (';
const at = html.indexOf(marker);
assert.ok(at > 0, 'the import base line is where this test expects it');
const close = html.indexOf(') {', at);
assert.ok(close > at, 'the condition closes');
const cond = html.slice(at + marker.length, close);
const names = Array.from(new Set((cond.match(/[A-Za-z_$][\w$]*/g) || [])));

// Every counter the summary can print a "restored" line for must be in this list. The four stores the seam owns are checked by
// name, so a counter dropped from the condition later is a red here rather than a sentence nobody notices.
for (const c of ['cn', 'csn', 'cqn', 'cvn', 'ccc']) {
  assert.ok(cond.indexOf('!' + c) >= 0, 'the base line reads the ' + c + ' counter, so a file that carried only that is not called empty');
}

function isEmpty(vals) {
  const args = names.map(function (n) { return n === 'gotSettings' ? false : 0; });
  const fn = new Function(names.join(','), 'return (' + cond + ');');
  const merged = names.map(function (n, i) { return vals[n] === undefined ? args[i] : vals[n]; });
  return fn.apply(null, merged);
}

assert.equal(isEmpty({}), true, 'a file with nothing in it still says so');
assert.equal(isEmpty({ ccc: 2 }), false, 'a file carrying only per-channel captions is not called empty');
assert.equal(isEmpty({ cn: 1 }), false, 'a file carrying one channel is not called empty');
assert.equal(isEmpty({ csn: 3 }), false, 'a file carrying channel speeds is not called empty');
assert.equal(isEmpty({ gotSettings: true }), false, 'a file carrying settings is not called empty');

console.log('PASS a backup carrying only per-channel captions is not told there was nothing to import');
