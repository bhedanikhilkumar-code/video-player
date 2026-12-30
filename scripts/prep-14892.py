#!/usr/bin/env python3
"""Round 14892 (w12): the fifty-three re-run - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14892'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

SECTION = """
## The fifty-three, re-run on a tree that has moved

The 53 red guards from the 03:32 list were all re-run alone at 05:28 on `origin/main` d62c68780, on the same box with no live
chrome: **9 pass, 44 still fail**. The count moved because the tree moved, not because the guards did.

Of the 44, six fail for a reason that belongs to the box rather than the guard: round13940, round13951, round13953,
round13964, round13990 and round14017 all stop at `ModuleNotFoundError: No module named 'flask'`, and 13953 says it in words -
"flask is not loadable on this box (No module named 'flask')". Until flask is installed on the box that runs them, the
download queue has no guard here at all, only six guards that look red. One more, round13733, printed PASS and then had not
exited at 50 s - the harness exit hole again, on the node side this time.

The 9 that pass are the part worth keeping: two had their guard fixed since the list (round10809 by round 14818 at 04:07,
round13959 by round 14830 at 04:19), and seven were green without their own file being touched - they read
`rounds/NUMBERS.md`, `docs/lane-notes.md` or `scripts/land.py`, and those landed all night. round11321 counts the rows in the
ledger; round13124 counts the sections in a lane note and reads `land.py`; round13782 reads the version check.

So a red in this family is a verdict about the tree at that minute, not about the guard. Quote the sha beside the count, or
the number is stale before anyone reads it - which is what happened to my own 53 between 03:32 and 05:28.
"""
if "The fifty-three, re-run on a tree that has moved" not in text:
    marker = "## The sample, in full: twenty-four recent browser guards"
    if marker not in text:
        raise SystemExit('prep: no full-sample section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the re-run section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the fifty-three, re-run

All 53 re-run alone on origin/main d62c68780: 9 pass, 44 fail. Six of the 44 are flask missing from the box (13940, 13951,
13953, 13964, 13990, 14017) and one printed PASS then never exited (13733). Two of the nine were fixed since the list (14818,
14830); seven went green because the ledger, the lane notes or land.py moved under them. A red here is a verdict about the
tree at that minute - quote the sha with the count.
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
