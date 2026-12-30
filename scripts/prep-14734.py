#!/usr/bin/env python3
"""Round 14734 (w22) prep: the first ledger writer corrects a "?" row too."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14734'
PATCH = 'scripts/patch-' + N + '.py'
LAND_PY = 'scripts/land.py'
GUARD = 'tests/round' + N + '-the-first-ledger-writer-corrects-a-row-with-no-lane.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

NOTE_TEXT = """
## The first ledger writer corrects a "?" row too

Round %s (w22), from main. 14726 added the correction to merge_ledger_with_tip, and it did not reach the file: the landing that
carried it hit a moved base, re-applied onto the new one, rebuilt rounds/NUMBERS.md from the tree the prep made, and came back
through record_in_ledger - the FIRST writer, the one that puts the round's own row in before the gate. That writer appended the
row and nothing else, so the corrections printed in the aborted attempt were gone by the commit, and 14576, 14605, 14642 and
14712 stayed "?" on main.

The correction now runs in both writers, through the same gap_row_fixes and the same lane_of_round. The guard drives
record_in_ledger in a throwaway repository - the re-apply writer's own situation, a file that carries the "?" row and nothing
else - and pins both halves: the row is corrected to the lane its round names, and the round's own row is still written beside it.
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
anchor = """    except OSError:
        body = LEDGER_HEAD
    if line in body:
        return False"""
add = """    except OSError:
        body = LEDGER_HEAD
    # Round %s (w22), from main: this is the writer a landing comes back through when its base moved and the round was re-applied
    # onto the new one - the file is rebuilt from the tree the prep made, and the corrections merge_ledger_with_tip printed died
    # with that tree. The same correction runs here, so a "?" row is fixed whichever writer the landing ends on.
    try:
        _subjects = subprocess.run(['git', 'log', 'origin/main', '--format=%%ct %%s', '-n', '600'], cwd=root,
                                   capture_output=True, text=True, timeout=20)
        if _subjects.returncode == 0:
            _fixes = gap_row_fixes(_subjects.stdout, body, lane_for=lambda n: lane_of_round(root, n))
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
                body = '\\n'.join(_kept).rstrip('\\n') + '\\n'
    except Exception:
        pass
    if line in body:
        return False""" % N
if live.count(anchor) != 1:
    print('prep: the record_in_ledger anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
write(LAND_PY, live.replace(anchor, add, 1))
print('prep: the first writer corrects a "?" row')

guard = open('/workspace/vp-storage/fixwriter/guard.test.cjs', encoding='utf-8').read().replace('14734', N)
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
