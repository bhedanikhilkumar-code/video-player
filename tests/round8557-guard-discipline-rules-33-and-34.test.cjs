#!/usr/bin/env node
// Round 8557 (worker 4, from main): guard-discipline rules 33 and 34, both from tonight.
//
// 33, from worker 6's restore-point panel: the import compared snapshot data only, so a pinned copy of a point already on the card
// was skipped as a duplicate and the card said "Nothing new in that file" while the file's only new thing was the protection. A
// claim about the whole file, a comparison about one field of it.
//
// 34, from my own two rotted assertions: the toast rule is a legitimate shape assertion because the shape is what the person
// gets; 8553's assertion about the exact form of the guard-stage call was not, and 8556 broke it while proving nothing.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');

const numbers = [...page.matchAll(/^## (\d+)\./gm)].map((m) => Number(m[1]));
const unique = [...new Set(numbers)].sort((a, b) => a - b);
const highest = unique[unique.length - 1];
assert.ok(highest >= 34, 'the page has rule 34: ' + highest);
assert.deepEqual(unique, Array.from({ length: highest }, (_, i) => i + 1), 'with no gap: ' + numbers.join(','));
assert.equal(numbers.length, unique.length, 'and no number twice: ' + numbers.join(','));

const section = (n) => {
  const start = page.indexOf('## ' + n + '. ');
  assert.ok(start > 0, 'rule ' + n + ' is on the page');
  const next = page.indexOf('\n## ', start + 1);
  return page.slice(start, next === -1 ? page.length : next);
};

const r33 = section(33);
assert.ok(r33.length > 600, 'rule 33 says enough to be worth a number: ' + r33.length);
assert.match(r33, /A duplicate check on one field makes every other field silent/, 'rule 33 states the general form');
assert.match(r33, /8836/, 'and names the round that produced it');
assert.match(r33, /Nothing new in that file/, 'and quotes the sentence that was false');
assert.match(r33, /compared snapshot data only/, 'and what the check actually compared');
assert.match(r33, /says which fields it compared/, 'the instruction is in the rule');
assert.match(r33, /reported rather than assumed unchanged/, 'including what to do outside the comparison');

const r34 = section(34);
assert.ok(r34.length > 600, 'rule 34 says enough to be worth a number: ' + r34.length);
assert.match(r34, /A shape assertion is a bet that the code stays written the way it is written now/, 'rule 34 states the general form');
assert.match(r34, /#vpToast/, 'and names the shape assertion that is legitimate');
assert.match(r34, /8553/, 'and the one that was not');
assert.match(r34, /shape is the requirement/, 'the instruction: bet only where the shape is the requirement');
assert.match(r34, /drive\s+the\s+behaviour instead/, 'and what to do when it is not');

console.log('round8557: rules 33 and 34 are on the page, with the false silence and the two shape assertions named');
