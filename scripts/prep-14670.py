#!/usr/bin/env python3
"""Round 14670 (w22) prep: the 8578 gate-order guard finds the gate call by its name, not by its argument tail."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14670'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round8578-the-gate-gates-the-tree-that-gets-committed.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

NOTE_TEXT = """
## The 8578 gate-order guard finds the gate call by its name, not by its argument tail

Round %s (w22). Red on main at the last check: the re-applied tree is gated after --reapply produced it. Both gate calls were
found by a string that ended in the call's closing paren, `env, 'the re-applied tree')` and `env, 'the re-prepped tree')`, and
land.py's gate call has since grown an argument after the tree it names (`declare_version_fix=True`). The paren moved, both
lookups returned 0, and the ordering check failed on text rather than on order.

Each side is now found by the part that says what it is - `env, 'the re-applied tree'` - so a further argument cannot move it,
and a real reordering still fails. The comment beside it already said this about the re-apply call itself (round 13340 moved it
off `args.patch`); the gate calls were the half that had not been moved yet.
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
pairs = [
    ('const reapplyGate = lineOf("env, \'the re-applied tree\')");',
     'const reapplyGate = lineOf("env, \'the re-applied tree\'");'),
    ('const rePrepGate = lineOf("env, \'the re-prepped tree\')");',
     'const rePrepGate = lineOf("env, \'the re-prepped tree\'");'),
]
for old, new in pairs:
    if live.count(old) != 1:
        print('prep: marker line not found exactly once: ' + old, file=sys.stderr)
        sys.exit(1)
    live = live.replace(old, new, 1)

anchor = "const reapplyCall = lineOf('= run_reapply(');"
add = ("// Round %s (w22): a call gains arguments, and these two markers ended in the call's closing paren, so land.py growing\n"
       "// `declare_version_fix=True` after the tree name moved them to zero and this check failed on text rather than on order.\n"
       "// Each side is found by the part that names it; the ordering is what is asserted.\n") % N
if live.count(anchor) != 1:
    print('prep: the re-apply call marker is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor, add + anchor, 1)
write(GUARD, live)
print('prep: the gate markers name the call, not its argument tail')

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
