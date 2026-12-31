// GUARD-BUDGET: 60 s
// Round 16299 (w13), from main: four merges carried 236.3.0; 7c49eff89 carried 237.6.0, so the derive runs and the commit rebuild does not.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def the_merge_carries_the_version_it_holds(tok, root, sha, claimed, branch=None, message=\'\')'), 'the commit is read for its version');
assert.ok(src.includes('def rebuild_head_with_version(tok, branch, message, root)'), 'and the head can be rebuilt with it');
const put = src.indexOf("api('PUT', '/repos/%s/pulls/%s/merge' % (REPO, pull['number'])");
assert.ok(put > 0 && src.indexOf('the_merge_carries_the_version_it_holds(tok, root, sha,') < put, 'the read comes before the merge request');
assert.ok(src.includes("globals()['_ROUND_NUMBER'] = number"), 'the round is known on every path');

const probe = `
import json, os, sys, tempfile
sys.path.insert(0, 'scripts')
import land

land.the_merge_version_rule = lambda name, func: True
land.tags_on_origin = lambda root: ['v236.3']
land.main_tip = lambda tok: 'tip'
versions = {'tip': '236.3.0'}
land.version_in_commit = lambda tok, sha: versions.get(sha)
rebuilt = []
land.rebuild_head_with_version = lambda tok, branch, message, root: rebuilt.append(1) or 'new1'
land.reserve_version = lambda tok, v, why='': True

root = tempfile.mkdtemp()
open(os.path.join(root, 'package.json'), 'w').write('{\\n  "name": "vp",\\n  "version": "236.3.0"\\n}\\n')

versions['abc'] = '240.1.0'
land.the_merge_carries_the_version_it_holds('tok', root, 'abc', 'v240.1', branch='b', message='m')
assert rebuilt == [], 'a clean commit is not rebuilt: ' + repr(rebuilt)

versions['abc'] = '236.3.0'
land.next_version = lambda root, tok: '236.5'
versions['new1'] = '236.5.0'
land.the_merge_carries_the_version_it_holds('tok', root, 'abc', 'v236.3', branch='b', message='m')
assert rebuilt == [1], 'a taken version is rebuilt, not merged: ' + repr(rebuilt)
assert json.load(open(os.path.join(root, 'package.json')))['version'] == '236.5.0', 'the tree carries the derived version'

versions['abc'] = '236.3.0'
land.next_version = lambda root, tok: None
stopped = False
try:
    land.the_merge_carries_the_version_it_holds('tok', root, 'abc', 'v236.3', branch='b', message='m')
except BaseException:
    stopped = True
assert stopped, 'a landing that cannot derive a version must stop'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a merge that carries another version is rebuilt, or the landing stops');
