// GUARD-BUDGET: 90 s
// Round 16251 (w13), from the fleet: v207.7 on cc78a9af (207.7.0, parent 207.7.0) while 86e468fc (16233) bumped 207.7.0.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def version_the_merge_introduces(tok, merge_sha):'), 'the merge and its first parent are compared');
assert.ok(src.includes('if tag_introduces_version_rule():'), 'at the point the tag is cut, so every call path reaches it');
assert.ok(src.includes('so this merge introduces no version - a tag cut here'), 'a merge that introduces nothing is not tagged');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'tag-introduces-version.py')"), 'the rule is a committed fixture');
const body = src.split('def publish_release(tok, merge_sha):')[1].split('\ndef ')[0];
assert.ok(body.includes('version_the_merge_introduces(tok, merge_sha)'), 'publish_release asks before it cuts anything');

const probe = `
import base64, json, sys, urllib.error
sys.path.insert(0, 'scripts')
import land

world = {}
def api(method, path_, payload=None, tok=None, quiet=False):
    if '/contents/package.json?ref=' in path_:
        ref = path_.split('ref=')[-1]
        v = world.get(ref)
        if v is None:
            raise urllib.error.HTTPError(path_, 404, 'Not Found', None, None)
        return {'content': base64.b64encode(json.dumps({'version': v}).encode()).decode()}
    if '/commits/' in path_:
        sha = path_.rsplit('/', 1)[-1]
        parents = world.get('parents:' + sha)
        if parents is None:
            raise urllib.error.HTTPError(path_, 404, 'Not Found', None, None)
        return {'parents': [{'sha': p} for p in parents]}
    raise AssertionError('unexpected call %s %s' % (method, path_))

land.api = api
land.token = lambda: 'tok'

# the merge introduces its version
world = {'merge1': '207.8.0', 'parent1': '207.7.0', 'parents:merge1': ['parent1']}
assert land.version_the_merge_introduces('tok', 'merge1') == (True, '207.8.0', '207.7.0'), 'a bump is introduced'

# the merge carries what its parent already carried - 16242's shape
world = {'merge2': '207.7.0', 'parent2': '207.7.0', 'parents:merge2': ['parent2']}
assert land.version_the_merge_introduces('tok', 'merge2') == (False, '207.7.0', '207.7.0'), 'a repeat is not introduced'

# the parent cannot be read: not a yes
world = {'merge3': '207.7.0', 'parents:merge3': ['parent3']}
assert land.version_the_merge_introduces('tok', 'merge3') == (None, '207.7.0', None), 'an unreadable parent is not a yes'

# and the two questions are asked of the commits, not of a file list
assert land.tag_introduces_version_rule() is True, 'the rule is on'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 70000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - only the merge that introduces a version is tagged');
