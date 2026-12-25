#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 14099 (w4), tooling: a tooling round whose package.json only drops an entry from "files" is ACCEPTED and carries the
// base version.
//
// w20's find, from land.py's own check run from outside: the exception printed its sentence and then fell into the refusal below
// it, which asks whether any changed file is one a player can see - a tooling round has none. The sentence was the only thing
// saying the round was allowed. This drives the real entry point (check_version_step, the function the landing calls), not the
// predicate alone: the accept case must come back with the base version and not stop, and a bump in the same round must still be
// refused. Both cases are here because a guard that only ever sees one of them cannot tell the exception from no exception.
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

BASE = {'name': 'video-player', 'version': '76.1.0',
        'files': ['index.html', 'sw.js', '_redirects', 'app-1.9bd47c391c.js'],
        'scripts': {'test': 'node tests/run.cjs'}}

def repo(mutate):
    d = tempfile.mkdtemp(prefix='round-toolingver-')
    sh('git', 'init', '-q', d)
    for k, v in (('user.email', 'g@example.invalid'), ('user.name', 'g')):
        sh('git', 'config', k, v, cwd=d)
    open(os.path.join(d, 'package.json'), 'w').write(json.dumps(BASE, indent=2) + '\n')
    sh('git', 'add', '-A', cwd=d)
    sh('git', 'commit', '-qm', 'base', cwd=d)
    base = sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip()
    changed = json.loads(json.dumps(BASE))
    mutate(changed)
    open(os.path.join(d, 'package.json'), 'w').write(json.dumps(changed, indent=2) + '\n')
    return d, base

def run(mutate, files):
    d, base = repo(mutate)
    land._TOOLING = True
    land._DECLARES_VERSION = 'package.json' in files
    land._FILES = list(files)
    out = {'value': None, 'stopped': None}
    try:
        out['value'] = land.check_version_step(d, base)
    except SystemExit as e:
        out['stopped'] = e.code
    except BaseException as e:
        out['stopped'] = 'raised ' + type(e).__name__ + ': ' + str(e)[:160]
    finally:
        sh('rm', '-rf', d)
    return out

def drop(body):
    body['files'] = [x for x in body['files'] if x != '_redirects']

def bump(body):
    body['files'] = body['files'][:-1]
    body['version'] = '76.2.0'

TOOLING_FILES = ['package.json', 'scripts/land.py', 'tests/round1-x.test.cjs']
out = {'has_step': hasattr(land, 'check_version_step')}
if out['has_step']:
    out['accept'] = run(drop, TOOLING_FILES)
    out['bump'] = run(bump, TOOLING_FILES)
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 120000 });
if (run.status !== 0) {
  console.error('the driver did not run:\n' + (run.stdout || '') + (run.stderr || ''));
  process.exit(1);
}
let out;
try {
  out = JSON.parse((run.stdout || '').trim().split('\n').pop());
} catch (e) {
  console.error('the driver printed no verdict:\n' + (run.stdout || '') + (run.stderr || ''));
  process.exit(1);
}

assert.equal(out.has_step, true, 'land.py has no check_version_step for the landing to call');
// ACCEPT: the one case the exception exists for. The version must come back, and nothing may stop.
assert.equal(out.accept.stopped, null,
  'a tooling round whose package.json only drops a files entry was refused (stop ' + out.accept.stopped + ')');
assert.equal(out.accept.value, '76.1.0',
  'the accepted round did not return its base version, it returned ' + JSON.stringify(out.accept.value));
// And the exception stays narrow: a bump in the same round is still refused.
assert.notEqual(out.bump.stopped, null, 'a tooling round that also bumps the version was accepted');

console.log('PASS a tooling round that only drops a files entry is accepted and returns the base version');
console.log('PASS a tooling round that also bumps the version is still refused');
