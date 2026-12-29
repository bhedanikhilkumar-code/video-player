#!/usr/bin/env python3
"""Round 14752 (w12): how many guards sleep before they assert, and which of them were flaky - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14752'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

ADD = """
### How many guards sleep before they ask

The 8796 shape is a guard that waits a fixed time and then requires something to be on screen. Counted on 2026-12-27 over
the 6785 browser guards:

| what | count |
| --- | --- |
| guards that call `waitForTimeout` at all | 4910 |
| guards with a fixed sleep of 1000 ms or more | 1976 |
| ... whose longest sleep is 1000-1999 ms | 1139 |
| ... 2000-2999 ms | 549 |
| ... 3000-4999 ms | 169 |
| ... 5000 ms or more | 119 |
| guards that sleep 2000-2999 ms and assert within the next 400 characters | 411 |
| guards that sleep 1000-2999 ms and then assert something is shown, visible or hidden | 103 |

The whole suite spends **201 minutes** in `waitForTimeout` calls, **117 minutes** of it in sleeps of a second or more. A
guard that waits for the state it needs costs a fraction of that and cannot fail because the box was busy.

Which of them are actually flaky is a different question, and the first sample says most are not: seven guards run twice
each on a loaded box (186-244 zombie processes at the time) - round10005, round10013, round10500, round10007, round10102,
round-resume and round-clipnote - passed both times, 8-24 s each. 8796 is the one that failed on a quiet-looking tree and
passed on the next run, and it is fixed. So the sleep is a cost and a risk, not a verdict: the 103 are the ones worth
converting first, and only a second run can say which of them lie.
"""

marker = '## A declared budget is a ceiling, not a measurement'
if 'How many guards sleep before they ask' not in text:
    if marker not in text:
        raise SystemExit('prep: the register has no budget section to anchor on')
    text = text.replace(marker, ADD.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the sleep census')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the sleep census

1976 of the 6785 browser guards sleep a second or more before they ask anything, and the suite spends 201 minutes in
`waitForTimeout` - 117 of them in sleeps of a second or more. The shape that actually lies is narrower: 103 guards sleep
one to three seconds and then assert that something is shown or hidden, which is what 8796 did. A first sample of seven
guards run twice each on a loaded box found none of them flaky; 8796 was the exception and it is fixed. The register
carries the table and says plainly that the sleep is a cost and a risk rather than a verdict.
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
