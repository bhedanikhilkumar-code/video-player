#!/usr/bin/env python3
"""Round 14665 (w13): a re-prep that puts the base's bytes back stops the landing instead of noting it."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

TEST = 'tests/round14665-a-re-prep-that-puts-the-base-bytes-back-is-refused.test.cjs'
SECTION = """## Round 14665 (w13): a re-prep that puts the base's bytes back is refused

w12's 14659 landed hollow. Its patch carried the docs bytes, but its prep only CHECKED the file instead of writing it, so when
land.py ran that prep again on the base inside the lock the base's own bytes came back - and the commit carried a file the
round had never changed. The landing knew: it printed "the re-applied tree does not carry the bytes the gate proved
(docs/guard-health.md)" and merged anyway. A line nobody reads is not a guard.

Now the comparison stops the landing. After the re-apply, every file the round names is read and compared with the bytes its
base carries; a named file still holding the base's bytes is a change that did not arrive, and the abort names it and says the
prep has to write the change itself rather than leave it to the patch. The round's own test drives the comparison on a temp
repo: a file at the base's bytes is reported, the same file once written is not.

"""

if not (root / TEST).is_file():
    raise SystemExit('prep: %s is not in the tree' % TEST)
subprocess.run(['python3', '/workspace/w13/hollow/patch-hollow.py', str(root)], check=True)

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
print('prep: no package.json bump - this round changes the landing tool, which a person using the player never sees')
patch = 'scripts/patch-14665.py'
files = ['scripts/land.py', TEST, 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14665.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, git('rev-parse', 'HEAD'), *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(files))
print('patch ' + patch)
