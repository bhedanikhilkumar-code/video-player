#!/usr/bin/env node
// GUARD-BUDGET: 40
// Round 16987 (w4): a version the merge introduces is tagged, even when the landing was given a different number.
//
// 16949 and 16965 both merged carrying a version lower than the number the landing was given, and both left a row in
// rounds/needs-tag.md: the check compared the tree's version with the claim and recorded the difference instead of asking the question
// that decides a tag - does this merge introduce its version over its first parent? A merge that does is a merge this landing can
// publish; a merge that does not is the backfill's.
//
// Two cases drive maybe_publish_release, the function that cuts the tag: the merge introduces 588.6.0 over its parent 588.5.0 while the
// claim is v588.7, and must be tagged v588.6 with no row; then a merge whose parent already carries 588.6.0 must not be tagged, and is
// recorded instead.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import contextlib, importlib.util, io, json, sys, urllib.error

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

MERGE = 'f' * 40
PARENT = 'b' * 40
CLAIM = '588.7'

def run(carried, parent_carries):
    calls, rows, made = [], [], {}
    def api(method, p, body=None, tok=None, quiet=False):
        calls.append((method, p))
        if p.endswith('/commits/' + MERGE):
            return {'sha': MERGE, 'parents': [{'sha': PARENT}]}
        if method == 'POST' and p.endswith('/git/tags'):
            made['sha'] = 'a' * 40
            return {'sha': made['sha'], 'tag': (body or {}).get('tag')}
        if '/git/ref/tags/' in p:
            if made.get('sha'):
                return {'ref': 'refs/tags/' + p.rsplit('/', 1)[-1], 'object': {'sha': made['sha']}}
            raise urllib.error.HTTPError(p, 404, 'Not Found', {}, None)
        return {}
    m.api = api
    m.api.__module__ = m.__name__
    m.api.__name__ = 'api'
    m.token = lambda: 'tok'
    m.signed_tag_push = lambda *a, **k: False
    m.version_in_commit = lambda tok, sha: carried if sha == MERGE else parent_carries
    m.tag_introduces_version_rule = lambda: True
    m.record_needs_tag = lambda tok, version, merge_sha, why: rows.append((version, why))
    m._CLAIMED_VERSION = CLAIM
    m._ALLOCATED_VERSION = CLAIM
    buf = io.StringIO()
    out = None
    with contextlib.redirect_stdout(buf):
        try:
            out = m.maybe_publish_release('tok', MERGE, ['package.json'])
        except SystemExit as e:
            out = 'EXIT %s' % e.code
    tag_posts = [b for (meth, p), b in zip(calls, [None] * len(calls)) if False]
    return {'calls': calls, 'rows': rows, 'out': out, 'said': buf.getvalue()[-600:]}

print('PROBE' + json.dumps({'introduced': run('588.6.0', '588.5.0'), 'same': run('588.6.0', '588.6.0')}))
`;

const p = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 60000, cwd: ROOT });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the driver printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));

const tags = (c) => c.calls.filter(([meth, path_]) => meth === 'POST' && path_.endsWith('/git/tags'));

assert.equal(tags(r.introduced).length, 1,
  'a merge that introduces 588.6.0 over its parent 588.5.0 was not tagged, though the landing was only given v588.7: '
  + JSON.stringify({ calls: r.introduced.calls, rows: r.introduced.rows, said: r.introduced.said }));
assert.equal(r.introduced.rows.length, 0,
  'the merge that introduces its version was recorded in needs-tag instead of being tagged: ' + JSON.stringify(r.introduced.rows));

assert.equal(tags(r.same).length, 0,
  'a merge whose first parent already carries its version was tagged, though it published nothing: ' + JSON.stringify(r.same.calls));
assert.equal(r.same.rows.length, 1,
  'a merge that does not introduce its version was not recorded for the backfill: ' + JSON.stringify({ rows: r.same.rows, said: r.same.said }));

console.log('PASS a version the merge introduces is tagged even when the landing was given another number, and one it does not is recorded');
