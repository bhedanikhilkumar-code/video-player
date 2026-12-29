#!/usr/bin/env python3
"""Round 14232 (w22) prep: a hole in the trail is named in the release summary."""
import hashlib, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14232'
PAYLOAD = '/workspace/vp-storage/summary'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round' + N + '-a-trail-hole-is-named-in-the-release-summary.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
WORKFLOW = '.github/workflows/package-release.yml'
ROW_OLD = 'w22.md) | 10 |'
ROW_NEW = 'w22.md) | 11 |'

NOTE_TEXT = """
## A trail hole is named in the release summary

Round %s (w22). The release job ran the check, so a hole made the run red - and the reason lived in a log, a couple of hundred
lines above the red mark, which is not where anyone reads a release. The step now keeps the check's output, and when the check
fails it writes a section into the run's own summary: the round and the sentence that names the hole, plus what a declared
exception is, so the reader knows the two kinds apart. The failing exit code is kept, so the run is red for the same reason the
check was.

Guard: `%s`, two cases - a failing check writes the round into the summary and leaves the step red; a clean trail writes nothing
and leaves it green. The check is replaced by a fixture, so the guard never asks GitHub anything.
""" % (N, GUARD)


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


sh('git', 'reset', '--hard', 'origin/main')
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to origin/main', file=sys.stderr)
    sys.exit(1)
for stale in (GUARD, PATCH):
    if os.path.exists(stale):
        os.remove(stale)

# Round NEXT (w22): a whole-file copy of a shared workflow would revert whatever another lane changed in it between the
# payload being written and this prep running, so the block is replaced in place and the anchor is asserted first.
ANCHOR = ('          python3 scripts/check-release-trail.py --count 25 --ask --github-repo "${{ github.repository }}"')
live = open(WORKFLOW, encoding='utf-8').read()
payload = open(os.path.join(PAYLOAD, 'package-release.yml'), encoding='utf-8').read()
NEW_BLOCK_START = '          set +e\n'
start = payload.index(NEW_BLOCK_START)
end = payload.index('          fi\n', payload.index('exit "$code"')) + len('          fi')
block = payload[start:end]
if live.count(ANCHOR) != 1:
    print('prep: package-release.yml on main does not carry the trail step exactly once - read it', file=sys.stderr)
    sys.exit(1)
write(WORKFLOW, live.replace(ANCHOR, block, 1))
print('prep: replaced the trail step in ' + WORKFLOW)
guard = open(os.path.join(PAYLOAD, 'guard-trail-summary.test.cjs'), encoding='utf-8').read().replace('ROUND', N)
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
    print('prep: the w22 row in docs/lane-notes.md is neither 10 nor 11 sections - read it', file=sys.stderr)
    sys.exit(1)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [WORKFLOW, GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
# Round NEXT (w22), fleet rule: the lander writes the ledger row, so this prep neither declares the file nor carries it.
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))
