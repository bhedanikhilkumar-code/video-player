#!/usr/bin/env python3
"""Round 14647 (w12): the fixture the player floats had no picture - guard only, no app change."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

HELPER = 'tests/local-fixture.cjs'
FIXTURE = 'tests/fixtures/video-30s.b64.js'
GUARDS = ['tests/round14205-the-queue-keys-wait-for-a-link-and-the-slash-does-not-steal.browser.cjs']
SECTION = """## Round 14647 (w12): the file the player floats had no picture

14205 presses q with a device file open and expects picture in picture, and it failed even after round 14633 gave it a
fixture - because that fixture was a tone in a WAV container with no video track. A file with no picture has nothing to
float: the app hides the PiP button for it (round 9805) and the key falls through, so the guard read as a broken promise
while the fixture was the wrong thing.

Measured: with the tone-only file, `q` left document.pictureInPictureElement null and requestPictureInPicture was never
called (the button was hidden); with a 30 s 160x120 file that carries a picture, the button is visible, q enters PiP, and
the guard passes.

The picture file lives at tests/fixtures/video-30s.b64.js as base64 - a round patch carries text, not bytes - and
tests/local-fixture.cjs writes it to /tmp/fixture-30s.mp4 when it is missing. The tone-only names stay tone-only: 13997
asks what a file with no picture says about its own controls.

"""
base = git('rev-parse', 'HEAD')
for name in [HELPER, FIXTURE] + GUARDS:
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
patch = 'scripts/patch-14647.py'
files = [HELPER, FIXTURE] + GUARDS + ['docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14647.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
