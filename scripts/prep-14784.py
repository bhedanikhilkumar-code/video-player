#!/usr/bin/env python3
"""Round 14784 (w22) prep: the ledger is read from the tip it is written on."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14784'
PATCH = 'scripts/patch-' + N + '.py'
LAND_PY = 'scripts/land.py'
GUARD = 'tests/round' + N + '-the-ledger-is-read-from-the-tip-it-is-written-on.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
SRC = '/workspace/vp-storage/tiptip'

NOTE_TEXT = """
## The ledger is read from the tip it is written on

Round 14784 (w22), from main. rounds/NUMBERS.md is written as the tip's copy plus this round's row, and the tip it read was
origin/main as this landing's own fetch had left it. A round that merged after that fetch was not in the copy, so the write
deleted its row. In the half hour before this round that happened seven times, once per landing: 14760 deleted 14773's and
14781's rows at 03:15:24, 14774 deleted 14775's, 14776 deleted 14772's, 14769 deleted 14764's, 14766 deleted 14713's, 14751
deleted 14732's. The next landing's gap fill restores most of them, which is why this looked self-healing - but the tail of a
quiet fleet keeps its holes, and two of those (14773, 14781) were still missing when this round was built.

The floor is now read from the newest sha of origin's main this landing can name: ls-remote gives the name, and the object
comes through a fetch into refs/vp/ledger-tip. refs/remotes/origin/main is deliberately not moved - the base check reads that
ref, and a ledger read must not tell a landing its base has moved, or every landing would re-apply onto a base that moved
only because this function looked at it. The sha that was read is printed, so a landing's own log says which copy of the
record it wrote. A fetch that fails falls back to the ref already here and says so, the way the post-merge audit does.

The write is also checked against what it read, which is the part that would have caught this from the other side: every row
in the floor, and every row this tree already had, is either in the text or declared deleted. Anything else is a lossy write,
and the landing refuses rather than commit a record with a row missing.

The guard is the shape that cost the rows: a local origin/main that is stale, a bare origin two rows ahead of it, and one
write. All four rows survive - the one already there, the two that landed after the stale ref, and this round's own - and a
declared deletion still removes exactly the row it names.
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

FRESH = '''def freshest_tip(root, timeout=45):
    """The newest sha of origin's main this landing can name, and a line saying how it got it.

    Round 14784 (w22), from main. The ledger is written as the tip's copy plus this round's row, and the tip it read was
    origin/main as this landing's own fetch left it. A round that merged after that fetch was not in the copy, so the write
    deleted its row: in the half hour before this round, 14760 deleted 14773's and 14781's rows, and the landing before each
    of those did the same to the round just before it - seven deletions in thirty minutes. The next landing's gap fill
    restores most of them, which is why it looked self-healing; the tail of a quiet fleet keeps its holes.

    The name comes from ls-remote and the object from a fetch into refs/vp/ledger-tip, so refs/remotes/origin/main is not
    moved: the base check reads that ref, and a ledger read must not tell a landing its base has moved. Anything that fails
    returns None and says so, and the caller reads the ref it already has - the way the post-merge audit does.
    """
    def _run(cmd, seconds):
        try:
            return subprocess.run(cmd, cwd=root, capture_output=True, text=True, timeout=seconds)
        except (subprocess.TimeoutExpired, OSError):
            return None

    ls = _run(['git', 'ls-remote', 'origin', 'refs/heads/main'], timeout)
    if ls is None or ls.returncode != 0 or not ls.stdout.strip():
        why = 'the ask timed out' if ls is None else ((ls.stderr or '').strip()[-160:] or 'no output')
        return None, 'origin could not be asked for its main (%s)' % why
    sha = ls.stdout.split()[0].strip()
    here = _run(['git', 'rev-parse', '--verify', '--quiet', 'refs/remotes/origin/main'], 15)
    if here is not None and here.returncode == 0 and here.stdout.strip() == sha:
        return sha, 'origin main is at %s' % sha[:8]
    got = _run(['git', 'fetch', '-q', '--no-tags', 'origin', '+refs/heads/main:refs/vp/ledger-tip'], timeout)
    if got is None or got.returncode != 0:
        why = 'the fetch timed out' if got is None else ((got.stderr or '').strip()[-160:] or 'no output')
        return None, 'origin main is %s and it could not be fetched (%s)' % (sha[:8], why)
    back = _run(['git', 'rev-parse', '--verify', '--quiet', 'refs/vp/ledger-tip'], 15)
    if back is None or back.returncode != 0 or not back.stdout.strip():
        return None, 'origin main is %s and the fetched ref names no sha' % sha[:8]
    return back.stdout.strip(), 'origin main is at %s' % back.stdout.strip()[:8]


def merge_ledger_with_tip(root, number, lane, title, deletions=(), replacements=None, write=True):'''.replace('14784', N)

