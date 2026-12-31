#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round w13e (w13), from main: the version is written after the LAST prep, not before the in-lock re-apply.
//
// put_version_in_tree runs once, after the first prep and before the gate. When the base moves, the round is re-applied
// inside the lock - and a prep that resets package.json takes that write with it, so the commit carries the base's version
// and no tag or Release is cut. 14496, 14453 and 14492 all landed that way: every one of them waited for the lock, and every
// one was reported as landed. Main's order is the fix: re-apply the prep, compare the bytes, write the version, commit,
// merge.
//
// This drives land.reestablish_version_after_prep on a real repository whose prep reset package.json, and then commits the
// tree and reads the version back out of the commit - the fixture main asked for: the prep resets the file, and the landing's
// version still reaches the commit.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, io, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)


def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)


def write(path, text):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    io.open(path, 'w', encoding='utf-8').write(text)


def repo(version):
    d = tempfile.mkdtemp(prefix='round-latever-')
    sh('git', 'init', '-q', d)
    sh('git', 'config', 'user.email', 'g@example.invalid', cwd=d)
    sh('git', 'config', 'user.name', 'g', cwd=d)
    write(os.path.join(d, 'package.json'), json.dumps({'name': 'vp', 'version': version}, indent=2) + '\n')
    write(os.path.join(d, 'scripts', 'x.py'), 'x = 1\n')
    sh('git', 'add', '-A', cwd=d)
    sh('git', 'commit', '-qm', 'base', cwd=d)
    return d, sh('git', 'rev-parse', 'HEAD', cwd=d).stdout.strip()


def version_of(path):
    return json.load(io.open(path, encoding='utf-8')).get('version')


def run(fn):
    out = io.StringIO()
    real = sys.stdout
    sys.stdout = out
    try:
        wrote = fn()
        code = 0
    except SystemExit as e:
        wrote, code = None, e.code
    finally:
        sys.stdout = real
    return {'wrote': wrote, 'code': code, 'said': out.getvalue()}


result = {}
land._CLAIMED_VERSION = 'v92.7'
land._ALLOCATED_VERSION = 'v92.7'

# 1. The prep reset package.json to the base's version, inside the lock. The write happens after it, and the commit carries
#    the version the landing allocated - read back out of the commit, not out of the worktree.
d, base = repo('92.6.0')
write(os.path.join(d, 'package.json'), json.dumps({'name': 'vp', 'version': '92.6.0'}, indent=2) + '\n')
r = run(lambda: land.reestablish_version_after_prep(d, base, ['package.json', 'scripts/x.py']))
worktree = version_of(os.path.join(d, 'package.json'))
sh('git', 'add', '-A', cwd=d)
sh('git', 'commit', '-qm', 'round', cwd=d)
committed = json.loads(sh('git', 'show', 'HEAD:package.json', cwd=d).stdout).get('version')
result['reset'] = {'wrote': r['wrote'], 'code': r['code'], 'said': r['said'], 'worktree': worktree, 'committed': committed}

# 2. A tree that already carries the version is left alone: the fast path must not print a step it did not take, and must
#    not rewrite the file.
before = io.open(os.path.join(d, 'package.json'), encoding='utf-8').read()
r = run(lambda: land.reestablish_version_after_prep(d, base, ['package.json']))
result['again'] = {'wrote': r['wrote'], 'said': r['said'],
                'same': io.open(os.path.join(d, 'package.json'), encoding='utf-8').read() == before}

# 3. A round that claims no version writes nothing at all.
land._CLAIMED_VERSION = None
land._ALLOCATED_VERSION = None
d3, base3 = repo('92.6.0')
r = run(lambda: land.reestablish_version_after_prep(d3, base3, ['package.json']))
result['no_claim'] = {'wrote': r['wrote'], 'said': r['said'], 'version': version_of(os.path.join(d3, 'package.json'))}

print(json.dumps(result))
`;

const run = spawnSync('python3', ['-c', DRIVER, LAND], { encoding: 'utf8', timeout: 120000 });
assert.equal(run.status, 0, 'the driver failed:\n' + (run.stderr || '').slice(-3000));
const r = JSON.parse(run.stdout.trim().split('\n').pop());

// 1. Main's fixture: the prep reset the file, the landing's version still reaches the commit.
assert.equal(r.reset.worktree, '92.7.0', 'the write happens after the prep that reset the file');
assert.equal(r.reset.committed, '92.7.0', 'and the commit carries it, not the base\'s 92.6.0');
assert.equal(r.reset.wrote, 'package.json', 'the path it wrote is reported, so the caller can carry it');
assert.match(r.reset.said,
  /the version is written after the last prep, so the commit this landing makes carries 92\.7\.0 rather than the base's v92\.6/,
  'the landing says the step it took, with both numbers: ' + String(r.reset.said).slice(0, 400));

// 2. Idempotent: nothing written, nothing said, bytes untouched.
assert.equal(r.again.wrote, null, 'a tree that already carries the version writes nothing');
assert.equal(r.again.said.trim(), '', 'and the fast path prints no step it did not take');
assert.equal(r.again.same, true, 'the file is byte-for-byte the same');

// 3. A round that claims no version is not this round's business.
assert.equal(r.no_claim.wrote, null, 'no claim, no write');
assert.equal(r.no_claim.version, '92.6.0', 'the file is left exactly as the prep left it');

console.log('round w13e guard: the version is written after the last prep, so a prep that resets package.json cannot take '
  + 'the landing\'s version out of the commit');
