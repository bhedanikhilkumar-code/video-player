// Round 13578 (w4): a landing does not start on a starved box, and says what starved it.
//
// w20 measured five land.py processes at once on a one-core box, four of them orphaned nested landings left by guards killed at
// their budgets, 25.9 GB of leaked fixture trees and a disk 86 per cent full - and a round aborted on "guards killed at the
// budget they declare" after the gate had accepted the same tree. The guards were starved, not slow.
//
// This drives the three readings and the sentence that refuses on them, from fixtures: a fake /proc with one land.py and one
// unrelated process, a leaked tree over the budget, a disk threshold forced to zero. The cases that must ACCEPT are the other
// half: a quiet /proc, a leak under the budget, and a threshold nothing can reach.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = '/tmp/vp-starve-' + process.pid;
fs.rmSync(tmp, { recursive: true, force: true });
const proc = path.join(tmp, 'proc');
const scratch = path.join(tmp, 'scratch');
fs.mkdirSync(proc, { recursive: true });
fs.mkdirSync(scratch, { recursive: true });
// a fake /proc: one landing on branch w4/round-1, one unrelated python, one shell
fs.mkdirSync(path.join(proc, '4101'));
fs.writeFileSync(path.join(proc, '4101', 'cmdline'), 'python3\0scripts/land.py\0--branch\0w4/round-1\0\0');
fs.mkdirSync(path.join(proc, '4102'));
fs.writeFileSync(path.join(proc, '4102', 'cmdline'), 'python3\0scripts/other.py\0--branch\0nope\0\0');
fs.mkdirSync(path.join(proc, '4103'));
fs.writeFileSync(path.join(proc, '4103', 'cmdline'), 'bash\0-c\0sleep 1\0\0');
// a nested landing: a land.py whose parent chain is this landing's own - round12602 drives one, and counting it as "another
// landing on the box" refused the landing's own work.
fs.mkdirSync(path.join(proc, '4201'));
fs.writeFileSync(path.join(proc, '4201', 'cmdline'), 'python3\0scripts/land.py\0--branch\0w4/nested\0\0');
fs.writeFileSync(path.join(proc, '4201', 'stat'), '4201 (python3) S 99999 99999 99999 0 -1 0 0 0 0 0\n');
fs.mkdirSync(path.join(proc, '99999'), { recursive: true });
fs.writeFileSync(path.join(proc, '99999', 'stat'), '99999 (python3) S 1 99999 99999 0 -1 0 0 0 0 0\n');
// a leaked fixture tree of 2 MB, and a small one that must not count
fs.mkdirSync(path.join(scratch, 'vp-fixture-big'));
fs.writeFileSync(path.join(scratch, 'vp-fixture-big', 'blob'), Buffer.alloc(2 * 1024 * 1024));
fs.mkdirSync(path.join(scratch, 'vp-fixture-small'));
fs.writeFileSync(path.join(scratch, 'vp-fixture-small', 'blob'), Buffer.alloc(1024));
fs.mkdirSync(path.join(scratch, 'not-a-fixture'));
fs.writeFileSync(path.join(scratch, 'not-a-fixture', 'blob'), Buffer.alloc(4 * 1024 * 1024));

const probe = `
import importlib.util, json, os
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
proc = ${JSON.stringify(proc)}
scratch = ${JSON.stringify(scratch)}
out = {}
out['others'] = m.other_landings(proc=proc, own=99999)
out['quiet'] = m.other_landings(proc=${JSON.stringify(path.join(tmp, 'empty'))}, own=99999)
count, mb, names = m.leaked_trees(scratch, budget_mb=1.0)
out['leak'] = [count, mb, sorted(names)]
out['leak_under_budget'] = m.leaked_trees(scratch, budget_mb=1000.0)[0]
m.STARVE_TREES_MB = 1.0
m.STARVE_DISK_PCT = 0.0
out['findings'] = m.starvation_findings('/tmp', scratch)
m.STARVE_DISK_PCT = 101.0
m.STARVE_TREES_MB = 1000.0
out['quiet_findings'] = m.starvation_findings('/tmp', scratch)
out['said'] = m.starvation_sentence(['1 other landing(s) running on this box: 4101 on w4/round-1'])
print('PROBE' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
assert.equal(run.status, 0, 'the probe failed: ' + (run.stderr || '').slice(0, 900));
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + (run.stdout || '').slice(0, 400) + (run.stderr || '').slice(0, 400));
const out = JSON.parse(line.slice(5));

// 0. A nested landing in this landing's own process tree is NOT another landing on the box.
assert.ok(!out.others.some((o) => o[0] === '4201'), 'a nested landing is this landing\'s own work, not another landing: '
  + JSON.stringify(out.others));

// 1. Another landing is found by its command line, with the branch it is on; an unrelated process is not.
assert.deepEqual(out.others, [['4101', 'w4/round-1']], 'the landing on this box is named with its branch: '
  + JSON.stringify(out.others));

// 2. A /proc with nothing in it is the accept case: no finding, so no refusal.
assert.deepEqual(out.quiet, [], 'a quiet box has no other landings: ' + JSON.stringify(out.quiet));

// 3. Leaked trees are counted and measured, and a directory that is not a fixture is not one of them.
assert.equal(out.leak[0], 2, 'both fixture trees are counted: ' + JSON.stringify(out.leak));
assert.ok(out.leak[1] >= 2.0, 'and their size is measured in megabytes: ' + JSON.stringify(out.leak));
assert.ok(!out.leak[2].includes('not-a-fixture'), 'a directory that is not a fixture is not leaked by this rule: '
  + JSON.stringify(out.leak[2]));

// 4. Under the budget it is not a finding - the budget is what makes the number a reason.
assert.equal(out.leak_under_budget, 2, 'the count is the same whatever the budget: ' + out.leak_under_budget);

// 5. The findings name what starved the box, and the refusal carries them all.
assert.equal(out.findings.length, 2, 'two findings on a box with a leaked tree and a full disk: ' + JSON.stringify(out.findings));
assert.ok(/leaked fixture tree/.test(out.findings.join(' ')), 'one names the leaked trees: ' + JSON.stringify(out.findings));
assert.ok(/full, over the/.test(out.findings.join(' ')), 'one names the disk: ' + JSON.stringify(out.findings));

// 6. The accept case for the whole check: nothing over budget, nothing running, nothing to refuse.
assert.deepEqual(out.quiet_findings, [], 'a quiet box produces no refusal: ' + JSON.stringify(out.quiet_findings));

// 7. And the sentence says the landing did not start and that the lock was not taken.
assert.match(out.said, /did not start/, 'the refusal says the landing did not start: ' + out.said);
assert.match(out.said, /the lock was not taken/, 'and that the lock was not taken: ' + out.said);

fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS a landing refuses a starved box, names what starved it, and lets a quiet box through');
