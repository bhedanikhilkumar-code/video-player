#!/usr/bin/env node
// GUARD-BUDGET: 90
// Round 14134 (w4), tooling: the sample's allowance is a fact the tool computes, in every shape it can take.
//
// 13733's guard was written against an earlier sample_tree_refusal and had drifted into asserting sentences the code no longer
// prints - a flag named in a refusal that cannot offer it, an allowance given for an unknown file list, an allowed line phrased
// the other way round, and a probe that never passed the sample's file list so the allowed path could not run at all. This drives
// the function itself in a repository built for it, in the four shapes that matter, and then runs 13733's own guard.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');
const G13733 = path.join(ROOT, 'tests', 'round13733-a-sample-is-refused-for-a-tree-it-did-not-run-on.test.cjs');

const DRIVER = String.raw`
import contextlib, importlib.util, io, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

d = tempfile.mkdtemp(prefix='round-sampletree-')
def sh(*a):
    return subprocess.run(list(a), cwd=d, capture_output=True, text=True)

sh('git', 'init', '-q')
sh('git', 'config', 'user.email', 'g@example.invalid')
sh('git', 'config', 'user.name', 'g')
os.makedirs(os.path.join(d, 'tests'))
open(os.path.join(d, 'tests', 'round1-a-guard.test.cjs'), 'w').write('one\n')
sh('git', 'add', '-A'); sh('git', 'commit', '-qm', 'one')
t1 = sh('git', 'rev-parse', 'HEAD^{tree}').stdout.strip()
open(os.path.join(d, 'tests', 'round1-a-guard.test.cjs'), 'w').write('two\n')
sh('git', 'add', '-A'); sh('git', 'commit', '-qm', 'two')
t2 = sh('git', 'rev-parse', 'HEAD^{tree}').stdout.strip()

out = {}
def call(sample, now, ran, allow, files):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        r = land.sample_tree_refusal(d, sample, now, ran, allow, files=files)
    return {'refused': r, 'said': buf.getvalue().strip()}

# A. The moved file is a guard in the sample: the verdicts are stale whatever the lane says.
out['named'] = call(t1, t2, ['g'], True, ['tests/round1-a-guard.test.cjs'])
# B. The moved file is named by no guard in the sample: the allowance applies and the line says why.
out['unnamed'] = call(t1, t2, ['g'], True, ['tests/round9-other.test.cjs'])
# C. Hashes that name no trees: an unknown is not an allowance, even with the flag, and nothing is printed.
out['unknown'] = call('aaaa1111', 'bbbb2222', ['g'], True, ['tests/round9-other.test.cjs'])
# D. The same tree twice is not a moved tree.
out['same'] = call(t1, t1, ['g'], True, ['tests/round1-a-guard.test.cjs'])
sh('rm', '-rf', d)
print(json.dumps(out))
`;

const r = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 60000 });
let out;
try { out = JSON.parse((r.stdout || '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{')).pop()); } catch (e) {
  console.error('the driver printed no verdict:\n' + (r.stdout || '') + (r.stderr || ''));
  process.exit(1);
}
// A. named -> refused, and the refusal names the file that made it so.
assert.ok(out.named.refused, 'a moved guard in the sample was allowed');
assert.match(out.named.refused, /round1-a-guard\.test\.cjs/, 'the refusal does not name the guard whose verdicts are stale: ' + out.named.refused);
// B. unnamed -> allowed, and the line says the file set is the lane's assertion.
assert.equal(out.unnamed.refused, null, 'an allowance that applies was refused: ' + out.unnamed.refused);
assert.match(out.unnamed.said, /the files that differ are /, 'the allowed line names no files: ' + out.unnamed.said);
assert.match(out.unnamed.said, /no guard in the sample names any of them/, 'the allowed line does not say whose assertion the file set is: ' + out.unnamed.said);
// C. unknown -> refused with the reason, and no allowance line.
assert.ok(out.unknown.refused && /an unknown is not an allowance/.test(out.unknown.refused),
  'an unknown file list became an allowance: ' + out.unknown.refused);
assert.equal(out.unknown.said, '', 'the refused path printed an allowance line: ' + out.unknown.said);
// D. same tree -> allowed, silently.
assert.equal(out.same.refused, null, 'the same tree twice was refused: ' + out.same.refused);

// E. And 13733's own guard, which had drifted into asserting sentences the code no longer prints.
const e = spawnSync('node', [G13733], { cwd: ROOT, encoding: 'utf8', timeout: 90000 });
assert.equal(e.error && e.error.code, undefined, '13733s guard did not finish inside 90 s');
assert.equal(e.status, 0, '13733s guard fails: ' + ((e.stdout || '') + (e.stderr || '')).slice(-500));

console.log('PASS a moved guard in the sample is refused and named');
console.log('PASS an allowance that applies is given, and says whose assertion the file set is');
console.log('PASS an unknown file list is not an allowance, even with the flag');
console.log('PASS 13733s own guard passes against the behaviour the code has');
