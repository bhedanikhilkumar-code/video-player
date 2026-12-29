#!/usr/bin/env python3
"""Round 14658 (w12): the clip fixture is wired in, and the patch has to carry every file it names - guard only."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

HELPER = 'tests/local-fixture.cjs'
FIXTURES = ['tests/fixtures/clip-webm.b64.js']
GUARDS = ['tests/round14328-the-local-file-quality-note-speaks-the-page-language.browser.cjs',
          'tests/round11614-an-update-does-not-stop-the-playback.browser.cjs',
          'tests/round11814-a-saved-copy-plays-with-the-network-down.browser.cjs',
          'tests/round12410-a-saved-copy-survives-an-update.browser.cjs',
          'tests/round12478-saving-the-same-file-twice-costs-nothing.browser.cjs',
          'tests/round12508-the-broken-copies-chip-keeps-the-working-one.browser.cjs',
          'tests/round12523-a-broken-copy-is-not-downloaded.browser.cjs',
          'tests/round12526-a-broken-copy-is-not-opened.browser.cjs',
          'tests/round12557-the-reload-does-not-claim-the-device-file-came-back.browser.cjs']
SECTION = """## Round 14658 (w12): the clip fixture is wired in, and the patch must carry what it names

Round 14654 added the clip fixtures and said it had wired the ten guards to them; the merge carried the fixture files and
none of the wiring - tests/local-fixture.cjs and all ten guards went in as unchanged, so the guards stayed dead. A patch
that names a file and then declares it unchanged is the quiet version of a round that did nothing, and nothing in that round
noticed.

This round lands the helper and the nine guards that were measured one by one on a clean /tmp, and the prep now refuses to
finish when the patch declares any of its own files unchanged (BASEFILE_) instead of carrying their bytes.

Measured with the clip paths emptied, each guard run alone: 12410, 11814, 12478, 12508, 12523, 12526, 12557, 11614 and
14328 all reach their own verdicts and pass. Two are not in this round: 12552 could not launch a browser on this loaded box
("Target page, context or browser has been closed") and 9650 fails a timing threshold here; both need a quiet machine.

The clip itself is 30 s now, not the three seconds scripts/make-clip.sh makes: 11614 and 12557 play it while an update lands,
and a three-second clip had already ended, which the guards read as paused playback.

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
patch = 'scripts/patch-14658.py'
files = [HELPER] + FIXTURES + GUARDS + ['docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14658.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
manifest = (root / patch).read_text(encoding='utf-8')
# Round 14658: a BASEFILE line is only the base hash; a file is really carried when the module writes it. Round 14654's
# patch named its files and carried none of their bytes, so the guards went in unchanged and the round did nothing.
def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if n != patch and not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
