#!/usr/bin/env python3
"""Round 14798 (w22) prep: the re-apply writer keeps the tip's rows too."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14798'
PATCH = 'scripts/patch-' + N + '.py'
LAND_PY = 'scripts/land.py'
GUARD = 'tests/round' + N + '-the-reapply-writer-keeps-the-tips-rows.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
HEALTH = 'docs/guard-health.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
SRC = '/workspace/vp-storage/ledgerfloor2'

NOTE_TEXT = """
## The re-apply writer keeps the tip's rows too

Round 14798 (w22), from main. 14784 made merge_ledger_with_tip read its floor from the newest main this landing can name, and
it was not enough: 14792 landed WITH that code and deleted 14784's own row. The landing had hit a moved base, so it came back
through record_in_ledger - the FIRST writer - and that one rebuilds rounds/NUMBERS.md from the tree the prep made. A row that
landed after that tree's base was not in the text, so the write dropped it. On the fleet's usual cadence that is not an edge
case: a landing every two minutes means most landings re-apply, so this was the commoner route of the two.

record_in_ledger now takes the same floor: freshest_tip names the newest main, the tip's rows are the floor, this tree's own
rows are kept on top, and the corrections, the gap fill and this round's row all run on that text. The same no-loss check runs
before the write, so a row that was read cannot go missing quietly.

The guard is the re-apply route's own situation - a local origin/main that is stale, a bare origin two rows ahead of it, and
one call to record_in_ledger - and pins that the rows that landed after the stale ref survive beside this round's row.

Still open, as its own round: the window between the floor read and the merge. A row that lands inside it is in neither the
floor nor the gap fill's subjects, so it survives only if the next landing's fill sees it.
"""

HEALTH_TEXT = """
## A guard that cannot find playwright is not a red guard

After the sandbox restarts, /tmp/np is gone, and every browser guard fails in a fraction of a second with
`Error: Cannot find module 'playwright'` (MODULE_NOT_FOUND from tests/round538-harness.cjs). That is an environment red, not a
regression, and it is cheap to tell apart: a browser guard that fails in under a second has not loaded a page at all.

The modules live in /tmp/pw/node_modules, so a browser sweep runs with:

    export NODE_PATH=/tmp/pw/node_modules

With that set, the same guards pass. A sweep that records MODULE_NOT_FOUND as a guard failure poisons docs/sweeps/<date>.json for
every reader of it, so the run is repeated with NODE_PATH before anything is recorded.
"""


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


BASE = os.environ.get('VP_BASE') or sh('git', 'rev-parse', 'origin/main').stdout.strip()
sh('git', 'reset', '--hard', BASE)
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to ' + BASE, file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

live = open(LAND_PY, encoding='utf-8').read()

anchor = """    try:
        with open(path, encoding='utf-8') as fh:
            body = fh.read()
    except OSError:
        body = LEDGER_HEAD
    # Round 14734 (w22), from main: this is the writer a landing comes back through when its base moved and the round was re-applied"""
add = """    try:
        with open(path, encoding='utf-8') as fh:
            body = fh.read()
    except OSError:
        body = LEDGER_HEAD
    # Round 14798 (w22), from main and 14792: this is the writer a landing comes back through after a re-apply, and it rebuilt
    # the record from the tree the prep made - so a row that landed after that tree's base was not in the text and the write
    # dropped it. 14792 landed with 14784's fix and still deleted 14784's row this way. The floor is the newest main this landing
    # can name, and this tree's own rows are kept on top of it, the same shape the other writer uses.
    _floor_nums = set()
    _source = 'origin/main'
    _tip_sha, _tip_note = freshest_tip(root)
    _source = _tip_sha or 'origin/main'
    print('land: %s, so %s is read from %s' % (_tip_note, LEDGER, _tip_sha[:8] if _tip_sha else _source))
    _tip = subprocess.run(['git', 'show', _source + ':' + LEDGER], cwd=root, capture_output=True, text=True)
    if _tip.returncode == 0 and _tip.stdout:
        _floor = _tip.stdout if _tip.stdout.endswith('\\n') else _tip.stdout + '\\n'
        _floor_nums = set(_l.split('|')[1].strip() for _l in _floor.splitlines()
                          if _l.startswith('|') and _l.count('|') >= 4 and _l.split('|')[1].strip().isdigit())
        _extra = [_l for _l in body.splitlines()
                  if _l.startswith('|') and _l.count('|') >= 4 and _l.split('|')[1].strip().isdigit()
                  and _l.split('|')[1].strip() not in _floor_nums]
        if _extra:
            print('land: this tree carries %d row(s) the newest main does not have, and they are kept: %s'
                  % (len(_extra), ', '.join(_l.split('|')[1].strip() for _l in _extra)))
        body = _floor + ''.join(_l + '\\n' for _l in _extra)
    # Round 14734 (w22), from main: this is the writer a landing comes back through when its base moved and the round was re-applied""".replace('14798', N)
