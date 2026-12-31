#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 14068 (w4), tooling: a tooling round may declare package.json when all it does is drop an entry from "files".
//
// main's find, from w20's _redirects fix: the round is tooling and has to take an entry out of package.json's "files" field, and
// the rule refuses package.json from a tooling round outright. This drives the predicate that grants the one exception, on real
// git repositories: the drop is allowed, and every other way of touching package.json - a bump, an added entry, another key - is
// still refused. The ACCEPT case is here because a guard that only sees refusals cannot tell a narrow exception from a wide one.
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
        'files': ['index.html', 'sw.js', '_redirects', 'app-1.9bd47c391c.js', 'app-2.7d336c41a8.js'],
        'scripts': {'test': 'node tests/run.cjs'}}

def repo(mutate):
    d = tempfile.mkdtemp(prefix='round-filesdrop-')
    sh('git', 'init', '-q', d)
    for k, v in (('user.email', 'g@example.invalid'), ('user.name', 'g')):
        sh('git', 'config', k, v, cwd=d)
    body = json.loads(json.dumps(BASE))
    open(os.path.join(d, 'package.json'), 'w').write(json.dumps(body, indent=2) + '\n')
    sh('git', 'add', '-A', cwd=d)
    sh('git', 'commit', '-qm', 'base', cwd=d)
    base = sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip()
    changed = json.loads(json.dumps(BASE))
    mutate(changed)
    open(os.path.join(d, 'package.json'), 'w').write(json.dumps(changed, indent=2) + '\n')
    return d, base

def verdict(mutate):
    d, base = repo(mutate)
    try:
        return land.package_json_only_drops_a_files_entry(d, base)
    finally:
        sh('rm', '-rf', d)

out = {'has_helper': hasattr(land, 'package_json_only_drops_a_files_entry')}
if out['has_helper']:
    def drop(f):
        def m(body):
            body['files'] = [x for x in body['files'] if x != f]
        return m

    def drop_two(body):
        body['files'] = body['files'][:-2]

    def bump(body):
        body['files'] = body['files'][:-1]
        body['version'] = '76.2.0'

    def add(body):
        body['files'] = body['files'] + ['app-3.new.js']

    def other_key(body):
        body['files'] = body['files'][:-1]
        body['scripts'] = {'test': 'node tests/run-all.cjs'}

    def nothing(body):
        pass

    out['drop_one'] = verdict(drop('_redirects'))
    out['drop_two'] = verdict(drop_two)
    out['bump_too'] = verdict(bump)
    out['add_one'] = verdict(add)
    out['other_key'] = verdict(other_key)
    out['nothing'] = verdict(nothing)
else:
    out.update({'drop_one': None, 'drop_two': None, 'bump_too': None, 'add_one': None, 'other_key': None, 'nothing': None})
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 90000 });
if (run.status !== 0) {
  console.log('FAIL the files rule could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').filter((l) => l.trim().startsWith('{')).pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a tooling round that only drops a "files" entry ACCEPTS', () => {
  assert.equal(r.has_helper, true, 'the landing has no package_json_only_drops_a_files_entry');
  assert.equal(r.drop_one, true, 'dropping one entry answered ' + JSON.stringify(r.drop_one));
  assert.equal(r.drop_two, true, 'dropping two entries answered ' + JSON.stringify(r.drop_two));
});

check('a version bump alongside the drop is still refused', () => {
  assert.equal(r.bump_too, false, 'a bump answered ' + JSON.stringify(r.bump_too));
});

check('an entry ADDED to "files" is still refused', () => {
  assert.equal(r.add_one, false, 'an added entry answered ' + JSON.stringify(r.add_one));
});

check('any other key changed alongside the drop is still refused', () => {
  assert.equal(r.other_key, false, 'a changed key answered ' + JSON.stringify(r.other_key));
});

check('a package.json that did not change is not this case', () => {
  assert.equal(r.nothing, false, 'an unchanged body answered ' + JSON.stringify(r.nothing));
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
