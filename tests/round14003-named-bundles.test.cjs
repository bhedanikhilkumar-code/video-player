#!/usr/bin/env node
// GUARD-BUDGET: 25
// Round 14003 (w4), tooling: the page's own bundle list is checked against the tree before the gate and against the commit
// before the merge, and a sparse worktree gets the files its own tests read.
//
// Two holes, one shape: a landing trusts the worktree it was handed.
//   - main's find: index.html named app-1.9bd47c391c.js, a round deleted app-1, the gate ran on a worktree that still held the
//     old bundle under its old name, and the merge was stopped by a stale lane marker rather than by anything about the page.
//   - w11's find: a sparse clone does not check out .gitleaks.toml, so a gitleaks test fails 4/4 on a clean base.
// This drives land.preflight() - the call the CLI makes before it gates - on real repositories, and checks the case where it
// ACCEPTS as well as the ones where it refuses. A guard that only ever sees a refusal cannot tell a check from a wall.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import contextlib, importlib.util, io, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

BUNDLE = 'app-9.abcdef1234.js'

def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)

def repo(sparse=False, bundle=False, dist_only=False, names=True):
    d = tempfile.mkdtemp(prefix='round-named-')
    sh('git', 'init', '-q', d)
    for k, v in (('user.email', 'g@example.invalid'), ('user.name', 'g')):
        sh('git', 'config', k, v, cwd=d)
    open(os.path.join(d, '.gitleaks.toml'), 'w').write('[allowlist]\n')
    os.makedirs(os.path.join(d, 'scripts'), exist_ok=True)
    open(os.path.join(d, 'scripts', 'x.py'), 'w').write('x = 1\n')
    if names:
        open(os.path.join(d, 'index.html'), 'w').write('<html><script src="%s"></script></html>\n' % BUNDLE)
        open(os.path.join(d, 'scripts', 'bundles.manifest'), 'w').write('%s abcdef1234\n' % BUNDLE)
    else:
        open(os.path.join(d, 'index.html'), 'w').write('<html><script src="main.js"></script></html>\n')
    if bundle:
        open(os.path.join(d, BUNDLE), 'w').write('// bundle\n')
    if dist_only:
        os.makedirs(os.path.join(d, 'dist', 'video-player'), exist_ok=True)
        open(os.path.join(d, 'dist', 'video-player', BUNDLE), 'w').write('// bundle\n')
    sh('git', 'add', '-A', cwd=d); sh('git', 'commit', '-qm', 'base', cwd=d)
    if sparse:
        sh('git', 'sparse-checkout', 'init', '--no-cone', cwd=d)
        open(os.path.join(d, '.git', 'info', 'sparse-checkout'), 'w').write('/scripts/\n')
        sh('git', 'read-tree', '-mu', 'HEAD', cwd=d)
        if os.path.exists(os.path.join(d, '.gitleaks.toml')):
            os.unlink(os.path.join(d, '.gitleaks.toml'))
    return d

def verdict(d):
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            land.preflight(d, sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip(), [], [],
                           'scripts/land-markers.txt', committing=True)
    except SystemExit as e:
        return {'code': e.code, 'text': out.getvalue()}
    return {'code': 0, 'text': out.getvalue()}

out = {'has_helper': hasattr(land, 'ensure_test_files_present'),
       'has_named': hasattr(land, 'named_bundles') and hasattr(land, 'missing_named_bundles')}

if out['has_helper']:
    d = repo(sparse=True)
    out['sparse_before'] = os.path.exists(os.path.join(d, '.gitleaks.toml'))
    out['sparse_return'] = land.ensure_test_files_present(d)
    out['sparse_after'] = os.path.exists(os.path.join(d, '.gitleaks.toml'))
    sh('rm', '-rf', d)

    d = repo()
    os.unlink(os.path.join(d, '.gitleaks.toml'))
    out['plain_return'] = land.ensure_test_files_present(d)
    out['plain_created'] = os.path.exists(os.path.join(d, '.gitleaks.toml'))
    sh('rm', '-rf', d)

    d = repo()
    out['present_return'] = land.ensure_test_files_present(d)
    sh('rm', '-rf', d)
