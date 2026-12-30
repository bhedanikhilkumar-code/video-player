#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 13985 (w4), tooling: guard_env hands git a contiguous GIT_CONFIG_*, and a base-fails verdict keeps the guard's whole output.
//
// w3's find: a caller env whose GIT_CONFIG_COUNT was larger than its pairs made every guard that shells git die on its first call -
// "missing config key GIT_CONFIG_KEY_1" - on the base as well as the tree, so the guard was waived as inherited. This drives guard_env
// with that exact env and then runs real git under what it produced, and it asks failure_line where the guard's whole output went.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def cfg(env):
    return {k: v for k, v in env.items() if k.startswith('GIT_CONFIG')}

out = {}
gap = {'GIT_CONFIG_COUNT': '2', 'GIT_CONFIG_KEY_0': 'gc.auto', 'GIT_CONFIG_VALUE_0': '0'}
out['gap'] = cfg(land.guard_env(gap))
out['bare'] = cfg(land.guard_env({'PATH': os.environ.get('PATH', '')}))
past = {'GIT_CONFIG_COUNT': '1', 'GIT_CONFIG_KEY_0': 'gc.auto', 'GIT_CONFIG_VALUE_0': '0',
        'GIT_CONFIG_KEY_1': 'core.autocrlf', 'GIT_CONFIG_VALUE_1': 'false'}
out['past'] = cfg(land.guard_env(past))

d = tempfile.mkdtemp(prefix='round-guard-env-')
subprocess.run(['git', 'init', '-q'], cwd=d, capture_output=True, text=True)
out['tree_run'] = subprocess.run(['git', 'config', '--get', 'gc.auto'], cwd=d, capture_output=True, text=True,
                                 env=dict(os.environ, **cfg(land.guard_env(gap)))).returncode
out['base_run'] = subprocess.run(['git', 'config', '--get', 'gc.auto'], cwd=d, capture_output=True, text=True,
                                 env=dict(os.environ, **gap))
out['base_run'] = [out['base_run'].returncode, (out['base_run'].stderr or '').strip().splitlines()[-1:] or ['']]
subprocess.run(['rm', '-rf', d])

class Done:
    def __init__(self, out_, err_):
        self.stdout, self.stderr = out_, err_

said = land.failure_line(Done('PASS a thing\n' * 3 + 'AssertionError: the card lists the newest first\n', 'Node.js v22.23.5\n'))
out['said'] = said
out['kept'] = None
if 'full output:' in said:
    p = said.split('full output:')[1].strip().rstrip(')')
    out['kept'] = [os.path.exists(p), open(p, encoding='utf-8').read()[:200] if os.path.exists(p) else '']
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 90000 });
if (run.status !== 0) {
  console.log('FAIL guard_env could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a caller whose count is ahead of its pairs gets a contiguous env', () => {
  assert.equal(r.gap.GIT_CONFIG_COUNT, '2', 'the count is ' + r.gap.GIT_CONFIG_COUNT);
  assert.equal(r.gap.GIT_CONFIG_KEY_0, 'gc.auto', 'pair 0 was not kept');
  assert.equal(r.gap.GIT_CONFIG_KEY_1, 'gc.auto', 'pair 1 is ' + JSON.stringify(r.gap.GIT_CONFIG_KEY_1));
  assert.equal(r.gap.GIT_CONFIG_VALUE_1, '0', 'pair 1 has no value');
  assert.ok(!('GIT_CONFIG_KEY_2' in r.gap), 'a third pair was written');
});

check('real git runs under the env the landing hands it', () => {
  assert.equal(r.tree_run, 0, 'git exited ' + r.tree_run + ' under the landing\'s env');
  assert.notEqual(r.base_run[0], 0, 'the caller env was fine, so nothing was proved');
  assert.match(String(r.base_run[1]), /missing config key|cannot parse|unable to parse/i, 'the caller env failed for another reason: ' + r.base_run[1]);
});

check('a caller with no pairs of its own gets exactly one', () => {
  assert.equal(r.bare.GIT_CONFIG_COUNT, '1', 'the count is ' + r.bare.GIT_CONFIG_COUNT);
  assert.equal(r.bare.GIT_CONFIG_KEY_0, 'gc.auto', 'the one pair is ' + JSON.stringify(r.bare.GIT_CONFIG_KEY_0));
});

check('pairs numbered past the count are kept, not dropped', () => {
  assert.equal(r.past.GIT_CONFIG_COUNT, '3', 'the count is ' + r.past.GIT_CONFIG_COUNT);
  assert.equal(r.past.GIT_CONFIG_KEY_1, 'core.autocrlf', 'the caller\'s second pair was lost');
  assert.equal(r.past.GIT_CONFIG_KEY_2, 'gc.auto', 'this one is not last');
});

check('a base-fails verdict keeps the guard\'s whole output in a file', () => {
  assert.match(r.said, /the card lists the newest first/, 'the line the guard printed is not in the sentence: ' + r.said);
  assert.match(r.said, /full output: \//, 'the sentence names no file: ' + r.said);
  assert.ok(r.kept && r.kept[0], 'the file it names is not there');
  assert.match(String(r.kept[1]), /AssertionError/, 'the file does not carry what the guard printed');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
