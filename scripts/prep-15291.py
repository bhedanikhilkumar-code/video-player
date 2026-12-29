#!/usr/bin/env python3
"""Round 15291 (w12): the changed-guards pass since 15147 - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '15291'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
HEAD = 'The changed-guards pass since 15147'
SECTION = """
## The changed-guards pass since 15147: forty-five test files moved, ten measured, and the lander's own pipe guard is real

Forty-five files under tests/ changed between 15147 (e73bfde60) and 9c2514cc4. None of them is on the fifty-three, so no red
changed hands - the reds are where they were. Ten of the changed guards were run alone on a clean tree at 9c2514cc4, with
NODE_PATH unset and no landing in the tree:

    round15250-the-guard-phase-does-not-wait-on-a-pipe      rc=0   0 s
    round15270-a-round-with-no-version-refuses-a-published-one  rc=0  35 s
    round15203-a-new-patch-module-does-not-go-in-the-tree   rc=0   1 s
    round15155-a-page-that-will-not-load-is-not-a-conflict  rc=0   6 s
    round12708-two-bundle-rounds-stack-without-lying        rc=0   1 s
    round10809-over-budget-is-a-failure                     rc=0   0 s
    round11608-a-free-round-never-waits-for-the-lock        rc=0   8 s
    round12602-a-corpse-lock-is-broken-from-the-wait        rc=0  12 s
    round9203-every-store-is-cleared-or-kept-on-purpose     rc=0   0 s
    round15195-a-guard-leaves-no-browser-behind             rc=0   0 s

Green says nothing until the subject is broken, and the one worth breaking is 15250: it is the guard over the lander's own
guard phase, the thing that stopped every lane whose gate samples browser guards. Its subject was mutated, not its guard:
`run_guard` in scripts/land.py was put back to `stdout=subprocess.PIPE, stderr=subprocess.PIPE` with `proc.communicate()` -
the shape w4 measured hanging for 11 minutes - and the guard went red at its own 60 s probe timeout, with "the probe has to
run through land.py's own run_guard" and no probe output at all, because the probe never came back. Restored from git, the
tree clean, the same guard green again in 0 s.

That 0 s is the guard working as intended, not a guard that does nothing: the child it launches exits at once and the
grandchild it leaves holding stdout is what the file-backed output refuses to wait for. The mutation is what proves the
0 s is a measurement of the lander rather than of nothing.

The five browser guards among the forty-five were not measured this pass; they cost 20-50 s each and none of them is on the
fifty-three either. They are the next pass.
"""
if HEAD not in text:
    NOTE.write_text(text.rstrip('\n') + '\n' + SECTION, encoding='utf-8')
    print('prep: the register carries the changed-guards pass')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the changed-guards pass since 15147

Ten changed guards measured alone on a clean tree, all green. The one that guards the lander's guard phase was mutated at its
subject - run_guard back to pipes and communicate() - and went red at 60 s, so its 0 s green is a measurement. The five
browser guards among the forty-five wait for the next pass.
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
patch = 'scripts/patch-module-%s.py' % N
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
