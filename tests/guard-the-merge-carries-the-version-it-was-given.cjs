// GUARD-BUDGET: 60 s
// Round 16275 (w13), from the ledger rows: 44f6260b and 968c426e both carry 228.2.0 with parent 227.2.0, and one of them was given v228.3.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('_given = _CLAIMED_VERSION'), 'the version the landing was given is read once');
assert.ok(src.includes('named_version_is_written_rule() and not allocated_version_reached_the_tree(_given, version_in_tree(root))'), 'a named claim is written when the tree does not carry it');
assert.ok(src.includes('if not allocated_version_reached_the_tree(_CLAIMED_VERSION, version):'), 'and the check asks about the version the landing was given');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'the-merge-carries-the-version-it-was-given.py')"), 'the rule is a committed fixture');

const probe = `
import json, os, sys, tempfile
sys.path.insert(0, 'scripts')
import land

written = []
def fake_write(root, base):
    written.append('write')
    # the real write puts the version the landing was given into the file, so the check that follows reads it
    json.dump({'name': 'x', 'version': TREE['v']}, open(os.path.join(root, 'package.json'), 'w', encoding='utf8'))
    return 'package.json'
land.put_version_in_tree = fake_write
land.publishes_version = lambda root, base, files: True
land.version_ahead_of_tip = lambda tok, root: (True, 'x', 'y')
land.tag_name_for = lambda v: 'v' + '.'.join(str(v).split('.')[:2])
import urllib.error
def api_no_tag(method, path, payload=None, tok=None, quiet=False):
    # no tag on origin: the version this landing carries is free to cut, which is the normal case here
    raise urllib.error.HTTPError(path, 404, 'Not Found', None, None)
land.api = api_no_tag
land.stop = lambda code, msg, extra=None: (_ for _ in ()).throw(SystemExit(msg))
land._ALLOCATED_VERSION = None
land._CLAIMED_VERSION = None
TREE = {'v': '228.2.0'}

d = tempfile.mkdtemp()
def tree_with(version):
    with open(os.path.join(d, 'package.json'), 'w', encoding='utf8') as fh:
        json.dump({'name': 'x', 'version': version}, fh)

# 1. a NAMED claim the tree does not carry: the landing writes it, then the check passes
written.clear()
tree_with('228.2.0')
land._CLAIMED_VERSION = 'v228.3'
land._ALLOCATED_VERSION = None
TREE['v'] = '228.3.0'
land.check_version_free('tok', d, ['package.json'], base='b' * 40)
assert written == ['write'], 'the named claim is written into the tree: ' + repr(written)

# 2. an allocated claim: written as before
written.clear()
land._CLAIMED_VERSION = 'v228.4'
land._ALLOCATED_VERSION = 'v228.4'
TREE['v'] = '228.4.0'
land.check_version_free('tok', d, ['package.json'], base='b' * 40)
assert written == ['write'], 'the allocated claim is still written: ' + repr(written)

# 3. a tree that already carries what the landing was given: nothing to write
written.clear()
land._CLAIMED_VERSION = 'v228.5'
land._ALLOCATED_VERSION = None
TREE['v'] = '228.5.0'
json.dump({'name': 'x', 'version': '228.5.0'}, open(os.path.join(d, 'package.json'), 'w', encoding='utf8'))
land.check_version_free('tok', d, ['package.json'], base='b' * 40)
assert written == [], 'nothing is written when the tree already carries it: ' + repr(written)

print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the merge carries the version the landing was given');
