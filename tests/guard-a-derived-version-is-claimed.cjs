// GUARD-BUDGET: 90 s
// Round 16240 (w13), from the fleet's logs: the version the write derives was written into package.json with no ref behind it, so two lanes
// in one window wrote one number, and refs/versions/v206.5, v206.6 and v206.8 sit on origin with no tag.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def reserve_version(tok, version, why=\'\'):'), 'the ref that holds a version is created by one function');
assert.ok(src.includes('_reserved = claim_the_derived_version(token(), _fresh, _seen)'), 'the write reserves the number it derives');
assert.ok(src.includes("globals()['_ALLOCATED_VERSION'] = _fresh"), 'and the allocation this landing owns moves with it');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 're-derived-version.py')"), 'the rule is a committed fixture');
assert.ok(src.includes('_a, _t = _key(allocated), _key(tree_version)'), 'an allocation and a package version are compared by major and minor');

const probe = `
import json, os, sys, tempfile, urllib.error
sys.path.insert(0, 'scripts')
import land

held = set()
calls = []

def api(method, path_, payload=None, tok=None, quiet=False):
    calls.append((method, path_))
    if method == 'GET' and path_.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'a' * 40}}
    if method == 'GET' and '/commits/' in path_:
        return {'commit': {'tree': {'sha': 'b' * 40}}}
    if method == 'POST' and path_.endswith('/git/commits'):
        return {'sha': 'c' * 40}
    if method == 'POST' and path_.endswith('/git/refs'):
        ref = payload['ref']
        if ref in held:
            raise urllib.error.HTTPError(path_, 422, 'Reference update failed', None, None)
        held.add(ref)
        return {'ref': ref}
    raise AssertionError('unexpected call %s %s' % (method, path_))

land.api = api
land.token = lambda: 'tok'
land.version_at_base = lambda root, base: '206.7.0'
land.package_version_key_at = lambda root, ref: 'v206.7'
land.tags_on_origin = lambda root: {'v206.7'}

def tree_with(version):
    d = tempfile.mkdtemp()
    with open(os.path.join(d, 'package.json'), 'w', encoding='utf8') as fh:
        json.dump({'name': 'video-player', 'version': version}, fh)
    return d

def claimed_versions():
    return {r.split('refs/versions/')[-1] for r in held}

# 1. the write reserves what it writes
land.versions_claimed = lambda tok: claimed_versions()
land._CLAIMED_VERSION = 'v206.7'
land._ALLOCATED_VERSION = 'v206.7'
d = tree_with('206.7.0')
land.put_version_in_tree(d, None)
assert 'refs/versions/v206.8' in held, 'the number the write derived is held by a ref: ' + repr(held)
assert land.version_in_tree(d) == '206.8.0', 'and that is the number package.json carries: ' + repr(land.version_in_tree(d))
assert land._CLAIMED_VERSION == 'v206.8', 'the claim moved with the write: ' + repr(land._CLAIMED_VERSION)
assert land._ALLOCATED_VERSION == 'v206.8', 'and so did the allocation this landing owns: ' + repr(land._ALLOCATED_VERSION)
assert land.allocated_version_reached_the_tree(land._ALLOCATED_VERSION, land.version_in_tree(d)) is True, \\
    'so the allocated version is the one the tree carries'

# 2. two lanes in one window take two versions, and each holds its own
land._CLAIMED_VERSION = 'v206.7'
land._ALLOCATED_VERSION = 'v206.7'
e = tree_with('206.7.0')
land.put_version_in_tree(e, None)
assert land.version_in_tree(e) == '206.9.0', 'the second lane derives past the ref the first one holds: ' + repr(land.version_in_tree(e))
assert 'refs/versions/v206.9' in held, 'and holds its own: ' + repr(held)
assert land.version_in_tree(d) != land.version_in_tree(e), 'two lanes, two versions'

# 3. a number another lane takes between the read and the ref is not written
held.add('refs/versions/v207.0')
land.tags_on_origin = lambda root: {'v206.9'}
land._CLAIMED_VERSION = 'v206.9'
land._ALLOCATED_VERSION = 'v206.9'
f = tree_with('206.9.0')
land.put_version_in_tree(f, None)
assert land.version_in_tree(f) == '207.1.0', 'a taken version moves to the next free one: ' + repr(land.version_in_tree(f))
assert 'refs/versions/v207.1' in held, 'and that one is held: ' + repr(held)

# 4. the allocation is a claim name and the tree carries a package version: the honest case must not be called a mismatch
assert land.allocated_version_reached_the_tree('v206.4', '206.4.0') is True, 'v206.4 and 206.4.0 are the same version'
assert land.allocated_version_reached_the_tree('206.4', '206.4.0') is True, 'with or without the v'
assert land.allocated_version_reached_the_tree('v206.4', '206.4') is True, 'and with or without the patch field'
assert land.allocated_version_reached_the_tree('v206.4', '206.3.0') is False, 'a tree that carries another version is still refused'
assert land.allocated_version_reached_the_tree('v206.4', '') is False, 'and so is a tree with no version at all'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 70000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a version derived at the write is claimed before it is written');
