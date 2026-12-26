#!/usr/bin/env python3
"""Round 14659 (w12): the register gains the clip family, the not-judged pair, and the hollow-landing lesson."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

GUARD = 'docs/guard-health.md'
SECTION = """## Round 14659 (w12): the clip family, the not-judged pair, and a landing that carried nothing

The register now lists the nine clip-fixture guards (live again since 14658), says plainly that 9650 and 12552 are not judged
on a loaded box rather than dead, and records the lesson that cost a round: 14654 named ten files and carried none of their
bytes, so it landed as a no-op that read as done. The fix is two habits - a prep that refuses to land a file it does not carry,
and reading the merged tree after the merge.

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
patch = 'scripts/patch-14659.py'
files = [GUARD, 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14659.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
