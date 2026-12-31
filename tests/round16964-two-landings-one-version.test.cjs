#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round 16964 (w4), tooling: two landings given one version - one takes the tag, the other re-bumps inside the lock or refuses cleanly.
//
// The desk hands a number out at --number, and two lanes can be handed the same one: the ledger's rows for v543.8, v546.9, v549.0 and
// v551.3 are all "the landing was given a version and the merge carries another". put_version_in_tree reads the tags again inside the
// lock and steps past them, and check_version_free asks about the version the write committed; this drives both, twice, from one base:
// the first landing publishes v228.3, the second is given the same number and must end on a version of its own - never on the one the
// first already tagged, and never on a merge nobody can tag.
//
// The refusal is the other half: when three derived numbers in a row are held by other lanes the landing stops with 7 and the tree is
// left exactly as it was, so a lane can tell a lost round from a landed one without reading tags by hand.
//
// This is coverage of a property the machinery already has (mutation: take the tag read out of put_version_in_tree and the second
// landing writes the first landing's version - the assertion below is what goes red).
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile, contextlib, io, urllib.error

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)

def repo(version):
    d = tempfile.mkdtemp(prefix='round-twolands-')
    sh('git', 'init', '-q', d)
    sh('git', 'config', 'user.email', 'g@example.invalid', cwd=d)
    sh('git', 'config', 'user.name', 'g', cwd=d)
    open(os.path.join(d, 'package.json'), 'w').write(json.dumps({'name': 'video-player', 'version': version}, indent=2) + '\n')
    sh('git', 'add', '-A', cwd=d)
    sh('git', 'commit', '-qm', 'base', cwd=d)
    return d, sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip()

def fake_api(taken):
    def api(method, path, body=None, tok=None, quiet=False):
        for t in taken:
            if '/git/ref/tags/' in path and path.rstrip('/').endswith('/v' + t):
                return {'ref': 'refs/tags/v' + t, 'object': {'sha': 'd' * 40}}
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    return api

def landing(claimed, taken, reserve_ok=True):
    """One landing, the way the tool runs it: the write inside the lock, then the check before the push."""
    d, base = repo('227.2.0')
    os.chdir(d)
    m.tags_on_origin = lambda root: list(taken)
    m.versions_claimed = lambda tok: []
    m.token = lambda: 'tok'
    m._CLAIMED_VERSION = claimed
    m._ALLOCATED_VERSION = None
    m.named_version_is_written_rule = lambda: True
    m.declares_version = lambda files: True
    m.reserve_version = lambda tok, v, why: reserve_ok
    m.api = fake_api(taken)
    m.api.__module__ = m.__name__
    m.api.__name__ = 'api'
    buf = io.StringIO()
    code, tag = 0, None
    with contextlib.redirect_stdout(buf):
        try:
            m.put_version_in_tree(d, base)
            tag = m.check_version_free('tok', d, ['package.json'], base=base)
        except SystemExit as e:
            code = e.code if isinstance(e.code, int) else 1
    try:
        now = (json.load(open(os.path.join(d, 'package.json'))) or {}).get('version')
    except Exception:
        now = None
    return {'code': code, 'tag': tag, 'version': now, 'said': buf.getvalue()[-700:]}

out = {}
# The first landing is given 228.3 and takes it: nothing on origin is above the base yet.
out['a'] = landing('228.3', [])
# The second is handed the same number, after the first published it - this is the desk's race.
out['b'] = landing('228.3', ['228.3'])
# And the refusal: every number the write derives is held by another lane.
out['c'] = landing('228.3', ['228.3'], reserve_ok=False)
print('PROBE' + json.dumps(out))
`;

const p = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 90000, cwd: ROOT });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the driver printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));

assert.equal(r.a.code, 0, 'the first landing refused a version nothing holds: ' + r.a.said);
assert.equal(r.a.version, '228.3.0', 'the first landing did not write the version it was given: ' + JSON.stringify(r.a));
assert.equal(r.a.tag, 'v228.3', 'the first landing does not name the tag it would publish: ' + JSON.stringify(r.a.tag));

assert.equal(r.b.code, 0, 'the second landing refused a version it could have stepped past: ' + r.b.said);
assert.notEqual(r.b.version, r.a.version,
  'both landings wrote ' + r.a.version + ': the second merged a version the first already tagged, and no tag can name it');
assert.match(String(r.b.version), /^228\.(4|5)\.0$/, 'the second landing did not step past the published version: ' + r.b.version);
assert.equal(r.b.tag, 'v' + String(r.b.version).replace(/\.0$/, ''),
  'the second landing publishes a tag that is not its own version: ' + JSON.stringify({ tag: r.b.tag, version: r.b.version }));

assert.equal(r.c.code, 7, 'a landing whose numbers are all held did not stop: ' + JSON.stringify({ code: r.c.code, version: r.c.version }));
assert.equal(r.c.version, '227.2.0', 'the refused landing moved the tree anyway: ' + r.c.version);

console.log('PASS two landings given one version end on different versions, and a landing with no free version refuses with the tree intact');