anchor_fresh = 'def merge_ledger_with_tip(root, number, lane, title, deletions=(), replacements=None, write=True):'
if live.count(anchor_fresh) != 1:
    print('prep: the merge_ledger_with_tip definition is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_fresh, FRESH, 1)

anchor_tip = """    tip = subprocess.run(['git', 'show', 'origin/main:' + LEDGER], cwd=root, capture_output=True, text=True)
    if tip.returncode != 0:
        return False"""
add_tip = """    # Round 14784 (w22), from main: the floor is the newest main this landing can name, not the ref its own fetch left.
    _tip_sha, _tip_note = freshest_tip(root)
    source = _tip_sha or 'origin/main'
    print('land: %s, so %s is read from %s'
          % (_tip_note, LEDGER, _tip_sha[:8] if _tip_sha else source))
    tip = subprocess.run(['git', 'show', source + ':' + LEDGER], cwd=root, capture_output=True, text=True)
    if tip.returncode != 0:
        return False""".replace('14784', N)
if live.count(anchor_tip) != 1:
    print('prep: the tip read anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_tip, add_tip, 1)

anchor_log = """    log = subprocess.run(['git', 'log', 'origin/main', '--format=%ct %s', '-n', '600'],
                         cwd=root, capture_output=True, text=True)"""
add_log = """    log = subprocess.run(['git', 'log', source, '--format=%ct %s', '-n', '600'],
                         cwd=root, capture_output=True, text=True)"""
if live.count(anchor_log) != 1:
    print('prep: the subjects log anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_log, add_log, 1)

anchor_check = """    for _gone in sorted(deletions):
        print('land: row %s is removed from %s, as the patch module declares' % (_gone, LEDGER))"""
add_check = """    # Round 14784 (w22), from main: a write is the one moment a row can be lost, so what it would drop is checked against
    # everything it read - the floor from the tip and the rows this tree already had. Every one of them is either in the text
    # or declared deleted; anything else is a lossy write, and the landing refuses rather than commit a record with a row
    # missing. This is the check that would have caught the seven deletions from the other side.
    _floor = set(tip_nums) | set(l.split('|')[1].strip() for l in rows(mine))
    _final = set(l.split('|')[1].strip() for l in rows(body))
    _lost = sorted(_n for _n in _floor if _n not in _final and _n not in deletions)
    if _lost:
        print('land: %s was read with a row for %s and this write would drop %s, so %s is not written'
              % (source, ', '.join(_lost), 'it' if len(_lost) == 1 else 'them', LEDGER))
        return False
    for _gone in sorted(deletions):
        print('land: row %s is removed from %s, as the patch module declares' % (_gone, LEDGER))""".replace('14784', N)
if live.count(anchor_check) != 1:
    print('prep: the deletion print anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_check, add_check, 1)

write(LAND_PY, live)
print('prep: the ledger is read from the newest main, and a write that would drop a row refuses')

guard = open(os.path.join(SRC, 'guard.test.cjs'), encoding='utf-8').read().replace('14784', N)
write(GUARD, guard)

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT.replace('14784', N))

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
