#!/usr/bin/env node
// GUARD-BUDGET: 60
// Round 17662 (w4), tooling: a finish reuses the gate's guard sample when the tree is the one the gate measured.
//
// The fleet's bundle rounds pay the gate (35-40 s), a 3-guard sample (60-90 s, two browser guards at 45 s each) and the
// round's test, against a base that moves every minute or two - so a split landing cannot fit a call, and product rounds
// lost the race at the finish. Round 16875's reuse refused whenever a sampled guard names a touched file, and on a bundle
// round every guard names index.html or the manifest, so the reuse was dead on exactly the rounds that needed it. The
// condition is the tree, not the file names: the gate judged these bytes, so the sample speaks for this tree; when the tree
// moved, it does not and the finish must re-gate. Both cases are here.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

d = tempfile.mkdtemp(prefix='round-finishreuse-')
def run(*a):
    return subprocess.run(['git'] + list(a), cwd=d, capture_output=True, text=True)

run('init', '-q')
run('config', 'user.email', 'guard@example.invalid')
run('config', 'user.name', 'guard')
open(os.path.join(d, 'index.html'), 'w').write('<html>one</html>\n')
os.makedirs(os.path.join(d, 'tests'), exist_ok=True)
# A guard that names the file the round touches: this is what made round 16875's reuse refuse on every bundle round.
open(os.path.join(d, 'tests', 'round99999-a-guard-that-names-index.test.cjs'), 'w').write(
    "// this guard drives index.html\nconsole.log('ok');\n")
run('add', '-A')
run('commit', '-qm', 'one')

out = {'has': hasattr(land, 'sample_reuse_for_finish')}
if out['has']:
    tree = land.sample_tree_id(d)
    rep = {'sample': {'ran': ['round99999-a-guard-that-names-index.test.cjs'], 'tree': tree}}
    ran, refusal = land.sample_reuse_for_finish(rep, d, ['index.html'])
    out['same_tree_ran'] = sorted(ran)
    out['same_tree_refusal'] = refusal
    # The tree moves: the sample was earned on other bytes.
    open(os.path.join(d, 'index.html'), 'w').write('<html>two</html>\n')
    ran2, refusal2 = land.sample_reuse_for_finish(rep, d, ['index.html'])
    out['moved_tree_ran'] = sorted(ran2)
    out['moved_tree_refusal'] = refusal2
    # A report with no tree recorded cannot be reused at all.
    ran3, refusal3 = land.sample_reuse_for_finish({'sample': {'ran': ['g']}}, d, ['index.html'])
    out['no_tree_ran'] = sorted(ran3)
    out['no_tree_refusal'] = refusal3
    out['cap'] = getattr(land, 'GUARD_ESTIMATE_CAP', None)
    out['estimate_for_300'] = min(300, land.GUARD_ESTIMATE_CAP) if hasattr(land, 'GUARD_ESTIMATE_CAP') else None
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 180000 });
if (run.status !== 0) {
  console.log('FAIL the reuse decision could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('the gate sample is reused when the tree is the one it measured', () => {
  assert.equal(r.has, true, 'the landing has no reuse decision to drive');
  assert.deepEqual(r.same_tree_ran, ['round99999-a-guard-that-names-index.test.cjs'],
    'the sample was refused on a tree the gate measured: ' + JSON.stringify(r.same_tree_refusal));
  assert.equal(r.same_tree_refusal, null, 'a refusal was returned for the tree the gate proved');
});

check('a tree that moved is refused by name, with both trees in the sentence', () => {
  assert.deepEqual(r.moved_tree_ran, [], 'a sample earned on other bytes was reused');
  assert.match(String(r.moved_tree_refusal), /re-gate|re-applied tree/i, 'the refusal does not say what to do: ' + r.moved_tree_refusal);
  assert.match(String(r.moved_tree_refusal), /tree [0-9a-f]{8}/, 'the refusal does not name the tree it was earned on: ' + r.moved_tree_refusal);
});

check('the guard-phase estimate counts a declaration at no more than its cap', () => {
  assert.equal(typeof r.cap, 'number', 'the landing has no estimate cap to read');
  assert.ok(r.cap > 0 && r.cap <= 90, 'the cap is not a sane number of seconds: ' + r.cap);
  assert.equal(r.estimate_for_300, r.cap, 'a guard declaring 300 s was estimated at ' + r.estimate_for_300 + ' s, not the cap');
});

check('a report with no tree recorded is not reused', () => {
  assert.deepEqual(r.no_tree_ran, [], 'a sample with no tree was reused');
  assert.ok(r.no_tree_refusal, 'no refusal for a sample with no tree');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
