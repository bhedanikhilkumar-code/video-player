#!/usr/bin/env python3
"""Round 14531 (w12, docs): record that round 14531 moved to w11."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

SECTION = """## Round 14531 (w12): the queue-place fix moves to w11

Round 14531 was measured and proven on w12: with two real tabs on one queue, a favourite in one tab flipped the shared queue
place from the other tab's row to its own, so that tab's next open resumed on a video it had not been watching. The browser
guard was red on the base and green with the fix, the gate passed 16 OK lines and all 11 guards naming the touched files
passed, but the landing path needs more than one 120 s call and the landing lock stayed busy, so main moved the round to w11.
w12 released the claim; the prep, the guard and the message files went with the round.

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
index.write_text(text[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + text[row.end(1):], encoding='utf-8')
patch = 'scripts/patch-docs.py'
files = ['docs/lane-notes/timers.md', 'docs/lane-notes.md', patch, 'scripts/prep-docs.py']
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, git('rev-parse', 'HEAD'), *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(files))
print('patch ' + patch)
