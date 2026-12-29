// Round 13782 (w4): the version check asks about the version the write will commit, not the one the plan chose.
//
// From main and w13's 13772: the landing chose its version when it planned, waited five minutes for the lock, and aborted with "the
// version 62.9.0 this round carries is already published as v62.9" - gate green, nothing committed, lost to a number another lane
// published while it waited. The write already bumps past the tags inside the lock (13729); the check ran before that write and read
// the plan's number. This drives check_version_free itself, in a fixture repository, with the tags moved past the claimed version.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const { fixtureRepo } = require('./fixture-repo.cjs');

const root = path.resolve(__dirname, '..');
const fx = fixtureRepo();
const basePkg = execFileSync('git', ['cat-file', 'blob', fx.head + ':package.json'], { cwd: fx.dir, encoding: 'utf8' });
const baseVersion = JSON.parse(basePkg).version;
// The landing's versions are two-part names ("62.9"); package.json carries the same with a pinned patch ("62.9.0").
const claimed = baseVersion.split('.').slice(0, 2).join('.').replace(/\.(\d+)$/, (m, n) => '.' + (Number(n) + 1));

// The tree carries the version the plan chose, exactly as the landing wrote it before the lock - that is the shape w13 was in
// when the check refused.
const pkgJson = JSON.parse(basePkg);
pkgJson.version = claimed + '.0';
require('node:fs').writeFileSync(path.join(fx.dir, 'package.json'), JSON.stringify(pkgJson, null, 2) + '\n');

const probe = `
import contextlib, importlib.util, io, json, os, sys, urllib.error
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(path.join(root, 'scripts', 'land.py'))})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
os.chdir(${JSON.stringify(fx.dir)})

r = {'has': hasattr(m, 'check_version_free') and hasattr(m, 'put_version_in_tree')}
if not r['has']:
    print('PROBE' + json.dumps(r))
    raise SystemExit(0)

m.tags_on_origin = lambda root: [${JSON.stringify(claimed)}]
m._CLAIMED_VERSION = ${JSON.stringify(claimed)}
m._ALLOCATED_VERSION = ${JSON.stringify(claimed)}
m.declares_version = lambda files: True

TAKEN = 'v' + ${JSON.stringify(claimed)}
def fake_api(method, path, body=None, tok=None, quiet=False):
    if '/git/ref/tags/' in path:
        # Only the version the plan chose is published - that is the collision w13 met, and nothing else on origin is taken.
        if path.rstrip('/').endswith('/' + TAKEN):
            return {'ref': 'refs/tags/' + TAKEN, 'object': {'sha': 'd' * 40}}
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    return {}
m.api = fake_api
m.api.__module__ = m.__name__
m.api.__name__ = 'api'
m.token = lambda: 'tok'

buf = io.StringIO()
code = 0
got = None
with contextlib.redirect_stdout(buf):
    try:
        # The base has no base= parameter: call it the way the base takes it, so the red this guard shows on the base is the
        # refusal a lane actually met - "already published" - and not a TypeError about a signature.
        import inspect
        if 'base' in inspect.signature(m.check_version_free).parameters:
            got = m.check_version_free('tok', '.', ['package.json'], base=${JSON.stringify(fx.head)})
        else:
            got = m.check_version_free('tok', '.', ['package.json'])
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else 1
said = buf.getvalue()
r['code'] = code
r['got'] = got
r['said'] = said[-900:]
r['version_now'] = (json.load(open('package.json')) or {}).get('version')
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: fx.dir, encoding: 'utf8', timeout: 45000, env: fx.env });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));
assert.equal(r.has, true, 'the landing has no version check to drive');

assert.equal(r.code, 0, 'the version check refused a number the write would have bumped past: ' + r.said);
assert.notEqual(r.version_now, claimed, 'the tree still carries the version the plan chose, so the check asked about the wrong one: ' + r.version_now);
assert.match(String(r.got), /^v\d+\.\d+$/, 'the check did not return the tag it would publish: ' + JSON.stringify(r.got));
assert.ok(String(r.got).indexOf(String(r.version_now).replace(/\.0$/, '')) >= 0,
  'the tag the check returned is not the tag of the version in the tree: ' + r.got + ' vs ' + r.version_now);
assert.ok(!/already published/.test(r.said), 'the landing still says the version is already published: ' + r.said);

console.log('PASS a version the tags moved past is bumped at the check, and the check asks about the version that will be committed');
