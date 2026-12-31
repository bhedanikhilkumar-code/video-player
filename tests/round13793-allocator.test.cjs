// Round 13793 (w4): the two ways a landing picks a version cannot disagree, and a round that is not app code gets none.
//
// From w13's 13772: --fix-version derived one step above the BASE and cut v63.3 while refs/versions/v63.3 already named w3's round.
// From w19's docs round: a round whose only app-ish file was package.json took 63.4 and could not publish it. This drives the
// derivation itself, in a fixture repository, and the app-code test on the file lists that produced both faults.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { fixtureRepo } = require('./fixture-repo.cjs');

const root = path.resolve(__dirname, '..');
const fx = fixtureRepo();

const probe = `
import contextlib, importlib.util, io, json, os, sys
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(path.join(root, 'scripts', 'land.py'))})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
os.chdir(${JSON.stringify(fx.dir)})
r = {'has': hasattr(m, 'version_is_taken') and hasattr(m, 'check_version_step')}
if not r['has']:
    print('PROBE' + json.dumps(r))
    raise SystemExit(0)

m.version_is_taken = lambda root, tok, v: True
m.next_version = lambda root, tok: '99.9'
m.token = lambda: 'tok'
m._DECLARES_VERSION = True
m._TOOLING = False
m._FILES = ['index.html', 'package.json']

buf = io.StringIO()
got = None
with contextlib.redirect_stdout(buf):
    got = m.check_version_step('.', ${JSON.stringify(fx.head)}, fix=True)
r['step'] = {'got': got, 'said': buf.getvalue()[-600:],
             'version_now': (json.load(open('package.json')) or {}).get('version')}

r['app'] = {
  'package_only': m.carries_app_code(['package.json']),
  'package_and_page': m.carries_app_code(['package.json', 'index.html']),
  'docs_only': m.carries_app_code(['docs/lane-notes.md', 'rounds/NUMBERS.md']),
  'bundle': m.carries_app_code(['app-abc123.js']),
}
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: fx.dir, encoding: 'utf8', timeout: 45000, env: fx.env });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));
assert.equal(r.has, true, 'the landing has no shared version question, so the two paths can still disagree');

assert.equal(r.step.version_now, '99.9.0', 'the derivation kept a number another round already holds: ' + JSON.stringify(r.step));
assert.match(r.step.said, /already published or allocated to another round/, 'the landing did not say why it moved: ' + r.step.said);
assert.match(r.step.said, /99\.9/, 'the landing did not name the number it took: ' + r.step.said);

assert.equal(r.app.package_only, false, 'package.json on its own still counts as app code, which is how a docs round took a version: ' + JSON.stringify(r.app));
assert.equal(r.app.package_and_page, true, 'a round carrying the page and the package is not app code: ' + JSON.stringify(r.app));
assert.equal(r.app.docs_only, false, 'a docs-only round counts as app code: ' + JSON.stringify(r.app));
assert.equal(r.app.bundle, true, 'a round carrying an app bundle is not app code: ' + JSON.stringify(r.app));

console.log('PASS a derived number that another round holds is replaced by the next free one, and package.json alone is not app code');
