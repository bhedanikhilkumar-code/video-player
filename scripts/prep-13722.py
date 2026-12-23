#!/usr/bin/env python3
"""Round 13722 (w12): the dream orbs label says when the lights come, in English, Hindi and Gujarati.

Re-applies the round onto the tree it is given and prints the plan land.py's --prep reads. A user-facing change, so it derives
the version from the base and the landing cuts the tag.
"""
import glob as _g, io, json, os, re, subprocess, sys

root = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def sh(*a):
    return subprocess.run(a, cwd=root, capture_output=True, text=True)


r0 = sh('git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not fetch origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
r0 = sh('git', 'reset', '--hard', '--quiet', 'origin/main')
if r0.returncode != 0:
    raise SystemExit('prep: could not reset to origin/main: ' + (r0.stdout + r0.stderr).strip()[-300:])
base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
if not base:
    raise SystemExit('prep: no HEAD in ' + root)

_keep = [x for x in sh('git', 'ls-tree', '--name-only', base).stdout.split() if re.match(r'app-\d+\.[0-9a-f]{10}\.js$', x)]
for _f in sorted(_g.glob(os.path.join(root, 'app-*.js'))):
    if os.path.basename(_f) in _keep:
        continue
    if sh('git', 'ls-files', '--error-unmatch', os.path.basename(_f)).returncode == 0:
        continue
    os.remove(_f)
    print('prep: removed an untracked bundle an earlier round left behind: %s' % os.path.basename(_f))

# the patch creates the round's own guard, and an untracked copy of it - left by an earlier run of this same prep - makes
# git apply refuse with "already exists in working directory". The guard is part of the round, so the copy goes.
_guard = 'tests/round13722-the-orbs-label-says-when-they-come.test.cjs'
if os.path.exists(os.path.join(root, _guard)) and sh('git', 'ls-files', '--error-unmatch', _guard).returncode != 0:
    os.remove(os.path.join(root, _guard))
    print('prep: removed the untracked copy of the round\'s own guard so the patch can create it')

MARK = 'Dream orbs (soft lights drift over a video paused for a while)'
idx = os.path.join(root, 'index.html')
have = io.open(idx, encoding='utf-8').read()
if MARK in have:
    print('prep: the label is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13722/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved index.html or the bundle, so '
                         'this needs a re-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('the dream orbs label says the lights come after the video has been paused for a while, in all three columns')

# The ledger row is part of this round's commit, so it is written here rather than at commit time: a row written after the
# gate has hashed the tree makes the finish refuse with "the tree changed since the gate passed", which is exactly what
# happened to this round twice at 21:34 and 22:06.
_row = '| 13722 | w12 | 2026-12-23 | Round 13722 (w12): the dream orbs label says when the lights come, in all three columns |'
_led = os.path.join(root, 'rounds/NUMBERS.md')
_have = io.open(_led, encoding='utf-8').read()
if '| 13722 |' not in _have:
    io.open(_led, 'w', encoding='utf-8', newline='\n').write(_have.rstrip('\n') + '\n' + _row + '\n')
    print('prep: wrote the row for round 13722 into rounds/NUMBERS.md, so the gate and the commit carry the same tree')

_pj = sh('git', 'show', '%s:package.json' % base).stdout
try:
    base_version = json.loads(_pj).get('version')
except ValueError:
    base_version = None
if not base_version:
    raise SystemExit('prep: the base carries no package.json version to derive from')


def _parts(v):
    m = re.match(r'^(\d+)\.(\d+)\.(\d+)$', (v or '').strip())
    if not m:
        raise SystemExit('prep: the base version %r is not major.minor.patch, so the next one cannot be derived' % v)
    return tuple(int(x) for x in m.groups())


_major, _minor, _patch = _parts(base_version)
if _patch != 0:
    print('prep: the base carries %s, a patch step the rule does not make; this landing reads it as %d.%d.0' % (base_version, _major, _minor))
if _minor == 9:
    CLAIMED_VERSION = '%d.0.0' % (_major + 1)
else:
    CLAIMED_VERSION = '%d.%d.0' % (_major, _minor + 1)
print('prep: the base carries %s, so this landing derives %s' % (base_version, CLAIMED_VERSION))
pj = os.path.join(root, 'package.json')
d = json.load(io.open(pj, encoding='utf-8'))
if d.get('version') != CLAIMED_VERSION:
    d['version'] = CLAIMED_VERSION
    io.open(pj, 'w', encoding='utf-8', newline='\n').write(json.dumps(d, indent=2, ensure_ascii=False) + '\n')
    print('prep: package.json version set to %s' % CLAIMED_VERSION)
if json.load(io.open(pj, encoding='utf-8')).get('version') != CLAIMED_VERSION:
    raise SystemExit('prep: package.json does not say %s, so the commit and the tag would disagree' % CLAIMED_VERSION)

_bundles = [x for x in sh('git', 'status', '--porcelain').stdout.splitlines() if re.search(r'app-\d+\.[0-9a-f]{10}\.js$', x)]
files = ['index.html']
files += [l[3:].strip() for l in _bundles if l.startswith('??')]
files += ['scripts/bundles.manifest', 'package.json', 'rounds/NUMBERS.md',
          'tests/round13722-the-orbs-label-says-when-they-come.test.cjs',
          'scripts/prep-13722.py', 'scripts/land-13722.sh', 'scripts/patch-13722.py']
delete = [l[3:].strip() for l in _bundles if l.startswith(' D')]
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13722.py', base, *files, *delete)
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
if delete:
    print('delete ' + ' '.join(delete))
print('patch scripts/patch-13722.py')
