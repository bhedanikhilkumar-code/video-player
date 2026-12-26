#!/usr/bin/env python3
"""Round 14708 (w22) prep: the ledger fills a hole with the lane the round itself names."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14708'
PATCH = 'scripts/patch-' + N + '.py'
LAND_PY = 'scripts/land.py'
GUARD = 'tests/round' + N + '-the-ledger-fills-a-hole-with-its-lane.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

NOTE_TEXT = """
## The ledger fills a hole with the lane the round itself names

Round %s (w22). land.py's gap_rows fills a row for every landed round the ledger has none of, and it wrote the lane "?" whenever
the subject carried none - "Round 14678: the storage card's sentence follows a language switch" has no lane in it, so the record
said a round landed and could not say who landed it. Two rows on main are in that state (14663, 14678) and 14683 had no row at
all.

The lane is not missing from the record, only from the subject. Every lane writes its own note under docs/lane-notes/, and the
round's own commit lists the one it touched, so gap_rows now asks the commit when the subject does not say: `lane_of_round` reads
the lane note the round changed and the row carries that lane. A round that touched no lane note still gets "?", which is the
honest answer for it, and the guard pins both halves - 14678's row comes out w17, a round with no lane note comes out "?".

This round also corrects the two "?" rows through REPLACED_ROWS, which is the declaration land.py reads for a row it has to
rewrite, and 14683 gets its row from gap_rows at this landing with the lane its subject already names.
""" % N


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


# Fleet rule (main, 2026-12-27): land.py hands the prep the base the lock holds in VP_BASE; a prep that resets to its own idea
# of origin/main races the lock.
BASE = os.environ.get('VP_BASE') or sh('git', 'rev-parse', 'origin/main').stdout.strip()
sh('git', 'reset', '--hard', BASE)
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to ' + BASE, file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

live = open(LAND_PY, encoding='utf-8').read()

# 1. the helper, before gap_rows.
anchor = 'def gap_rows(subjects, ledger):'
helper = '''LANE_NOTE_FILE = re.compile(r'^docs/lane-notes/([A-Za-z0-9_.-]+)\\.md$')


def lane_of_round(root, number):
    """The lane a landed round ran in, from the lane note its own commit touched.

    Round %s (w22), from main: a subject written as "Round 14678: the storage card's sentence follows a language switch"
    carries no lane, so gap_rows filled the hole with "?" - the ledger said a round landed and could not say who landed it.
    The lane is not missing from the record, only from the subject: every lane writes its own note under docs/lane-notes/, and
    the round's commit lists the one it touched. A round that touched none still gets "?", which is the honest answer there.
    """
    try:
        out = subprocess.run(['git', 'log', 'origin/main', '--format=%%H', '-n', '8',
                              '--fixed-strings', '--grep=Round ' + str(number)],
                             cwd=root, capture_output=True, text=True, timeout=20).stdout
    except Exception:
        return ''
    for sha in out.split():
        try:
            files = subprocess.run(['git', 'show', '--name-only', '--format=', sha],
                                   cwd=root, capture_output=True, text=True, timeout=20).stdout
        except Exception:
            continue
        for name in files.splitlines():
            m = LANE_NOTE_FILE.match(name.strip())
            if m and m.group(1) != '_index':
                return m.group(1)
    return ''


def gap_rows(subjects, ledger, lane_for=None):''' % N
if live.count(anchor) != 1:
    print('prep: the gap_rows signature is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor, helper, 1)

# 2. the lane itself.
old_lane = """        lane = (_lane_in or '?').strip()
        text = 'Round %s (%s): %s' % (_num, lane, _title_in.strip()) if _lane_in else \\
               'Round %s: %s' % (_num, _title_in.strip())"""
new_lane = """        lane = (_lane_in or '').strip()
        if not lane and lane_for:
            try:
                lane = (lane_for(_num) or '').strip()
            except Exception:
                lane = ''
        lane = lane or '?'
        text = 'Round %s (%s): %s' % (_num, lane, _title_in.strip()) if lane != '?' else \\
               'Round %s: %s' % (_num, _title_in.strip())"""
if live.count(old_lane) != 1:
    print('prep: the lane lines are not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(old_lane, new_lane, 1)

# 3. the caller hands the helper in.
old_call = '        for gap in gap_rows(log.stdout, body):'
new_call = '        for gap in gap_rows(log.stdout, body, lane_for=lambda n: lane_of_round(root, n)):'
if live.count(old_call) != 1:
    print('prep: the gap_rows call is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(old_call, new_call, 1)
write(LAND_PY, live)
print('prep: gap_rows asks the round for its lane')

# 4. the guard.
guard = open('/workspace/vp-storage/fixgap/guard.test.cjs', encoding='utf-8').read().replace('14708', N)
write(GUARD, guard)
print('prep: the guard is in place')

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
files = [LAND_PY, GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)

# 5. the two "?" rows this round corrects, declared where land.py reads them.
with open(PATCH, 'a', encoding='utf-8') as fh:
    fh.write('''

# Round %s (w22): the two rows the hole-filler wrote with no lane. land.py reads REPLACED_ROWS from the patch module and rewrites
# a row in place, which is the only way a row correction survives a landing (a diff of rounds/NUMBERS.md does not: the lander
# rebuilds that file from its own base and the patch's rows are dropped).
REPLACED_ROWS = {
    "14663": "| 14663 | w11 | 2026-12-27 | Round 14663: the Rate backlog card names the rows it does not show |",
    "14678": "| 14678 | w17 | 2026-12-27 | Round 14678: the storage card's sentence follows a language switch |",
}
''' % N)
print('prep: REPLACED_ROWS declares the two "?" rows')
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))
