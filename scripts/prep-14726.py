#!/usr/bin/env python3
"""Round 14726 (w22) prep: a "?" row is corrected to the lane its round names."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14726'
PATCH = 'scripts/patch-' + N + '.py'
LAND_PY = 'scripts/land.py'
GUARD = 'tests/round' + N + '-a-row-with-no-lane-is-corrected-to-the-one-its-round-names.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

NOTE_TEXT = """
## A row with no lane is corrected to the one its round names

Round %s (w22), from main. gap_rows fills a row for a landed round the ledger has none of, and it skips a number the ledger
already has - so a row the hole-filler wrote as "?" stays "?" for ever. That was a chase: 14663, 14678, 14692 and 14712 each
needed a round of its own with REPLACED_ROWS by hand, and the next hole reopened it.

gap_row_fixes is the other half. In the same write that fills the holes, a row whose lane is empty or "?" is rewritten to the lane
the round's own commit names, through the same lane_of_round the fill uses. A round whose commit touched no lane note keeps its
"?": the guard pins both halves, because a guess in the ledger is worse than a gap that says so.
""" % N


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

# 1. the correction function, right after gap_rows.
anchor = '\n\ndef verify_committed_ledger(root, sha, patches):'
helper = '''

def gap_row_fixes(subjects, ledger, lane_for=None):
    """The rows the ledger has with no lane, corrected where the round's own commit names one.

    Round %s (w22), from main: gap_rows fills a hole and skips a number the ledger already has, so a row the hole-filler wrote as
    "?" stayed "?" for ever - 14663, 14678, 14692 and 14712 each needed a round with REPLACED_ROWS by hand, and the next hole
    reopened the chase. The lane is derivable the same way the fill derives it, so the correction belongs in the same write. A
    round whose commit touched no lane note is left alone: a guess in the ledger is worse than a gap that says so.
    """
    if not lane_for:
        return {}
    rows = {}
    for line in ledger.splitlines():
        if line.startswith('|') and line.count('|') >= 4:
            _cells = line.split('|')
            if _cells[1].strip().isdigit():
                rows[_cells[1].strip()] = _cells
    out = {}
    for line in subjects.splitlines():
        parts = line.split(' ', 1)
        if len(parts) < 2:
            continue
        _p = round_parts(parts[1])
        if not _p:
            continue
        _num, _lane_in, _title_in = _p
        if (_lane_in or '').strip():
            continue
        _cells = rows.get(_num)
        if not _cells or len(_cells) < 5:
            continue
        if _cells[2].strip() not in ('', '?'):
            continue
        try:
            lane = (lane_for(_num) or '').strip()
        except Exception:
            lane = ''
        if not lane or lane == '?':
            continue
        _cells[2] = ' ' + lane + ' '
        out[_num] = '|'.join(_cells)
    return out


def verify_committed_ledger(root, sha, patches):''' % N
if live.count(anchor) != 1:
    print('prep: the verify_committed_ledger anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor, helper, 1)

# 2. the caller applies them in the same write that fills the holes.
old_fill = """            body += gap + '\\n'
            seen.add(gap_number)
            added = True"""
new_fill = """            body += gap + '\\n'
            seen.add(gap_number)
            added = True
        # Round %s (w22), from main: the fill skips a number the ledger already has, so a row written as "?" was never corrected
        # by it. Where the round's own commit names a lane, the row is corrected here, in the same write.
        _fixes = gap_row_fixes(log.stdout, body, lane_for=lambda n: lane_of_round(root, n))
        if _fixes:
            _kept = []
            for _l in body.splitlines():
                _num = _l.split('|')[1].strip() if (_l.startswith('|') and _l.count('|') >= 4) else ''
                if _num and _num in _fixes:
                    print('land: row %%s named no lane, and the round itself names %%s - the row is corrected here'
                          %% (_num, _fixes[_num].split('|')[2].strip()))
                    _kept.append(_fixes[_num])
                else:
                    _kept.append(_l)
            body = '\\n'.join(_kept).rstrip('\\n') + '\\n'""" % N
if live.count(old_fill) != 1:
    print('prep: the gap-fill tail is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(old_fill, new_fill, 1)
write(LAND_PY, live)
print('prep: gap_row_fixes corrects a "?" row in the same write')

guard = open('/workspace/vp-storage/fixtreadmill/guard.test.cjs', encoding='utf-8').read().replace('14726', N)
write(GUARD, guard)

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
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))