if live.count(anchor) != 1:
    print('prep: the record_in_ledger body anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor, add, 1)

# the two subject reads inside record_in_ledger follow the same source
old_log = """        _subjects = subprocess.run(['git', 'log', 'origin/main', '--format=%ct %s', '-n', '600'], cwd=root,
                                   capture_output=True, text=True, timeout=20)"""
new_log = """        _subjects = subprocess.run(['git', 'log', _source, '--format=%ct %s', '-n', '600'], cwd=root,
                                   capture_output=True, text=True, timeout=20)"""
if live.count(old_log) != 1:
    print('prep: the fixes subject read is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(old_log, new_log, 1)

old_gap = """        _gap_log = subprocess.run(['git', 'log', 'origin/main', '--format=%ct %s', '-n', '600'], cwd=root,
                                  capture_output=True, text=True, timeout=20)"""
new_gap = """        _gap_log = subprocess.run(['git', 'log', _source, '--format=%ct %s', '-n', '600'], cwd=root,
                                  capture_output=True, text=True, timeout=20)"""
if live.count(old_gap) != 1:
    print('prep: the gap fill subject read is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(old_gap, new_gap, 1)

old_tail = """    if not body.endswith('\\n'):
        body += '\\n'
    if not write:"""
new_tail = """    if not body.endswith('\\n'):
        body += '\\n'
    # Round 14798 (w22), from main: the same no-loss check the other writer makes. Every row the floor carried is in the text
    # this landing writes, or the write is not made - a record with a row missing is worse than a landing that stops.
    if _floor_nums:
        _final = set(_l.split('|')[1].strip() for _l in (body + line).splitlines()
                     if _l.startswith('|') and _l.count('|') >= 4 and _l.split('|')[1].strip().isdigit())
        _lost = sorted(_n for _n in _floor_nums if _n not in _final)
        if _lost:
            print('land: %s was read with a row for %s and this write would drop %s, so %s is not written'
                  % (_source, ', '.join(_lost), 'it' if len(_lost) == 1 else 'them', LEDGER))
            return False
    if not write:""".replace('14798', N)
if live.count(old_tail) != 1:
    print('prep: the record_in_ledger write tail is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(old_tail, new_tail, 1)

write(LAND_PY, live)
print('prep: the re-apply writer takes the newest main as its floor')

guard = open(os.path.join(SRC, 'guard.test.cjs'), encoding='utf-8').read().replace('14798', N)
write(GUARD, guard)

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT.replace('14798', N))

health = open(HEALTH, encoding='utf-8').read()
write(HEALTH, health.rstrip('\n') + '\n' + HEALTH_TEXT)

index = open('docs/lane-notes.md', encoding='utf-8').read()
row = re.search(r'\[w22\.md\]\(lane-notes/w22\.md\) \| (\d+) \|', index)
if not row:
    print('prep: no w22 row in docs/lane-notes.md - read it', file=sys.stderr)
    sys.exit(1)
index = index[:row.start(1)] + str(int(row.group(1)) + 1) + index[row.end(1):]
write('docs/lane-notes.md', index)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [LAND_PY, GUARD, NOTE, HEALTH, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))