else:
    out.update({'sparse_before': None, 'sparse_return': None, 'sparse_after': None,
                'plain_return': None, 'plain_created': None, 'present_return': None})

if out['has_named']:
    d = repo(bundle=False)
    out['names'] = land.named_bundles(d)
    out['absent'] = verdict(d)
    sh('rm', '-rf', d)

    d = repo(bundle=True)
    out['present'] = verdict(d)
    sh('rm', '-rf', d)

    d = repo(bundle=False, dist_only=True)
    out['dist_only'] = verdict(d)
    sh('rm', '-rf', d)

    d = repo(names=False)
    out['unnamed'] = verdict(d)
    sh('rm', '-rf', d)

    out['missing_carried'] = land.missing_named_bundles([BUNDLE], lambda n: n in ('index.html',))
    out['carried_ok'] = land.missing_named_bundles([BUNDLE], lambda n: n in ('index.html', BUNDLE))
else:
    out.update({'names': None, 'absent': None, 'present': None, 'dist_only': None, 'unnamed': None,
                'missing_carried': None, 'carried_ok': None})
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 120000 });
if (run.status !== 0) {
  console.log('FAIL the preflight could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a sparse worktree gets the file its tests read', () => {
  assert.equal(r.has_helper, true, 'the landing has no ensure_test_files_present');
  assert.equal(r.sparse_before, false, 'the fixture did not exclude the file, so nothing was proved');
  assert.deepEqual(r.sparse_return, [], 'it still reports the file missing: ' + JSON.stringify(r.sparse_return));
  assert.equal(r.sparse_after, true, 'the file is not in the worktree after the call');
});

check('a normal worktree that does not carry the file is left alone', () => {
  assert.deepEqual(r.plain_return, ['.gitleaks.toml'], 'it answered ' + JSON.stringify(r.plain_return));
  assert.equal(r.plain_created, false, 'it created a file in a worktree that was not sparse');
});

check('a worktree that already has it is untouched', () => {
  assert.deepEqual(r.present_return, [], 'it answered ' + JSON.stringify(r.present_return));
});

check('the page names a bundle the tree does not carry, so the preflight refuses', () => {
  assert.equal(r.has_named, true, 'the landing reads no bundle names at all');
  assert.deepEqual(r.names, ['app-9.abcdef1234.js'], 'it read ' + JSON.stringify(r.names) + ' from index.html and the manifest');
  assert.equal(r.absent.code, 4, 'it did not refuse: ' + JSON.stringify(r.absent));
  assert.match(r.absent.text, /app-9\.abcdef1234\.js/, 'the refusal does not name the bundle: ' + r.absent.text.slice(-300));
});

check('a bundle that is only under dist is not the bundle the page asks for', () => {
  assert.equal(r.dist_only.code, 4, 'it accepted a page whose bundle lives only under dist/: ' + JSON.stringify(r.dist_only));
  assert.match(r.dist_only.text, /app-9\.abcdef1234\.js/, 'the refusal does not name the bundle: ' + r.dist_only.text.slice(-300));
});

check('the page carries its bundle, so the preflight ACCEPTS', () => {
  assert.equal(r.present.code, 0, 'it refused a tree that carries what the page names: ' + JSON.stringify(r.present).slice(0, 400));
});

check('a page that names no bundle is not refused for it', () => {
  assert.equal(r.unnamed.code, 0, 'it refused a page with no bundle names: ' + JSON.stringify(r.unnamed).slice(0, 400));
});

check('the commit side: a commit that does not carry the name is reported, one that does is not', () => {
  assert.deepEqual(r.missing_carried, ['app-9.abcdef1234.js'], 'a commit without the bundle answered ' + JSON.stringify(r.missing_carried));
  assert.deepEqual(r.carried_ok, [], 'a commit carrying the bundle answered ' + JSON.stringify(r.carried_ok));
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
