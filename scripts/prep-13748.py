#!/usr/bin/env python3
"""Round 13748 (w12): every prep in the repo leaves the version to the landing, and the guard checks all fifty.

Re-applies onto the tree it is given and prints the plan land.py's --prep reads. Tooling: no package.json, no tag.
"""
import io, os, re, subprocess, sys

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

# the patch creates the round's own guard, and an untracked copy left by an earlier run of this prep makes git apply refuse
# with "already exists in working directory"; the guard is part of the round, so the copy goes
_guard = 'tests/round13748-a-prep-leaves-the-version-and-the-row-to-the-landing.test.cjs'
if os.path.exists(os.path.join(root, _guard)) and sh('git', 'ls-files', '--error-unmatch', _guard).returncode != 0:
    os.remove(os.path.join(root, _guard))
    print('prep: removed the untracked copy of the round\'s own guard so the patch can create it')

MARK = 'The sweep, 2026-12-23: thirteen of the fifty preps'
have = io.open(os.path.join(root, 'docs/lane-notes/launching.md'), encoding='utf-8').read()
if MARK in have:
    print('prep: the note is already on this tree')
else:
    patch = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'round.patch')
    if not os.path.exists(patch):
        patch = '/downloads/claim-13748/round.patch'
    r = sh('git', 'apply', '--verbose', patch)
    if r.returncode != 0:
        raise SystemExit('prep: the round\'s diff did not apply to %s - another round has moved one of these files, so this '
                         'needs a re-apply by hand rather than a force: %s' % (base[:8], (r.stdout + r.stderr).strip()[-500:]))
    print('thirteen preps no longer write a version, and the guard now checks all fifty')

sections = len(re.findall(r'^## ', io.open(os.path.join(root, 'docs/lane-notes/launching.md'), encoding='utf-8').read(), re.M))
index = os.path.join(root, 'docs/lane-notes.md')
body = io.open(index, encoding='utf-8').read()
row = re.search(r'^\| \[launching\.md\]\(lane-notes/launching\.md\) \| (\d+) \|', body, re.M)
if row:
    if int(row.group(1)) != sections:
        body = body[:row.start(1)] + str(sections) + body[row.end(1):]
        print('prep: the launching.md row now states %d sections (was %s)' % (sections, row.group(1)))
    else:
        print('prep: the launching.md row already states %d sections' % sections)
else:
    raise SystemExit('prep: docs/lane-notes.md has no row for launching.md, and this round does not create one')
rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', body, re.M)]
tot = re.search(r'sum to (\d+) sections', body, re.M)
if not tot:
    raise SystemExit('prep: the index total sentence is missing from docs/lane-notes.md')
if int(tot.group(1)) != sum(rows):
    body = body[:tot.start(1)] + str(sum(rows)) + body[tot.end(1):]
    print('prep: the index total now says %d, the sum of the rows (was %s)' % (sum(rows), tot.group(1)))
io.open(index, 'w', encoding='utf-8', newline='\n').write(body)

# this round's own promise, checked on the tree it just made: no prep in the repo writes a version or a row
import glob as _glob
_bad = []
for _p in sorted(_glob.glob(os.path.join(root, 'scripts/prep-*.py'))):
    f = os.path.basename(_p)
    s = io.open(_p, encoding='utf-8').read()
    if re.search(r"\[\s*['\"]version['\"]\s*\]\s*=", s) or re.search(r"NUMBERS\.md[^)]*['\"]w['\"]", s):
        _bad.append(f)
if _bad:
    raise SystemExit('prep: these preps still write the version or the row: ' + ', '.join(_bad))
print('prep: none of the %d preps in this tree writes the version or the ledger row' % len(_glob.glob(os.path.join(root, 'scripts/prep-*.py'))))
print('prep: this round is tooling (preps and lane notes), so it declares no version and cuts no tag')

files = ['docs/lane-notes/launching.md',
         'scripts/prep-13193.py', 'scripts/prep-13210.py', 'scripts/prep-13217.py', 'scripts/prep-13219.py',
         'scripts/prep-13229.py', 'scripts/prep-13292.py', 'scripts/prep-13295.py', 'scripts/prep-13317.py',
         'scripts/prep-13318.py', 'scripts/prep-13329.py', 'scripts/prep-13360.py', 'scripts/prep-13372.py',
         'scripts/prep-13374.py',
         'tests/round13746-a-prep-leaves-the-version-and-the-row-to-the-landing.test.cjs',
         'scripts/prep-13748.py', 'scripts/land-13748.sh', 'scripts/patch-13748.py']
mk = sh('python3', 'scripts/mkpatch.py', 'scripts/patch-13748.py', base, *[f for f in files if f != 'scripts/patch-13748.py'])
if mk.returncode != 0:
    raise SystemExit('prep: mkpatch failed: ' + (mk.stdout + mk.stderr).strip()[-400:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-13748.py')
