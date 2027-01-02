#!/usr/bin/env node
// Round 13812 (w4): the version check accepts the number this landing allocated and wrote, even when the base moved under it,
// and, since 14580, writes over a version it did not choose rather than refusing it.
//
// GUARD-BUDGET: 25
// The cases drive check_version_step itself against a real git tree, so the red on the base is the refusal w9 met at 04:35 and
// not a missing symbol. The collision case stubs the tag read, because what it proves is the decision, not git.
const assert = require('assert'), path = require('path'), { spawnSync } = require('child_process');

// The tree this guard measures is the tree it lives in, unless one is named (see 13809's abort at 05:16).
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));

const HARNESS = String.raw`
import contextlib, importlib.util, io, json, os, subprocess, sys, tempfile
ROOT = sys.argv[1]
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

tmp = tempfile.mkdtemp()
def git(*a):
    subprocess.run(['git'] + list(a), cwd=tmp, check=True, capture_output=True)
git('init', '-q')
git('config', 'user.email', 'guard@example.invalid')
git('config', 'user.name', 'guard')
open(os.path.join(tmp, 'package.json'), 'w').write('{\n  "version": "64.1.0"\n}\n')
git('add', 'package.json')
git('commit', '-q', '-m', 'base')
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=tmp, capture_output=True, text=True).stdout.strip()

def tree_version(v):
    open(os.path.join(tmp, 'package.json'), 'w').write('{\n  "version": "%s"\n}\n' % v)

land._DECLARES_VERSION = True
land._TOOLING = False
land._FILES = ['index.html']

out = {}
def drive(name, version, allocated, tags=()):
    tree_version(version)
    land._CLAIMED_VERSION = allocated
    land.tags_on_origin = lambda root: set(tags)
    buf = io.StringIO()
    code, ret = 0, None
    with contextlib.redirect_stdout(buf):
        try:
            ret = land.check_version_step(tmp, base)
        except SystemExit as e:
            code = e.code if isinstance(e.code, int) else 1
    out[name] = {'code': code, 'ret': ret, 'text': buf.getvalue()}

drive('allocated_and_moved', '64.3.0', 'v64.3')
drive('not_allocated', '64.3.0', 'v64.2')
drive('no_allocation', '64.3.0', None)
drive('allocated_then_tagged', '64.3.0', 'v64.3', tags=('v64.3',))
drive('old_rule_still_accepts', '64.2.0', None)
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-c', HARNESS, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 90000 });
if (run.status !== 0) {
  console.log('FAIL the version check could not be driven at all :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a tree carrying the version this landing allocated is accepted when its base has moved', () => {
  assert.equal(r.allocated_and_moved.code, 0, 'it refused the version this landing allocated: ' + r.allocated_and_moved.text.trim().split('\n').slice(-2).join(' '));
  assert.equal(r.allocated_and_moved.ret, '64.3.0', 'it did not return the tree version: ' + r.allocated_and_moved.ret);
  assert.match(r.allocated_and_moved.text, /the version this landing allocated/, 'the log does not say which number it took: ' + r.allocated_and_moved.text);
});

// Round 14580 made the landing write the number itself, so a tree that carries one it did not allocate is overwritten
// rather than refused. Measured on the tip: code 0, and the log says "The landing writes that number itself: a prep does not
// have to carry it". The guard keeps what it was really protecting - that the landing decides the number and says so -
// instead of the refusal that used to carry it.
check('a tree carrying a version the landing did not allocate is written over by the landing', () => {
  assert.equal(r.not_allocated.code, 0, 'it refused a tree version the landing writes itself: ' + r.not_allocated.text);
  assert.match(r.not_allocated.text, /The landing writes that number itself/, 'the log does not say who writes the number: ' + r.not_allocated.text);
});

check('a tree carrying a version with no allocation at all is written over too', () => {
  assert.equal(r.no_allocation.code, 0, 'it refused a hand-written version it would overwrite: ' + r.no_allocation.text);
  assert.match(r.no_allocation.text, /The landing writes that number itself/, 'the log does not say who writes the number: ' + r.no_allocation.text);
});

check('an allocated version that has since been tagged refuses, and names the tag', () => {
  assert.notEqual(r.allocated_then_tagged.code, 0, 'it accepted a version whose tag is already on origin');
  assert.match(r.allocated_then_tagged.text, /v64\.3/, 'the refusal does not name the tag that collided: ' + r.allocated_then_tagged.text);
});

check('the base rule still accepts one step above the base when nothing was allocated', () => {
  assert.equal(r.old_rule_still_accepts.code, 0, 'the old rule no longer accepts a correct version: ' + r.old_rule_still_accepts.text);
  assert.equal(r.old_rule_still_accepts.ret, '64.2.0', 'it did not return the tree version: ' + r.old_rule_still_accepts.ret);
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
