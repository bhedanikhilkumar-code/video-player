#!/usr/bin/env python3
"""Round 14810 (w22) prep: the ledger text is derived again just before the commit."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14810'
PATCH = 'scripts/patch-' + N + '.py'
LAND_PY = 'scripts/land.py'
GUARD = 'tests/round' + N + '-the-ledger-is-derived-again-before-the-commit.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
SRC = '/workspace/vp-storage/ledgerrefresh'

NOTE_TEXT = """
## The ledger text is derived again just before the commit

Round 14810 (w22), from main. 14784 made the ledger writer read the newest main, and 14798 made the re-apply writer do the same,
and rows still went missing: 14798's own row was deleted two minutes after it merged, by 14783, whose floor was read before my
merge. The window is the landing itself. The text is derived once, early - before the gate, the sample and the round's own test -
and the commit carries that text, so a row that lands anywhere in that stretch is in neither the floor nor the gap fill's subjects,
and the merge deletes it.

The text is now derived a second time at the last moment before the commit is built, and the refresh is checked before it is used:
every number the earlier text had must still be there. A refresh that would drop one is refused, and the landing stops instead of
committing a record with a row missing - the one thing a refresh must never do is trade one lost row for another.

What this does not close: the stretch between the commit and the merge. That one needs the blob refreshed at merge time, and it is
the next round rather than this one.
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

HELPERS = '''def ledger_numbers(text):
    """The round numbers rounds/NUMBERS.md records, as a set of strings."""
    return set(l.split('|')[1].strip() for l in (text or '').splitlines()
               if l.startswith('|') and l.count('|') >= 4 and l.split('|')[1].strip().isdigit())


def refresh_ledger_text(root, number, lane, title, deletions=(), replacements=None, current=None):
    """Derive the ledger text again at the last moment before the commit is built.

    Round 14810 (w22), from main and 14783: the text was derived once, early - before the gate, the sample and the round's own
    test - and the commit carried it. A row that landed in that stretch was in neither the floor nor the gap fill's subjects, so
    the merge deleted it; that is how 14798's own row went two minutes after it merged. The derivation here is the same one the
    landing made before the gate, run against the newest main it can name at this moment.

    Returns (text, changed, lost). `lost` is every number `current` had that the fresh text does not: a refresh must never trade
    one lost row for another, so a loss returns `current` unchanged and the caller refuses.
    """
    fresh = merge_ledger_with_tip(root, number, lane, title, deletions, replacements, write=False)
    if not fresh:
        return current, False, []
    lost = sorted(ledger_numbers(current) - ledger_numbers(fresh))
    if lost:
        return current, False, lost
    return fresh, fresh != (current or ''), []


def stack_row_numbers(rounds):'''.replace('14810', N)

anchor_helper = 'def stack_row_numbers(rounds):'
if live.count(anchor_helper) != 1:
    print('prep: the stack_row_numbers anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_helper, HELPERS, 1)

anchor_steps = """            instead of collapsing into one commit that carries two rounds' files under one message.
            \"\"\"
            if args.rounds:"""
add_steps = """            instead of collapsing into one commit that carries two rounds' files under one message.
            \"\"\"
            # Round 14810 (w22), from main and 14783: the ledger text is derived again here, at the last moment before the commit
            # is built. The text derived before the gate is a snapshot of main from before the gate, the sample and the test, and a
            # row that landed in that stretch was in neither the floor nor the gap fill's subjects - so the merge deleted it, which
            # is how 14798's own row went two minutes after it merged. The refresh is checked before it is used: a number the
            # earlier text had that this one does not is a loss, and the landing stops rather than commit a record with a row gone.
            _ledger_now, _ledger_changed, _ledger_lost = refresh_ledger_text(
                root, _number, _lane, _title,
                _declared_deletions | declared_row_deletions(args.patch, root), _declared_replacements,
                globals().get('_LEDGER_TEXT'))
            if _ledger_lost:
                stop(6, 'the ledger text derived again before the commit would drop the row(s) %s that the text derived before '
                        'the gate already had, so nothing was committed. A refresh that trades one lost row for another is not a '
                        'refresh: re-run the landing so both derivations read the same main.'
                     % ', '.join(_ledger_lost))
            if _ledger_changed:
                globals()['_LEDGER_TEXT'] = _ledger_now
                print('land: the ledger text is derived again just before the commit, and this one carries the row(s) that landed '
                      'while the gate, the sample and the test were running', flush=True)
            if args.rounds:""".replace('14810', N)
if live.count(anchor_steps) != 1:
    print('prep: the round_steps anchor is not there exactly once', file=sys.stderr)
    sys.exit(1)
live = live.replace(anchor_steps, add_steps, 1)

write(LAND_PY, live)
print('prep: the ledger text is derived again just before the commit')

guard = open(os.path.join(SRC, 'guard.test.cjs'), encoding='utf-8').read().replace('14810', N)
write(GUARD, guard)

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT.replace('14810', N))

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
