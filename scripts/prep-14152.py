#!/usr/bin/env python3
"""Round 14152 (w22) prep: the release trail runs on every release."""
import hashlib, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14152'
PAYLOAD = '/workspace/vp-storage/wiring'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round' + N + '-the-release-trail-runs-on-every-release.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
CHECK = 'scripts/check-release-trail.py'
WORKFLOW = '.github/workflows/package-release.yml'
ROW_OLD = 'w22.md) | 6 |'
ROW_NEW = 'w22.md) | 7 |'

NOTE_TEXT = """
## The release trail runs on every release

Round %s (w22). Round 14144 wrote the check and landed it with two columns that read "not asked" on every run: the code set
both lookups to None unless a file handed them in, so the sentence in its own docstring - "without them the script asks
GitHub and the registry itself" - was not true, and the one question the check exists for could never be answered where it
matters. `--ask` makes it true: `gh release list` for the releases, `npm view` for each tagged version, and anything that is
not a definite E404 reported as unknown rather than as a hole. The two binaries can be pointed at by path (VP_GH_BIN,
VP_NPM_BIN), which is how the guard drives them.

The rule is enforced in the one place a release runs: `.github/workflows/package-release.yml` now ends with a step that runs
the check over the last twelve app rounds. It runs after the publish, so a hole in an older round turns the run red with the
round named and never blocks a release that has already been built.

Guard: `%s`, five cases - the workflow runs the check after the publish and passes --ask; a tagged round with no release is
named; a version the registry does not hold is a hole; a refused registry read is unknown, not a hole; a whole trail passes
and says how many rounds it checked.
""" % (N, GUARD)


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


sh('git', 'reset', '--hard', 'origin/main')
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to origin/main', file=sys.stderr)
    sys.exit(1)

for stale in (GUARD, PATCH):
    if os.path.exists(stale):
        os.remove(stale)

for src, dst in ((os.path.join(PAYLOAD, 'check-release-trail.py'), CHECK),
                 (os.path.join(PAYLOAD, 'package-release.yml'), WORKFLOW)):
    shutil.copyfile(src, dst)
    print('prep: wrote ' + dst)

guard = open(os.path.join(PAYLOAD, 'guard-trail-wired.test.cjs'), encoding='utf-8').read().replace('ROUND', N)
write(GUARD, guard)

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT)

index = open('docs/lane-notes.md', encoding='utf-8').read()
if ROW_OLD in index:
    index = index.replace(ROW_OLD, ROW_NEW, 1)
    m = re.search(r'sum to (\d+) sections', index)
    if m:
        index = index[:m.start(1)] + str(int(m.group(1)) + 1) + index[m.end(1):]
    write('docs/lane-notes.md', index)
elif ROW_NEW not in index:
    print('prep: the w22 row in docs/lane-notes.md is neither 6 nor 7 sections - read it', file=sys.stderr)
    sys.exit(1)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [CHECK, WORKFLOW, GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
led = sh('git', 'show', 'HEAD:rounds/NUMBERS.md').stdout
open(PATCH, 'a', encoding='utf-8').write('BASEFILE_%d = "rounds/NUMBERS.md %s"\n'
                                         % (len(files), hashlib.sha256(led.encode()).hexdigest()))
print('base ' + base)
print('files ' + ' '.join(files + ['rounds/NUMBERS.md', PATCH]))
