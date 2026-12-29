// Round 13041 (w2, desk): the branch decides whether a commit happened, not the answer.
//
// w12's 13020 got a truthy errors array from createCommitOnBranch - a server-side error on a 20 MB mutation - while the commit
// was created anyway. land.py printed "the commit for the round did not happen, so nothing was merged" and threw away a
// verified commit; the same payload by curl at a quieter moment came back 200. So after a refusal the branch is read: a commit
// whose parent is the expected head is the round's commit, and the landing carries on from it. Only a branch still sitting on
// the expected head means nothing happened.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const call = (expr) => {
  const script = [
    'import importlib.util, json',
    'spec = importlib.util.spec_from_file_location("land_under_test", ' + JSON.stringify(LAND) + ')',
    'mod = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(mod)',
    'print(json.dumps(' + expr + '))',
  ].join('\n');
  const out = spawnSync('python3', ['-c', script], { encoding: 'utf8' });
  if (out.status !== 0) return { error: (out.stderr || '').trim().split('\n').slice(-2).join(' | ') };
  return { value: JSON.parse(out.stdout) };
};

// 1. the predicate: a commit on top of the expected head is the round's commit, whatever the answer said.
const sha = (c) => c.repeat(40);
const onTop = call('mod.recovered_commit_sha("' + sha('b') + '", "' + sha('a') + '", {"parents": [{"sha": "' + sha('a') + '"}]})');
assert.ok(!onTop.error, 'land.py has no recovered_commit_sha(): ' + onTop.error);
assert.equal(onTop.value, sha('b'), 'a commit whose parent is the expected head was not recognised as the round\'s commit');

assert.equal(call('mod.recovered_commit_sha("' + sha('a') + '", "' + sha('a') + '", {"parents": [{"sha": "' + sha('9') + '"}]})').value, null,
  'a branch still on the expected head was read as carrying a commit');
assert.equal(call('mod.recovered_commit_sha("' + sha('b') + '", "' + sha('a') + '", {"parents": [{"sha": "' + sha('9') + '"}]})').value, null,
  'a commit whose parent is not the expected head was taken as the round\'s');
assert.equal(call('mod.recovered_commit_sha(None, "' + sha('a') + '", {"parents": [{"sha": "' + sha('a') + '"}]})').value, null,
  'an unreadable branch was read as carrying a commit');

// 2. the wiring: the commit step reads the branch and the commit before it believes the answer.
const src = fs.readFileSync(LAND, 'utf8');
assert.ok(/git\/ref\/heads\//.test(src), 'the commit step never reads the branch ref, so a refused answer is still believed');
assert.ok(/recovered_commit_sha\(/.test(src), 'the commit step never asks recovered_commit_sha() whether the branch carries the commit');
assert.ok(!/if commit_refused\(res\):\s*\n\s*stop\(4,/.test(src), 'the commit step still stops on the answer without reading the branch');

console.log('PASS the branch decides whether a commit happened');
