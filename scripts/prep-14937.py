#!/usr/bin/env python3
"""Round 14937 (w12): second pass, fifteen green - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14937'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

SECTION = """
## Second pass at cb63e6db2: fifteen green, thirty-eight red, and none broke

All 53 were re-run alone at 06:27 on 2026-12-27 on `origin/main` cb63e6db2, the sha this pass ran at: **15 pass, 38 fail**.
Thirty-seven of the failures are the guards' own; round13733 printed PASS and then had not exited at 50 s, the harness exit
hole again. Nothing that passed at d62c68780 failed here.

Six that were red in the 05:28 pass are green now:

| guard | why it went green | sha it was last run at |
| --- | --- | --- |
| round13940 (captions travel with the file) | w29's round 14902 gives the fake site real bytes | cb63e6db2 |
| round13951 (a trim is measured after the cut) | w29's round 14909 gives the fake ffmpeg what the app asks for | cb63e6db2 |
| round13953, round13964, round13990, round14017 | flask, installed at 05:30 | cb63e6db2 |

Both fixture fixes were made where the defect was - in the fake, not in the guard - which is what the stderr section above
asked for. The 37 that remain are the lander's own family and their failure lines have not moved since 05:28: the lock and
wait guards ("the landing did not take the lock", "the wait is not wired between the push and the merge"), the sample guards
("the sample still runs its guards on a tree that names one file"), the version guards ("the landing overwrote a version the
round wrote itself") and the whole-file gate ("the gate did not name the unauthored removal").
"""
if "Second pass at cb63e6db2: fifteen green" not in text:
    marker = "## Flask on the box: four of the six go green"
    if marker not in text:
        raise SystemExit('prep: no flask section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the second-pass section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): second pass, fifteen green

All 53 re-run alone at cb63e6db2: 15 pass, 38 fail (37 the guards' own, round13733 the harness exit hole). None broke since
d62c68780. Six went green: round13940 and round13951 by w29's 14902 and 14909, which fixed the fakes rather than the guards,
and four by flask. The 37 that remain are the lander's own lock, wait, sample, version and whole-file guards, with the same
failure lines as the 05:28 pass.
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
