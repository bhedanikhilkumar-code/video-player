#!/usr/bin/env node
// Round 8556 (worker 4, from main). 1,643 node guards name tests/page-source.cjs, because they require it to read the page. The
// guard stage cannot run them inside a lane's 118 s wall, so round 8552 landed with --no-guards - and "cannot finish, so run with
// the guards off" is the shape that ends with the guards off permanently.
//
// The selection is now the union main asked for, and it answers the two questions a lane actually has. Every guard whose own
// name mentions the file runs and is never sampled away, because a guard that names the thing it watches is the one most likely
// to care. The rest is filled up to a limit by the sha1 of each guard's own path, so the same file always brings the same sample
// and two landings on the same file prove the same things. And the landing prints all five numbers.
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

assert.equal(py('land.names_the_file("tests/round8552-page-source-refuses-a-partial-page.test.cjs", "tests/page-source.cjs")'), true,
  'a guard whose name carries the file stem names it');
assert.equal(py('land.names_the_file("tests/round1000-sort-keys-finder-words.test.cjs", "tests/page-source.cjs")'), false,
  'and one that does not, does not');

const build = '[(str(i), "tests/x%03d.test.cjs" % i, "") for i in range(60)]';
const out = py('[list(x[1] for x in land.sample_guards(' + build + ', ["tests/page-source.cjs"], limit=10)[0]),'
  + ' len(land.sample_guards(' + build + ', ["tests/page-source.cjs"], limit=10)[1]),'
  + ' len(land.sample_guards(' + build + ', ["tests/page-source.cjs"], limit=10)[2]),'
  + ' len(land.sample_guards(' + build + ', ["tests/page-source.cjs"], limit=10)[3]),'
  + ' list(x[1] for x in land.sample_guards(' + build + ', ["tests/page-source.cjs"], limit=10)[0])]');
const [chosen, matched, sampled, left, again] = out;
assert.equal(chosen.length, 10, 'the sample is the size the limit asks for: ' + chosen.length);
assert.equal(matched, 0, 'no guard here names the file, so none is name-matched');
assert.equal(sampled, 10, 'all ten came from the hash sample');
assert.equal(left, 50, 'and fifty are left to the nightly: ' + left);
assert.deepEqual(chosen, again, 'the same input gives the same sample, so two landings prove the same things');

const matchedCase = py('[len(land.sample_guards([("a", "tests/page-source-one.test.cjs", ""), ("b", "tests/other.test.cjs", "")], ["tests/page-source.cjs"], limit=1)[0]),'
  + ' land.sample_guards([("a", "tests/page-source-one.test.cjs", ""), ("b", "tests/other.test.cjs", "")], ["tests/page-source.cjs"], limit=1)[0][0][1]]');
assert.deepEqual(matchedCase, [1, 'tests/page-source-one.test.cjs'], 'the name-matched guard runs even at a limit of one');

const said = py('land.sample_sentence({"named": 1643, "matched": 7, "sampled": 17, "ran": ["a"] * 24, "left": 1619})');
for (const part of [/1643 guard\(s\) name a file/, /24 ran/, /7 whose own name mentions the file/, /17 from a sample ordered by the sha1/, /1619 left to the nightly sweep/]) {
  assert.match(said, part, 'the sentence says ' + part + ': ' + said);
}
// Round 11104, from main: the sampler's decision to run everything is printed rather than left silent - a tool that
// escalates from 24 guards to the whole tree has taken a decision a person wants to see, and this pinned the `null`
// from before that. The claim is that the sentence says what it did, so it is asserted on the words now.
const allRan = py('land.sample_sentence({"named": 3, "matched": 3, "sampled": 0, "ran": ["a", "b", "c"], "left": 0})');
assert.match(allRan, /ALL of them ran/, 'and says so when every guard that names the file ran: ' + allRan);
assert.match(allRan, /nothing was left to the nightly sweep/, 'naming what it did not hand to the nightly: ' + allRan);

const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(source, /guards_naming\(root, list\(args\.files\) \+ list\(args\.delete\), env=env, report=sample\)/,
  'the landing passes a report so the sample can be printed');
assert.match(source, /said = sample_sentence\(sample\)/, 'and prints it');
const smoke = spawnSync('python3', ['scripts/land.py', '--branch', 'x'], { cwd: root, encoding: 'utf8', timeout: 60000,
  env: { ...process.env, VP_LAND_REEXEC: '1' } });
assert.equal(smoke.status, 2, 'the landing still refuses an incomplete call: ' + (smoke.stdout || '') + (smoke.stderr || ''));

console.log('round8556: a file many guards read runs the guards that name it, then a deterministic sample, and the landing says all five numbers');
