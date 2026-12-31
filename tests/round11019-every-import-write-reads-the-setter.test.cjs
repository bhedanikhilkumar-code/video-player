// Round 11019 (worker 11): every write the import makes asks what the setter said.
//
// The import writes each store through impSet3314 and reports a count of what it restored. Rounds 11301 and 11296 taught the
// ratings, the download history and the queue modes to read that answer; 11007, 11008 and 11014 taught the channel stores the
// same lesson on their own writers. This pin holds the whole import together: every impSet3314 call site outside its own
// definition has to be inside a condition or an assignment that reads the result, so a new store cannot be counted as restored
// over a write the device refused.
//
// Mutation check: write one store with a bare impSet3314(...) call and this goes red.
const assert = require('node:assert/strict');

const html = require('./page-source.cjs')();

const defAt = html.indexOf('function impSet3314(k, v) {');
assert.ok(defAt > 0, 'the import setter is where this test expects it');

let from = 0, sites = 0;
while (true) {
  const at = html.indexOf('impSet3314(', from);
  if (at < 0) break;
  from = at + 'impSet3314('.length;
  if (at === defAt + 'function '.length) continue; // the definition itself
  const before = html.slice(Math.max(0, at - 40), at);
  const reads = /(if \(|!|\&\&|\|\||=)\s*$/.test(before);
  sites++;
  assert.ok(reads, 'every import write reads what the setter said, and this one does not: ' + html.slice(at - 60, at + 80).replace(/\s+/g, ' ').trim());
}
assert.ok(sites >= 8, 'the import writes many stores, and this found ' + sites);
console.log('PASS every import write reads what the setter said (' + sites + ' sites)');
