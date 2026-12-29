#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 14151 (w4), tooling: the ref, the tree and the base are read together, and the landing says which version wins.
//
// w13's measurement on 14086: the base already carried 79.9.0 and the landing went on to merge, because the landing compared the
// tree's version with the number it was about to write and never with the ref that named it. Three records, no comparison, and a
// sentence nobody could act on. This drives put_version_in_tree - the write - in the three shapes the records can take.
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
    d = tempfile.mkdtemp(prefix='round-versync-')
    sh('git', 'init', '-q', d)
    sh('git', 'config', 'user.email', 'g@example.invalid', cwd=d)
    sh('git', 'config', 'user.name', 'g', cwd=d)
    open(os.path.join(d, 'package.json'), 'w').write(json.dumps({'name': 'video-player', 'version': base_version}) + '\n')
    sh('git', 'add', '-A', cwd=d)
    sh('git', 'commit', '-qm', 'base', cwd=d)
    base = sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip()
    if tree_version != base_version:
        open(os.path.join(d, 'package.json'), 'w').write(json.dumps({'name': 'video-player', 'version': tree_version}) + '\n')
    return d, base

def run(base_version, tree_version, claimed, keeps=False):
    d, base = repo(base_version, tree_version)
    land._CLAIMED_VERSION = claimed
    land._ALLOCATED_VERSION = claimed
    land._KEEPS_ROUND_VERSION = keeps
    land._DECLARES_VERSION = True
    land.tags_on_origin = lambda root: set()
    out = {'wrote': None, 'file': None, 'said': ''}
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            out['wrote'] = land.put_version_in_tree(d, base)
        out['file'] = json.load(open(os.path.join(d, 'package.json'))).get('version')
    except BaseException as e:
        out['wrote'] = 'raised ' + type(e).__name__ + ': ' + str(e)[:160]
    finally:
        out['said'] = buf.getvalue().strip()
        sh('rm', '-rf', d)
    return out

print(json.dumps({
    'has': hasattr(land, 'version_records_note'),
    'agree': run('78.9.0', '79.9.0', 'v79.9'),
    'base': run('78.9.0', '78.9.0', 'v79.9'),
    'own': run('78.9.0', '79.8.0', 'v79.9'),
}))
`;

const r = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 90000 });
let out;
try { out = JSON.parse((r.stdout || '').split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{')).pop()); } catch (e) {
  console.error('the driver printed no verdict:\n' + (r.stdout || '') + (r.stderr || ''));
  process.exit(1);
}
assert.equal(out.has, true, 'land.py reads the three version records nowhere together');
// A. The ref and the tree agree: one version, nothing duplicated, and the round keeps its own bytes.
assert.match(out.agree.said, /agree on v79\.9 - one version, and nothing is duplicated/, 'the agreeing case does not say there is one version: ' + out.agree.said);
assert.equal(out.agree.file, '79.9.0', 'the agreeing case changed the file to ' + out.agree.file);
assert.equal(out.agree.wrote, null, 'the agreeing case wrote ' + JSON.stringify(out.agree.wrote));
// B. The tree still carries the base's version: the landing writes the ref's, and says so.
assert.match(out.base.said, /the tree still carries the base's 78\.9\.0, so this landing writes v79\.9/, 'the base case does not say which wins: ' + out.base.said);
assert.equal(out.base.file, '79.9.0', 'the base case wrote ' + out.base.file);
// C. The round set its own number: the sentence names both and says which one the landing writes.
assert.match(out.own.said, /the ref names v79\.9 and the tree carries 79\.8\.0/, 'the disagreement is not named: ' + out.own.said);
assert.match(out.own.said, /this landing writes v79\.9 over it/, 'the disagreement does not say which wins: ' + out.own.said);

console.log('PASS a ref and a tree that agree are one version, with nothing duplicated');
console.log('PASS a tree still carrying the base version is told the landing writes the ref\'s');
console.log('PASS a round that set its own number is told which one the landing writes over it');
