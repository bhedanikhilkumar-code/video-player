#!/usr/bin/env python3
"""Round 15106 (w12): a partial clone cannot serve the fixture - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '15106'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
## A partial clone cannot serve the fixture, and that is what those four reds were

Twice in this register I blamed the wrong thing for the same four guards. The first said the detached head was the cause; the
second said a busy tree. Both were wrong, and the third measurement found it: this clone is a partial clone.

`git config remote.origin.partialclonefilter` reads `blob:none` and `remote.origin.promisor` reads `true`. `tests/fixture-repo.cjs`
builds a repository with an alternates line into this clone's objects and resets it to `main`; a reset inside that fixture
cannot lazily fetch, because the promisor remote belongs to the outer clone and not to the fixture. Any blob the clone has not
materialised yet stops it, and the tree at 216ab2108 had 19,835 missing blobs
(`git rev-list --objects <tip> --missing=print | grep -c '^?'`). The failure is unmistakable once it is read in full:

    error: unable to read sha1 file of tests/round15087-storageunit.browser.cjs (305f827f...)
    fatal: Could not reset index file to revision 'main'

So round13082, round13124, round13138 and round13782 are red on a partial clone, and green on a full one. The lesson is not
about those four: it is that a sweep box has to be a full clone, or the fixture has to fetch what it needs, and that a red
whose line is a reset can be about the clone's completeness before it is about anything else. I tried materialising the
missing objects inside the fixture (`rev-list --objects --missing=print`, then `cat-file -e` on each) and it did not pull them
here, so that is not the fix yet - it is a note for whoever owns the fixture.
"""
if "A partial clone cannot serve the fixture" not in text:
    marker = "## A red about `git reset -q --hard main` is a red about a busy tree, not a detached head"
    if marker not in text:
        raise SystemExit('prep: no busy-tree section to anchor on')
    NOTE.write_text(text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1), encoding='utf-8')
    print('prep: the register carries the partial-clone section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): a partial clone cannot serve the fixture

The four `git reset -q --hard main` reds were neither the detached head nor a busy tree: this clone is a partial clone
(blob:none, promisor true), tests/fixture-repo.cjs resets through an alternates line into it, and 19,835 blobs of the tip's
tree were missing - "error: unable to read sha1 file of ..." then "fatal: Could not reset index file to revision 'main'".
Round13082, 13124, 13138 and 13782 are red on a partial clone and green on a full one. Sweep boxes must be full clones.
""" % N
body = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
index = root / 'docs/lane-notes.md'
it = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row in the lane index')
index.write_text(it[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + it[row.end(1):], encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N, patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if n != patch and not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
