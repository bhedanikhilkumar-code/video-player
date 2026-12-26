#!/usr/bin/env python3
"""Round 14651 (w12): five more rows and two lessons for the guard health register - docs only."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

GUARD = 'docs/guard-health.md'
SECTION = """## Round 14651 (w12): five more rows, and the two ways a green guard lied

The register gained five measured rows (14603, 14611, 14615, and 14268 which caught a real defect) plus two sections that
matter more than the rows: nine guards were dead for want of a /tmp fixture nothing in the repo wrote, and 14205 looked like a
guard that had drifted from the app when the app was right and its fixture had no picture to float.

"""
base = git('rev-parse', 'HEAD')
guard = root / GUARD
if not guard.is_file():
    raise SystemExit('prep: the guard %s is not in the tree' % GUARD)
note = root / 'docs/lane-notes/library.md'
body = note.read_text(encoding='utf-8')
if SECTION.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + SECTION, encoding='utf-8')
index = root / 'docs/lane-notes.md'
text = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', text, re.M)
if not row:
    raise SystemExit('prep: missing library row in lane index')
index.write_text(text[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + text[row.end(1):], encoding='utf-8')
print('prep: no package.json bump - this round changes no file a person using the player can see')
patch = 'scripts/patch-14651.py'
files = [GUARD, 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14651.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
