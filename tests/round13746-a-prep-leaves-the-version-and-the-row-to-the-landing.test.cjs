// Round 13746 (w12), from main's fleet note: a prep must not write package.json's version, and it must not write the ledger
// row. Both are the landing's, and both fail the same way - the prep writes a value the landing then treats as a deliberate
// choice it must not override (the version), or it changes the tree after the gate has hashed it and the finish refuses with
// "the tree changed since the gate passed" (the row). 13722 hit both tonight: it lost a finish to "the version 61.1.0 this
// round carries is already published as v61.1" and another to the tree-changed refusal, and the prep that carries both bugs
// is on main, which is what makes it worth a guard rather than a fix.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'scripts');
// Round 13748 (w12), from main: every prep in the repo, not only this lane's. Thirteen of them wrote a version when this guard
// was written, across several lanes, and a rule that only holds in one lane is a rule the next lane writes around.
const preps = fs.readdirSync(dir).filter((f) => /^prep-.*\.py$/.test(f));
assert.ok(preps.length >= 50, 'every prep in scripts/ is checked, not a sample: ' + preps.length);

const offenders = [];
for (const f of preps) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  // a version the prep decides: any assignment into a version key
  if (/\[\s*['"]version['"]\s*\]\s*=/.test(src)) offenders.push(f + ': writes package.json\'s version');
  // a ledger row the prep writes: the ledger file opened for writing
  const ledgerWrite = /io\.open\([^)]*NUMBERS\.md[^)]*['"]w['"]/.test(src) || /open\([^)]*NUMBERS\.md[^)]*['"]w['"]/.test(src);
  if (ledgerWrite) offenders.push(f + ': writes rounds/NUMBERS.md');
}
assert.deepEqual(offenders, [], 'no prep writes the version or the row - the landing does both: ' + offenders.join('; '));

// and the three that carried the bug are the reason this guard exists, so they are named rather than left to the scan
for (const f of ['prep-13722.py', 'prep-13405.py', 'prep-13406.py', 'prep-13292.py', 'prep-13374.py']) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  assert.ok(!/package\.json version set/.test(src), f + ' no longer announces a version it set');
}

// the rule itself is written down where the next lane reads it
const note = fs.readFileSync(path.join(root, 'docs/lane-notes/launching.md'), 'utf8');
assert.match(note, /A prep does not write the version/, 'the lane note says a prep does not write the version');
assert.match(note, /it does not write the ledger row/, 'and that it does not write the ledger row');

console.log('PASS no prep writes the version or the ledger row, and the lane note says why');
