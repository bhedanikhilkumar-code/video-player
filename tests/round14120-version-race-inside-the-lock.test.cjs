#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 14120 (w4), tooling: a version the base already carries is stepped past inside the lock, so the round still lands.
//
// w12's three attempts tonight, and w13's find on 14099's base: the version is derived at --number, the lock wait is 20-90 s, and
// the write inside the lock compared the claimed version against the tree alone. When the base's package.json already carried it,
// the write changed nothing, the module declared nothing for package.json, and the landing aborted on a declaration it never made.
//
// This drives put_version_in_tree - the write the landing does inside the lock - on real git repositories: the base's file carries
// the claimed version, and the landing must move to the next free one and write it. The ACCEPT case is a base below the claim,
// which must be written as claimed rather than pushed further.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)

def repo(version):
    d = tempfile.mkdtemp(prefix='round-verrace-')
    sh('git', 'init', '-q', d)
    for k, v in (('user.email', 'g@example.invalid'), ('user.name', 'g')):
        sh('git', 'config', k, v, cwd=d)
    open(os.path.join(d, 'package.json'), 'w').write(json.dumps({'name': 'video-player', 'version': version}, indent=2) + '\n')
    sh('git', 'add', '-A', cwd=d)
    sh('git', 'commit', '-qm', 'base', cwd=d)
    return d, sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip()

def run(version, claimed):
    d, base = repo(version)
    land._CLAIMED_VERSION = claimed
    land._ALLOCATED_VERSION = claimed
    land._KEEPS_ROUND_VERSION = False
    land._DECLARES_VERSION = True
    land.tags_on_origin = lambda root: set()
    out = {'wrote': None, 'file': None, 'stopped': None}
    try:
        out['wrote'] = land.put_version_in_tree(d, base)
        out['file'] = json.load(open(os.path.join(d, 'package.json'))).get('version')
    except SystemExit as e:
        out['stopped'] = e.code
    except BaseException as e:
        out['stopped'] = 'raised ' + type(e).__name__ + ': ' + str(e)[:200]
    finally:
        sh('rm', '-rf', d)
    return out

print(json.dumps({
    'has_writer': hasattr(land, 'put_version_in_tree'),
    'taken': run('78.9.0', 'v78.9'),
    'below': run('78.8.0', 'v78.9'),
}))
`;

const r = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 90000 });
let out;
try { out = JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch (e) {
  console.error('the driver printed no verdict:\n' + (r.stdout || '') + (r.stderr || ''));
  process.exit(1);
}
assert.equal(out.has_writer, true, 'land.py has no put_version_in_tree for the landing to call');
// The base already carries the claimed version: the landing must write the next free one, not leave the file alone.
assert.equal(out.taken.stopped, null, 'the landing stopped (' + out.taken.stopped + ') instead of stepping past a version the base already carries');
assert.equal(out.taken.wrote, 'package.json', 'the landing wrote nothing for a base that already carried the claimed version - the file is unchanged, so the module declares nothing and the landing aborts');
assert.equal(out.taken.file, '79.0.0', 'the file carries ' + out.taken.file + ' rather than the next free 79.0.0');
// ACCEPT: a base below the claim is written as claimed.
assert.equal(out.below.stopped, null, 'a base below the claim stopped (' + out.below.stopped + ')');
assert.equal(out.below.file, '78.9.0', 'a base at 78.8.0 ended at ' + out.below.file + ' rather than the claimed 78.9.0');

console.log('PASS a version the base already carries is stepped past and written, so the round still lands');
console.log('PASS a base below the claim is written as claimed');
