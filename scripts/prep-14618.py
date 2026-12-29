#!/usr/bin/env python3
"""Round 14618 (w12): the import undo record is a pair, and the guard now tells its two halves apart - guard only, no app change."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

GUARD = 'tests/round14618-the-import-undo-tells-the-pair-halves-apart.browser.cjs'
SECTION = """## Round 14618 (w12): the import undo record is a pair, and one guard could not tell its halves apart

Round 10408 guards the promise "put back what the last import changed and keep what was saved since". Its import record is a
pair - the state before the import and the state right after it - and the undo leaves a store alone when something was written
there after the import. With one note in one video the note typed after the import overwrites the imported one, so the record
read the same whether the second half was the state after the import or the state before it: aiming the second half at the
pre-import state left 10408 green, which is how the suite stayed quiet over a broken pair.

The new guard imports a note for one video and a moment for another, writes only the note afterwards, and then undoes. The
moment store was not written after the import, so the undo has to put it back the way the import found it: the imported
moment goes, the newer note stays. Under the mutation that aims the pair's second half at the pre-import state the imported
moment survives and the guard is red; on the app as it stands it is green.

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
patch = 'scripts/patch-14618.py'
files = [GUARD, 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14618.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
