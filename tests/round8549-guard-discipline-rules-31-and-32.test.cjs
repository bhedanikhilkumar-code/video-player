#!/usr/bin/env node
// Round 8549 (worker 4, from main): guard-discipline rules 31 and 32, both from the same hour of my own measuring.
//
// Rule 31: a control measured in its hidden state is not the control - #toTop is 44x44 with transform:scale(.88) while hidden,
// and 44 x 0.88 is the 38.7 I reported as an undersized tap target.
// Rule 32: measure by id, never by the first element that looks like one - the 30x26 "close" was a different element's dismiss,
// while #vpToastClose, whose CSS I had just read, was already 44.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');

// The numbering is a set, not a sequence: the page's sections are not in numeric order, and a rule number only has to be
// unique and gapless. Written against the highest number present, so adding a rule does not mean editing this guard.
const numbers = [...page.matchAll(/^## (\d+)\./gm)].map((m) => Number(m[1]));
const unique = [...new Set(numbers)].sort((a, b) => a - b);
const highest = unique[unique.length - 1];
assert.ok(highest >= 32, 'the page has at least 32 rules: ' + highest);
assert.deepEqual(unique, Array.from({ length: highest }, (_, i) => i + 1), 'no gap in the numbering: ' + numbers.join(','));
assert.equal(numbers.length, unique.length, 'and no number used twice: ' + numbers.join(','));

const section = (n) => {
  const start = page.indexOf('## ' + n + '. ');
  assert.ok(start > 0, 'rule ' + n + ' is on the page');
  const next = page.indexOf('\n## ', start + 1);
  return page.slice(start, next === -1 ? page.length : next);
};

const r31 = section(31);
assert.match(r31, /hidden state is not the control/, 'rule 31 states the general form');
assert.match(r31, /transform:scale\(\.88\)/, 'and names the mechanism, not just the symptom');
assert.match(r31, /44 times 0\.88 is 38\.7/, 'with the arithmetic that produced the false number');
assert.match(r31, /state a person meets it in|state a person uses/, 'and the instruction: measure it in the state a person meets');
assert.match(r31, /hidden state rather\s+than quietly reporting/, 'including what to do when the state is hard to reach');

const r32 = section(32);
assert.match(r32, /first element that looks like one/, 'rule 32 states the general form');
assert.match(r32, /#vpToastClose/, 'and names the element that was actually 44');
assert.match(r32, /first "✕" in the DOM|first .✕. in the DOM/, 'and the element that was measured instead');
assert.match(r32, /missing id is a failure/, 'the instruction: an absent id fails rather than falling back');
assert.match(r32, /returns a number/, 'and why it is worse than no selector: it answers');

console.log('round8549: guard-discipline rules 31 and 32 are on the page, with the hidden-state and wrong-element instances quoted');
