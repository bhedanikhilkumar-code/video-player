#!/usr/bin/env python3
"""Round 14633 (w12): four player guards were dead on a clean box for want of a fixture - guard only, no app change."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

HELPER = 'tests/local-fixture.cjs'
GUARDS = ['tests/round14539-local-loop.browser.cjs', 'tests/round14566-device-file-mute.browser.cjs', 'tests/round14574-volume-slider-local.browser.cjs', 'tests/round14605-ab-loop-local.browser.cjs']
SECTION = """## Round 14633 (w12): four player guards were dead on a clean box for want of a fixture

Four guards hand the player's file input a path under /tmp - /tmp/fixture60.mp4, /tmp/fixture30.mp4 - that nothing in the
repo ever wrote. On a clean box each of them died with "ENOENT: no such file or directory, stat '/tmp/fixture60.mp4'" before
it reached a single assertion: the suite counted four guards that could not fail for the reason they name. Measured after the
helper: with /tmp empty, 14539, 14566, 14574 and 14605 each write the file they need and pass.

tests/local-fixture.cjs writes a plain PCM tone in a WAV container at those three paths, once per process, only when the file
is missing - the shape round 12883 writes for its own fixture. Each of the four guards requires it before the harness runs.

Five more guards name a fixture the same way (13997, 14122, 14200, 14205, 14268) and are not fixed here: 14200 failed its own
harness on the box while this was measured and 13997 produced no verdict, so their fixture shape needs its own measurement
before anything is claimed about them.

"""
base = git('rev-parse', 'HEAD')
for name in [HELPER] + GUARDS:
    if not (root / name).is_file():
        raise SystemExit('prep: %s is not in the tree' % name)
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
patch = 'scripts/patch-14633.py'
files = [HELPER] + GUARDS + ['docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14633.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
