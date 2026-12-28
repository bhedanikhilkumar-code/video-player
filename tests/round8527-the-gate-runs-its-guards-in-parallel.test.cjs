#!/usr/bin/env node
// Round 8527 (worker 4, from worker 16's measurement). A bundle landing names up to 37 guards at about a second each,
// run one at a time: 37 s of a landing that had grown to about 130 s end to end against a 120 s shell wall. Six lanes
// lost landings inside that wall tonight and each one either re-rolled or handed its round over.
//
// The guards are separate processes that only read the tree, so they can run at once. This checks the two properties
// that matter: the classification is identical either way, and the wall time actually drops. It also checks the fake
// runner the other tests use still runs sequentially, because a test's runner is not required to be thread-safe.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
// Round 13467: the same room 13123 needed. guards_naming trims a sample to fit the call it is in, which is right for a landing
// and wrong for a guard measuring the sample itself - the red fixture was left out as "would not fit" and the assertion saw an
// empty failure list. The room is the fixture's.
const room = { ...process.env, VP_CALL_BUDGET: process.env.VP_CALL_BUDGET || '900' };
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys\nsys.path.insert(0, "scripts")\nimport land\nprint(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8', env: room }).trim().split('\n').pop());

const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-par-'));
fs.mkdirSync(path.join(tree, 'tests'));
for (const n of ['a', 'b', 'c', 'd']) {
  fs.writeFileSync(path.join(tree, 'tests', n + '-slow.test.cjs'),
    'const end = Date.now() + 400; while (Date.now() < end) {}\nconsole.log("index.html");\n');
}
fs.writeFileSync(path.join(tree, 'tests', 'e-red.test.cjs'), 'console.log("index.html");\nprocess.exit(2);\n');

const runGuards = (jobs) => {
  const started = Date.now();
  const out = py('land.guards_naming(' + JSON.stringify(tree) + ', ["index.html"], jobs=' + jobs + ')');
  return { out, ms: Date.now() - started };
};

const sequential = runGuards(1);
const parallel = runGuards(6);

assert.deepEqual([...parallel.out[0]].sort(), [...sequential.out[0]].sort(), 'the same guards pass either way');
assert.deepEqual([...parallel.out[1]].sort(), [...sequential.out[1]].sort(), 'the same guards are skipped either way');
assert.deepEqual([...parallel.out[2]].sort(), [...sequential.out[2]].sort(), 'and the same guards fail');
assert.equal(parallel.out[2].length, 1, 'the red fixture is caught: ' + JSON.stringify(parallel.out[2]));
assert.ok(parallel.ms < sequential.ms * 0.75,
  'and running six at once is materially faster: ' + parallel.ms + ' ms against ' + sequential.ms + ' ms sequential');

const fake = py('land.guards_naming(' + JSON.stringify(tree) + ', ["index.html"], runner=lambda p: __import__("subprocess").run(["node", p], capture_output=True))');
assert.equal(fake[2].length, 1, 'a fake runner still classifies the red guard');

fs.rmSync(tree, { recursive: true, force: true });
console.log('round8527: the gate runs the guards that name a touched file in parallel, and classifies them the same');
