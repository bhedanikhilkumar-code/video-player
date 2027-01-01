#!/usr/bin/env node
// Round 8517 (worker 4). The guard page says a round number is a label, not an identifier, and says why with the
// collision counts that were actually measured. A rule that exists but loses its reason gets trimmed back later.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const doc = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');

// The rule is present, numbered 26, and carries the shape of a citation.
assert.match(doc, /\n## 26\. A round number is not a unique handle\n/, 'rule 26 is on the guard page');
assert.match(doc, /merge sha/, 'and says what to cite instead');
assert.match(doc, /Round 1001/, 'with the collision it was measured on, not an assertion of good practice');

// Numbering is a set with no hole and no repeat: a gap invites a duplicate number, which is the thing the rule is
// about. Order is not asserted - rules 16 and 17 already sit between 9 and 10 on this page, and renumbering other
// lanes' rules to tidy that would be a diff nobody asked for.
const numbers = [...doc.matchAll(/\n## (\d+)\. /g)].map((m) => Number(m[1]));
assert.ok(numbers.length > 20, 'the page still has its rules');
assert.deepEqual([...numbers].sort((a, b) => a - b), numbers.map((_, i) => i + 1), 'rules are 1..n with no gap and no repeat');

console.log('round8517: a round number is a label, and the page numbers have no gap and no repeat');
