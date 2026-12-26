#!/usr/bin/env python3
"""Round 14673 (w22) prep: the 9351 source-reader rule knows the Python fixture writer's shape too."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14673'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round9351-no-test-reads-index-html-directly.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

NOTE_TEXT = """
## The 9351 source-reader rule knows the Python fixture writer's shape too

Round %s (w22). Red on main on one offender: round14516-bundle-pointers-regenerated-from-the-tree.test.cjs:50. That file is not a
source reader - it builds a temporary repository, writes its own index.html into it and drives the bundle-pointer tool against
that tree, which is the shape round 8587 already exempts. The exemption was spelled in the one language it was written in:
mkdtempSync plus writeFileSync. round14516 is a Python test, so its tempfile.mkdtemp and its own write() helper went unseen, and a
fixture writer was counted as a test measuring the app's page.

The shape now has its Python spelling as well, so the rule stays a shape rather than growing a name - which is what this guard's
own comment says a list of names does.
""" % N


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


sh('git', 'reset', '--hard', 'origin/main')
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to origin/main', file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

live = open(GUARD, encoding='utf-8').read()
anchor = "  if (/mkdtempSync/.test(src) && /writeFileSync\\([^)]*index\\.html/.test(src)) continue;\n"
add = ("  // Round %s (w22): the same shape in Python's spelling. round14516 builds a temporary repository with tempfile.mkdtemp,\n"
       "  // writes its own index.html into it and drives the bundle-pointer tool against that tree - a fixture writer, not a test\n"
       "  // that measures the app's page. The exemption was written in the one language it was first needed in, and a Python\n"
       "  // fixture writer read as an offender.\n"
       "  if (/tempfile\\.mkdtemp/.test(src) && /write\\([^)]*index\\.html/.test(src)) continue;\n") % N
if live.count(anchor) != 1:
    print('prep: the JS fixture-writer exemption is not there exactly once', file=sys.stderr)
    sys.exit(1)
write(GUARD, live.replace(anchor, anchor + add, 1))
print('prep: the rule knows the Python fixture writer')

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT)

index = open('docs/lane-notes.md', encoding='utf-8').read()
row = re.search(r'\[w22\.md\]\(lane-notes/w22\.md\) \| (\d+) \|', index)
if not row:
    print('prep: no w22 row in docs/lane-notes.md - read it', file=sys.stderr)
    sys.exit(1)
index = index[:row.start(1)] + str(int(row.group(1)) + 1) + index[row.end(1):]
write('docs/lane-notes.md', index)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))
