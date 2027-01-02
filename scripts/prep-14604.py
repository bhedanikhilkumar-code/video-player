#!/usr/bin/env python3
"""Round 14604 (w12): a refused import keeps the rows already on the device - guard only, no app change."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

GUARD = 'tests/round14604-a-refused-import-keeps-the-rows-already-on-the-device.browser.cjs'
SECTION = """## Round 14604 (w12): a refused import must leave the rows already on the device alone

Round 10413 proves a refused import does not count rows it did not keep, and 14028 proves it says the browser refused the
save. Neither seeds anything on the device first, so neither can see the other half of the same promise: the rollback has to
put back the rows the device already held, not an empty map. Measured with all four stores refusing the write and the
rollback aimed at {} instead of the pre-import snapshot - 10413 and 14028 both stayed green while the person's own moment,
note, lyric and sync line left the screen. The new guard seeds one moment, note, lyric and sync line, imports a file with
different rows, and asserts the device's rows are byte-identical afterwards, the moment list still shows its two rows, and no
refused store is counted as restored. It is red under that mutation and green on the app as it stands.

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
patch = 'scripts/patch-14604.py'
files = [GUARD, 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14604.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
