// Round 13580 (w4): a landing that commits less than its module declares is a failed landing, not a merge.
//
// Two landings reported merges that did not carry their change: 13515 carried 2 files where its module declared 13 bodies, and
// 13569 dropped the same two again - scripts/ci-regressions.py and .github/workflows/ci.yml. The commit is built from the
// manifest, and a prep that prints its own files line replaces the manifest, so the manifest was the thing that was short and
// the post-commit check compared the commit to that same short list.
//
// This drives the comparison that closes it, against the module's own declarations: a module declaring three paths, a manifest
// carrying one, and the two the commit would have lost named. The accept case is the same three declared and all three carried,
// which must come back empty - a check that always finds something is not a check.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = '/tmp/vp-filecheck-' + process.pid;
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
const mod = path.join(tmp, 'patch-1.py');
fs.writeFileSync(mod, [
  'WHOLEFILE_0 = "scripts/ci-regressions.py 1111111 2222222"',
  'BASEFILE_1 = ".github/workflows/ci.yml 3333333"',
  'BASEFILE_2 = "rounds/NUMBERS.md 4444444"',
  '',
].join('\n'));

const probe = `
import importlib.util, json, os
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
declared = m.module_declared_paths([${JSON.stringify(mod)}], '/')
out = {
    'declared': declared,
    'short': m.declared_but_not_carried(declared, ['rounds/NUMBERS.md'], []),
    'all': m.declared_but_not_carried(declared, declared, []),
    'deleted': m.declared_but_not_carried(declared, ['rounds/NUMBERS.md'], ['scripts/ci-regressions.py',
                                                                           '.github/workflows/ci.yml']),
    'said': m.declared_missing_sentence(['scripts/ci-regressions.py', '.github/workflows/ci.yml'],
                                        [${JSON.stringify(mod)}], 'the commit abc1234'),
    'round': m.round_number_of(['scripts/patch-13578.py']),
    'subject_ok': m.subject_names_round('Round 13578 (w4): a landing refuses to start on a starved box', '13578'),
    'subject_wrong': m.subject_names_round('Round 13570 (w4): a shared script runs every cheap namer', '13578'),
    'subject_said': m.subject_mismatch_sentence('Round 13570 (w4): a shared script runs every cheap namer', '13578',
                                                ['scripts/patch-13578.py']),
}
print('PROBE' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
assert.equal(run.status, 0, 'the probe failed: ' + (run.stderr || '').slice(0, 900));
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + (run.stdout || '').slice(0, 400) + (run.stderr || '').slice(0, 400));
const out = JSON.parse(line.slice(5));

// 1. The module's own declarations are read, in order, and WHOLEFILE and BASEFILE both count.
assert.deepEqual(out.declared, ['scripts/ci-regressions.py', '.github/workflows/ci.yml', 'rounds/NUMBERS.md'],
  'the module declares three paths: ' + JSON.stringify(out.declared));

// 2. A manifest that carries one of them leaves the other two missing, by name.
assert.deepEqual(out.short, ['scripts/ci-regressions.py', '.github/workflows/ci.yml'],
  'the two paths 13515 and 13569 lost are named: ' + JSON.stringify(out.short));

// 3. The accept case: everything declared and everything carried is nothing missing.
assert.deepEqual(out.all, [], 'a manifest that carries the whole module is not refused: ' + JSON.stringify(out.all));

// 4. A path the round deletes is not missing - a deletion is not an addition.
assert.deepEqual(out.deleted, [], 'a declared path the round deletes is accounted for: ' + JSON.stringify(out.deleted));

// 4b. The message names the round the module belongs to - the check my own 13578 needed.
assert.equal(out.round, '13578', 'the round number is read from the module name: ' + out.round);
assert.equal(out.subject_ok, true, 'a subject that names the round passes');
assert.equal(out.subject_wrong, false, 'a subject naming another round does not: 13578 carried the starve preflight under the '
  + 'readers round\'s title');
assert.match(out.subject_said, /does not name round 13578/, 'and the refusal says which round the module belongs to: '
  + out.subject_said);

// 5. The refusal names the module, the count and every missing path.
assert.match(out.said, /does not carry 2 file\(s\) the patch module/, 'the sentence counts them: ' + out.said);
assert.match(out.said, /scripts\/ci-regressions\.py, \.github\/workflows\/ci\.yml/, 'and names each one: ' + out.said);
assert.match(out.said, /Nothing was committed/, 'and says nothing was committed: ' + out.said);

fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS a module that declares more than the commit carries refuses, and names every path it lost');
