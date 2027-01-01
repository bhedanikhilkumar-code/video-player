#!/usr/bin/env python3
"""Round 14654 (w12): ten more guards were dead for want of a fixture, the clip family this time - guard only."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

HELPER = 'tests/local-fixture.cjs'
FIXTURES = ['tests/fixtures/clip-webm.b64.js', 'tests/fixtures/clip2-webm.b64.js', 'tests/fixtures/probe-mp4.b64.js']
GUARDS = ['tests/round14328-the-local-file-quality-note-speaks-the-page-language.browser.cjs',
          'tests/round11614-an-update-does-not-stop-the-playback.browser.cjs',
          'tests/round11814-a-saved-copy-plays-with-the-network-down.browser.cjs',
          'tests/round12410-a-saved-copy-survives-an-update.browser.cjs',
          'tests/round12478-saving-the-same-file-twice-costs-nothing.browser.cjs',
          'tests/round12508-the-broken-copies-chip-keeps-the-working-one.browser.cjs',
          'tests/round12523-a-broken-copy-is-not-downloaded.browser.cjs',
          'tests/round12526-a-broken-copy-is-not-opened.browser.cjs',
          'tests/round12552-a-note-in-fullscreen-can-be-pressed.browser.cjs',
          'tests/round12557-the-reload-does-not-claim-the-device-file-came-back.browser.cjs']
SECTION = """## Round 14654 (w12): ten more guards were dead for want of a fixture

The same shape round 14633 fixed for the tone fixtures, in the guards that play a real video. Nine of them read
/tmp/clip.webm - scripts/make-clip.sh makes one with ffmpeg, and nothing in a test run calls that script - one reads
/tmp/clip2.webm, 14328 reads /tmp/probe.mp4. On a clean box each died before its first assertion; 12410 said it in words
("this guard needs a real webm clip at /tmp/clip.webm, and nothing in this repository creates one"), the others died with
ENOENT.

tests/local-fixture.cjs writes those three paths from the base64 files beside it, and the guards require it before they look
for the file. Measured with the clip paths emptied: 12410 now runs to its own verdict ("a saved copy survives an update"),
and 14328 passes.

9650 is not in this round: with /tmp/big.vtt written it reaches its own assertion and fails a timing threshold on this
one-core box (a keystroke measured 315/314/254/272/189 ms against a fraction of 303-417 ms). That is the box, not the
fixture, and it needs a quiet machine to judge.

"""
base = git('rev-parse', 'HEAD')
for name in [HELPER] + FIXTURES + GUARDS:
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
patch = 'scripts/patch-14654.py'
files = [HELPER] + FIXTURES + GUARDS + ['docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14654.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
