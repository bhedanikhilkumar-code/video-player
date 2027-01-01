#!/usr/bin/env python3
"""Round 14641 (w12): the player bar's clock was swallowed by its own comment, and four guards could not reach it."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

GUARDS = ['tests/round13997-a-control-that-vanishes-says-why.browser.cjs', 'tests/round14122-the-shortcut-row-for-h-says-both-things.browser.cjs', 'tests/round14200-the-speed-volume-and-escape-keys-keep-their-promises.browser.cjs', 'tests/round14268-the-player-keys-and-voice-search-wait-for-what-they-need.browser.cjs']
SECTION = """## Round 14641 (w12): the player bar's clock was swallowed by its own comment

Round 14239 gave the player bar a spoken position and length built by one hour-aware clock, and wrote the function on the same
line as the comment that explains it - so the whole definition sat inside the line comment. The bar then called a name that
does not exist: with a device file open, every paint threw "clock9886 is not defined", and the spoken value the round was
about was never written.

Nobody saw it because four guards that would have: 13997, 14122, 14200 and 14268 each open a device file and each died before
their assertions for want of the /tmp fixture they name (round 14633 added tests/local-fixture.cjs for the other four). With
the fixture written, 14268 reached its assertions and reported the seven page errors; with the function on its own line it
passes.

Measured: /tmp emptied, round14268 before the fix = HARNESS-FAIL with errors ["clock9886 is not defined" x7]; after = passes.
13997, 14122 and 14200 pass with the fixture written. 14205 is not wired: with the fixture it reaches its own step and fails
"q with a file open turns picture-in-picture on", which is this headless box's business, not a fixture's.

"""
base = git('rev-parse', 'HEAD')
for name in GUARDS:
    if not (root / name).is_file():
        raise SystemExit('prep: %s is not in the tree' % name)
idx_path = root / 'index.html'
idx_text = idx_path.read_text(encoding='utf-8')
old = 'the way the key toasts, the loop card and the chapter list do. function clock9886(t) {'
new = 'the way the key toasts, the loop card and the chapter list do.\n    /* Round 14641 (w12): this function was written on the same line as the comment above it, so the comment swallowed it -\n       every paint of the bar threw "clock9886 is not defined" and the spoken position was never written. It is a function\n       of its own now. */\n    function clock9886(t) {'
if new.split('\n')[2].strip() in idx_text:
    print('prep: the clock is already a function of its own')
else:
    if idx_text.count(old) != 1:
        raise SystemExit('prep: expected one copy of the clock line, got %d' % idx_text.count(old))
    idx_path.write_text(idx_text.replace(old, new, 1), encoding='utf-8')
    print('prep: the player bar clock is out of the comment')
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
patch = 'scripts/patch-14641.py'
files = ['index.html'] + GUARDS + ['docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14641.py', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
