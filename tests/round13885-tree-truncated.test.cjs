#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round 13885 (w4), tooling: a truncated tree listing is never read as a list of paths the commit does not carry.
//
// w9's 13877 was refused for 632 paths its commit carries: the recursive tree listing was truncated, the flag was never read, and a
// listing that stopped became a partial tree. This drives commit_tree_paths with the api faked, so the answer comes from the function:
// a truncated recursive listing is walked directory by directory and comes back complete, and a walk that is itself truncated refuses
// instead of answering.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));

const HARNESS = String.raw`
import importlib.util, io, json, os, sys, contextlib
ROOT = sys.argv[1]
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

ROOT_TREE = 'r' * 40
SUB_TREE = 's' * 40
RECURSIVE = [
    {'path': 'app.js', 'type': 'blob'},
    {'path': 'tests/one.test.cjs', 'type': 'blob'},          # the part the truncated listing DID reach
]

def drive(recursive_truncated, walk_truncated=False, entries=None):
    """commit_tree_paths with the api faked: the recursive call, then one call per directory."""
    calls = []
    def api(method, p, body=None, tok=None, quiet=False, **kw):
        calls.append(p)
        if '?recursive=1' in p:
            return {'sha': ROOT_TREE, 'truncated': recursive_truncated,
                    'tree': entries if entries is not None else RECURSIVE}
        if p.endswith('/git/trees/' + ROOT_TREE):
            if walk_truncated:
                return {'sha': ROOT_TREE, 'truncated': True, 'tree': RECURSIVE}
            return {'sha': ROOT_TREE, 'truncated': False, 'tree': [
                {'path': 'app.js', 'type': 'blob'},
                {'path': 'tests', 'type': 'tree', 'sha': SUB_TREE},
            ]}
        if p.endswith('/git/trees/' + SUB_TREE):
            return {'sha': SUB_TREE, 'truncated': False, 'tree': [
                {'path': 'one.test.cjs', 'type': 'blob'},
                {'path': 'round13877-big-round.test.cjs', 'type': 'blob'},   # the path the truncated listing never reached
            ]}
        raise AssertionError('unexpected api call: ' + p)
    land.api = api
    out = {'paths': None, 'stopped': None, 'calls': 0}
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            out['paths'] = land.commit_tree_paths(ROOT_TREE, 'tok')
    except SystemExit as e:
        out['stopped'] = {'code': e.code, 'said': buf.getvalue()}
    out['calls'] = len(calls)
    return out

whole = drive(False)
cut = drive(True)
cut_again = drive(True, walk_truncated=True)
print(json.dumps({'whole': whole, 'cut': cut, 'cut_again': cut_again}))
`;
const run = spawnSync('python3', ['-c', HARNESS, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the tree read could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').slice(-4).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a complete listing is answered as before', () => {
  assert.deepEqual(r.whole.paths.slice().sort(), ['app.js', 'tests/one.test.cjs'], 'the untruncated read changed: ' + JSON.stringify(r.whole.paths));
  assert.equal(r.whole.calls, 1, 'an untruncated listing took ' + r.whole.calls + ' calls, not one');
});

check('a truncated listing is walked and comes back complete, not short', () => {
  assert.ok(r.cut.paths, 'the truncated listing was answered from instead of walked: ' + JSON.stringify(r.cut.stopped));
  assert.deepEqual(r.cut.paths.slice().sort(), ['app.js', 'tests/one.test.cjs', 'tests/round13877-big-round.test.cjs'],
    'the walk did not reach every path: ' + JSON.stringify(r.cut.paths));
  assert.ok(r.cut.calls >= 3, 'the walk made ' + r.cut.calls + ' call(s), so it cannot have read a directory per request');
});

check('a walk that is itself truncated refuses, and never reports missing paths', () => {
  assert.ok(r.cut_again.stopped, 'a truncated walk answered from a listing that stopped: ' + JSON.stringify(r.cut_again.paths));
  assert.notEqual(r.cut_again.stopped.code, 0, 'the refusal exited 0');
  assert.match(r.cut_again.stopped.said, /truncated/, 'the refusal does not say the listing was truncated: ' + r.cut_again.stopped.said);
  assert.doesNotMatch(r.cut_again.stopped.said, /does not carry/, 'the refusal blames the commit for a listing that stopped');
});
if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
