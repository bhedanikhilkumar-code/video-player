#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 14132 (w4), tooling: a round publishes a version only when the version it carries is not the base's.
//
// w20's 14127 aborted with "the version 80.2.0 this round carries is already published as v80.2". Nothing was wrong with the
// round: main sits on its own released version, and declares_version() only asks whether package.json is in --files - so a tooling
// round that names the file it touches declared a version, and the check compared main's version with main's own tag. Every
// tooling round was blocked. This drives both call sites: the check that refuses before the push, and the release that follows the
// merge.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, io, contextlib, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)

def repo(base_version, tree_version):
    d = tempfile.mkdtemp(prefix='round-pubpred-')
    sh('git', 'init', '-q', d)
    sh('git', 'config', 'user.email', 'g@example.invalid', cwd=d)
    sh('git', 'config', 'user.name', 'g', cwd=d)
    open(os.path.join(d, 'package.json'), 'w').write(json.dumps({'name': 'video-player', 'version': base_version}) + '\n')
    sh('git', 'add', '-A', cwd=d); sh('git', 'commit', '-qm', 'base', cwd=d)
    base = sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip()
    if tree_version != base_version:
        open(os.path.join(d, 'package.json'), 'w').write(json.dumps({'name': 'video-player', 'version': tree_version}) + '\n')
    return d, base

def check(base_version, tree_version, files):
    d, base = repo(base_version, tree_version)
    land.tags_on_origin = lambda root: set()
    land._ALLOCATED_VERSION = None
    land._CLAIMED_VERSION = None
    buf = io.StringIO()
    out = {'value': None, 'stopped': None, 'said': ''}
    try:
        with contextlib.redirect_stdout(buf):
            out['value'] = land.check_version_free('tok', d, files=files, base=base)
    except SystemExit as e:
        out['stopped'] = e.code
    except BaseException as e:
        out['stopped'] = 'raised ' + type(e).__name__ + ': ' + str(e)[:160]
    finally:
        out['said'] = buf.getvalue().strip()
        sh('rm', '-rf', d)
    return out

def predicate(base_version, tree_version, files):
    d, base = repo(base_version, tree_version)
    try:
        return land.publishes_version(d, base, files)
    finally:
        sh('rm', '-rf', d)

def release(introduces):
    land.merge_introduces_version = lambda tok, sha: introduces
    calls = []
    land.publish_release = lambda tok, sha: calls.append(sha) or 'v80.2'
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        got = land.maybe_publish_release('tok', 'e' * 40, ['package.json', 'scripts/land.py'])
    return {'got': got, 'calls': calls, 'said': buf.getvalue().strip()}

has = hasattr(land, 'publishes_version')
print(json.dumps({
    'has': has,
    'tooling_same': check('80.2.0', '80.2.0', ['package.json', 'scripts/land.py']) if has else None,
    'app_moved': predicate('80.2.0', '80.3.0', ['package.json', 'index.html']) if has else None,
    'no_declare': predicate('80.2.0', '80.3.0', ['index.html']) if has else None,
    'no_release': release(False) if has else None,
    'release': release(True) if has else None,
}))
`;

const r = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 90000 });
let out;
try { out = JSON.parse((r.stdout || '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{')).pop()); } catch (e) {
  console.error('the driver printed no verdict:\n' + (r.stdout || '') + (r.stderr || ''));
  process.exit(1);
}
assert.equal(out.has, true, 'land.py has no predicate for whether a round publishes a version');
// A. A tooling round that names package.json but carries the base's version publishes nothing, and the check lets it through.
assert.equal(out.tooling_same.stopped, null, 'a tooling round carrying the base version was refused: ' + JSON.stringify(out.tooling_same.stopped));
assert.equal(out.tooling_same.value, null, 'a tooling round carrying the base version got a tag to publish: ' + JSON.stringify(out.tooling_same.value));
assert.match(out.tooling_same.said, /publishes no version/, 'the check did not say it publishes nothing: ' + out.tooling_same.said);
// B. An app round that moved the version is still checked and still publishes.
assert.equal(out.app_moved, true, 'an app round that moved the version is not read as publishing one');
assert.equal(out.no_declare, false, 'a round that does not declare package.json is read as publishing a version');
// C. The release follows the same question: a merge that carries its parent's version publishes nothing.
assert.deepEqual(out.no_release.calls, [], 'a merge carrying its parent\'s version published ' + JSON.stringify(out.no_release.calls));
assert.match(out.no_release.said, /publishes no version/, 'the release did not say why it published nothing: ' + out.no_release.said);
// D. And a merge that introduces a version still publishes.
assert.deepEqual(out.release.calls, ['e'.repeat(40)], 'a merge that introduces a version did not publish: ' + JSON.stringify(out.release.calls));

console.log('PASS a tooling round carrying the base version publishes nothing and is not refused');
console.log('PASS an app round that moved the version is still checked and still publishes');
console.log('PASS a merge carrying its parent version cuts no release, and one that introduces a version does');
