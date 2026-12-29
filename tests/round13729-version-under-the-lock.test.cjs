// Round 13729 (w4): the version is decided under the lock, from the tags as they are at the commit.
//
// w19 lost six attempts tonight to this alone: a version claimed at --number, twelve to eighteen minutes before the merge, and a
// bundle lane that published inside that window took it - 60.4, 60.6, 60.8, 61.2, each one step above the tags at prep time and
// published before the merge. The claim is a record of what was asked for; the tags are the fact. This drives the real writer,
// put_version_in_tree(), against a real repository with the tag read stubbed, and reads the version off package.json afterwards.
// GUARD-BUDGET: 40 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import importlib.util, json, os, subprocess, tempfile
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def repo(version):
    d = tempfile.mkdtemp()
    subprocess.run(['git', 'init', '-q', '.'], cwd=d, check=True)
    subprocess.run(['git', 'config', 'user.email', 'a@b.c'], cwd=d, check=True)
    subprocess.run(['git', 'config', 'user.name', 'a'], cwd=d, check=True)
    with open(os.path.join(d, 'package.json'), 'w') as fh:
        fh.write('{\\n  "name": "x",\\n  "version": "' + version + '",\\n  "private": true\\n}\\n')
    subprocess.run(['git', 'add', 'package.json'], cwd=d, check=True)
    subprocess.run(['git', 'commit', '-qm', 'base'], cwd=d, check=True)
    base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=d, capture_output=True, text=True).stdout.strip()
    return d, base

def version_of(d):
    return json.load(open(os.path.join(d, 'package.json')))['version']

r = {}

d, base = repo('60.3.0')
m.tags_on_origin = lambda _root: {'v60.4', 'v60.6'}
m._CLAIMED_VERSION = 'v60.4'
m.put_version_in_tree(d, base)
r['moved_file'] = version_of(d)
r['moved_claim'] = m._CLAIMED_VERSION

d2, base2 = repo('60.3.0')
m.tags_on_origin = lambda _root: {'v60.3'}
m._CLAIMED_VERSION = 'v60.4'
m.put_version_in_tree(d2, base2)
r['kept_file'] = version_of(d2)
r['kept_claim'] = m._CLAIMED_VERSION

d3, base3 = repo('60.3.0')
m.tags_on_origin = lambda _root: {'v60.4', 'v60.6'}
m._CLAIMED_VERSION = 'v60.4'
with open(os.path.join(d3, 'package.json'), 'w') as fh:
    fh.write('{\\n  "name": "x",\\n  "version": "55.5.0",\\n  "private": true\\n}\\n')
m.put_version_in_tree(d3, base3)
r['own_file'] = version_of(d3)
print('PROBE' + json.dumps(r))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((run.stdout || '') + (run.stderr || '')).slice(0, 900));
const c = JSON.parse(line.slice(5));

assert.equal(c.moved_file, '60.7.0', 'the tree still carries the claimed version after the tags moved past it: ' + c.moved_file);
assert.equal(c.moved_claim, 'v60.7', 'the landing kept the stale claim for the module declaration and the release: ' + c.moved_claim);
assert.equal(c.kept_file, '60.4.0', 'an unmoved tag set did not keep the claimed version: ' + c.kept_file);
assert.equal(c.kept_claim, 'v60.4', 'an unmoved tag set changed the claim: ' + c.kept_claim);
assert.equal(c.own_file, '55.5.0', 'the landing overwrote a version the round wrote itself: ' + c.own_file);

console.log('PASS a moved tag set wins over the claim and updates the claim with it, and an unmoved one, or a round that bumped '
  + 'itself, is left alone');
