#!/usr/bin/env python3
"""Round 14511 (w12): record in the timers lane note that round 14453 moved to w11, and what the landing path cost."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

SECTION = """## Round 14511 (w12): the note fix moves to w11, and what the landing path cost

Round 14453 - a focused note box must not write an older note over another tab's save - was prepared and proven on w12: the gate passed 16 OK lines, all 11 guards naming the touched files passed, and the two-tab browser guard was red on the clean base and green with the fix. It did not land here. That round needs about 130 s of work inside a 120 s call (gate, guard sample, round test, then commit, pull request and merge) and the landing lock stayed busy for minutes at a time, so main moved the round to w11. w12 released its claim and the version ref that named it; the prepared tree, the prep and the guard went with the round to its new owner.

"""
note = root / 'docs/lane-notes/timers.md'
body = note.read_text(encoding='utf-8')
if SECTION.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + SECTION, encoding='utf-8')
index = root / 'docs/lane-notes.md'
text = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[timers\.md\]\(lane-notes/timers\.md\) \| (\d+) \|', text, re.M)
if not row:
    raise SystemExit('prep: missing timers row in the lane index')
count = len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))
index.write_text(text[:row.start(1)] + str(count) + text[row.end(1):], encoding='utf-8')
patch = 'scripts/patch-14511.py'
files = ['docs/lane-notes/timers.md', 'docs/lane-notes.md', patch, 'scripts/prep-docs-14511.py']
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, git('rev-parse', 'HEAD'), *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(files))
print('patch ' + patch)
