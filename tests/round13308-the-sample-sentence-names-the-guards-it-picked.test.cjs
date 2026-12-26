#!/usr/bin/env node
// Round 13308 (downloader lane). The landing's guard-sample sentence said how many guards ran and never which. A lane reads that
// line to decide whether the guard that watches its file proved its landing, and the answer was a number: round 10776's
// over-budget guard was discovered by a finish that aborted on it, not by reading the gate. The two rules that decide what
// proves a landing - a guard whose own name mentions the touched file is never sampled away, and the rotation is ordered by the
// sha1 of each guard's path - were invisible for the same reason. The sentence names them now.
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

const ran = ['tests/round1001-a.test.cjs', 'tests/round1002-b.test.cjs', 'tests/round1003-c.test.cjs', 'tests/round1004-d.test.cjs', 'tests/round1005-e.test.cjs'];
const said = py('land.sample_sentence({"named": 40, "matched": 3, "sampled": 2, "ran": ' + JSON.stringify(ran) + ', "left": 35})');
for (const name of ran) {
  assert.ok(said.includes(name), 'the sentence names the guard it ran, ' + name + ': ' + said);
}
for (const part of [/40 guard\(s\) name a file/, /5 ran/, /3 whose own name mentions the file/, /2 from a sample ordered by the sha1/, /35 left to the nightly sweep/]) {
  assert.match(said, part, 'and keeps the count it always printed, ' + part + ': ' + said);
}
assert.match(said, /never sampled away/, 'the rule that decides what is kept is still on the line: ' + said);

// The all-ran branch names them too, and a set longer than the cap says how many more there were rather than trailing off.
const few = py('land.sample_sentence({"named": 2, "matched": 2, "sampled": 0, "ran": ["tests/round1-a.test.cjs", "tests/round2-b.test.cjs"], "left": 0})');
assert.match(few, /ALL of them ran/, 'every guard that names the file ran, and it says so: ' + few);
assert.ok(few.includes('tests/round1-a.test.cjs') && few.includes('tests/round2-b.test.cjs'), 'and names both: ' + few);
assert.match(few, /Ran: tests\/round1-a\.test\.cjs, tests\/round2-b\.test\.cjs$/, 'with no "more" when there is nothing more: ' + few);

const many = [];
for (let i = 0; i < 30; i++) many.push('tests/round9' + String(i).padStart(2, '0') + '-x.test.cjs');
const capped = py('land.sample_sentence({"named": 90, "matched": 0, "sampled": 30, "ran": ' + JSON.stringify(many) + ', "left": 60})');
assert.match(capped, /and 6 more/, 'a set past the cap says how many it did not name: ' + capped);
assert.ok(!capped.includes('tests/round929-x.test.cjs'), 'and does not name the ones it counted instead: ' + capped);

const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(source, /_ran_names\(ran_names, 24\)/, 'the sampled branch prints the names');
assert.match(source, /_ran_names\(ran_names, 12\)/, 'and so does the all-ran branch');

console.log('round13308: the guard-sample sentence names the guards it picked, keeps every count, and says how many it left unnamed');
