#!/usr/bin/env node
// GUARD-BUDGET: 25
// Round 13922 (w4), tooling: what a commit carries is read from its tree, not from the commits API's 300-entry file list.
//
// w9's 13877 was refused twice for 636 paths its commit carries: git diff names 936, the prep names 936, the module declares 936, the tree
// holds all of them - and the check read `commit_info['files']`, which GitHub caps at 300. 936 - 300 = 636, 932 - 300 = 632. This drives
// the fixture both ways: what the old source would compute, and what the tree says.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));

const HARNESS = String.raw`
import importlib.util, json, os, sys
ROOT = sys.argv[1]
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

TREE = 'f' * 40
FILES = ['tests/round%04d-a.test.cjs' % i for i in range(931)] + ['scripts/land.py', 'rounds/NUMBERS.md', 'package.json', 'index.html', 'app-1.abc.js']
CAP = FILES[:300]          # what the commits endpoint returns for a large commit
calls = []

def api(method, p, body=None, tok=None, quiet=False, **kw):
    calls.append(p)
    if '/git/trees/' in p:
        return {'sha': TREE, 'truncated': False, 'tree': [{'path': f, 'type': 'blob'} for f in FILES]}
    raise AssertionError('unexpected api call: ' + p)

land.api = api
commit_info = {'commit': {'tree': {'sha': TREE}}, 'files': [{'filename': f} for f in CAP]}

out = {'files': len(FILES), 'cap': len(CAP)}
# what the old source computed: the endpoint's list against the round's files
out['dropped_from_files_list'] = len(land.dropped_paths(FILES, [], set(CAP)))
fn = getattr(land, 'commit_carried_paths', None)
if fn is None:
    out['carried'] = None
    out['dropped_from_tree'] = None
else:
    carried = fn(commit_info, 'tok')
    out['carried'] = len(carried)
    out['dropped_from_tree'] = len(land.dropped_paths(FILES, [], carried))
out['calls'] = len(calls)
src = open(os.path.join(ROOT, 'scripts', 'land.py'), encoding='utf-8').read()
out['site_uses_tree'] = ('carried = set(_tree_paths)' in src) and ('_tree_paths = commit_carried_paths(commit_info, tok)' in src)
print(json.dumps(out))
`;
const run = spawnSync('python3', ['-c', HARNESS, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the check could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').slice(-4).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('the fixture reproduces the defect: a 936-path commit looks like it dropped 636', () => {
  assert.equal(r.files, 936, 'the fixture is not 936 paths');
  assert.equal(r.cap, 300, 'the fixture does not model the 300-entry cap');
  assert.equal(r.dropped_from_files_list, 636, 'the old source did not reproduce 936 - 300 = 636');
});

check('the commit tree carries every path the round was given', () => {
  assert.equal(r.carried, r.files, 'the tree read gave ' + r.carried + ' paths for a commit with ' + r.files);
  assert.equal(r.dropped_from_tree, 0, 'paths still look missing when the tree is read: ' + r.dropped_from_tree);
  assert.ok(r.calls >= 1, 'the tree was never read');
});

check('the landing check uses the tree, and the tree read is reused', () => {
  assert.equal(r.site_uses_tree, true, 'the carried check still reads the commits endpoint\'s file list');
});
if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
