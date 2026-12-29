#!/usr/bin/env python3
"""Round 14660 (w12): the register's clip family, the not-judged pair, and the hollow landing - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
ROWS = """| round11614, round11814, round12410, round12478, round12508, round12523, round12526, round12557 | /tmp/clip.webm, /tmp/clip2.webm | live again since round 14658 (the clip is written from tests/fixtures/clip-webm.b64.js) |
| round14328 | /tmp/probe.mp4 | live again since round 14658 |"""

SECTIONS = """
## Not judged on a loaded box

Two guards are not dead and not broken; this box could not judge them, and neither should be "fixed" on the strength of a run
here.

- **round9650** (offscreen pickers do not tax the page) reaches its own assertion once /tmp/big.vtt exists and then fails a
  timing threshold: a keystroke measured 315/314/254/272/189 ms against a fraction of a 303-417 ms baseline. On a one-core box
  with a couple of hundred zombie browsers that is the box talking. It needs a quiet machine.
- **round12552** (a note in fullscreen can be pressed) failed to launch a browser at all: "Target page, context or browser has
  been closed". Nothing about its subject was exercised.

## A patch can name a file and carry no bytes

Round 14654 added three fixture files and said it had wired ten guards to them. The merge carried the fixtures and none of the
wiring: tests/local-fixture.cjs and all ten guards went in unchanged, so the guards stayed dead and the round read as done.
Round 14659 then repeated it for a docs file, because its prep only checked that the file was there while the lander re-prepped
on the base copy.

Two habits catch it, and both are cheap. The prep writes the change itself, so a re-prep on a fresh base reproduces it; and the
prep refuses to finish when a file it names is not carried in the patch (a body via io.open, or a HUNKS_ diff). After landing,
read the merged tree - `git show origin/main:<path>` for the files the round claims, and run one of them on a fresh checkout.
Round 14658 is the same guard work done again with both checks, and 12410 runs green on the merged tree.

"""
text = NOTE.read_text(encoding='utf-8')
anchor = '| round14205 | /tmp/fixture-30s.mp4 | wired in round 14647, and its fixture needed a picture (below) |'
if 'round11614, round11814, round12410' not in text:
    if anchor not in text:
        raise SystemExit('prep: the fixture table has no round14205 row to anchor on')
    text = text.replace(anchor, anchor + '\n' + ROWS, 1)
if '## Not judged on a loaded box' not in text:
    marker = 'Costs are in `docs/guard-health.md`' if False else 'Costs are in `docs/guard-costs.json`'
    if marker not in text:
        raise SystemExit('prep: the register has no costs line to anchor on')
    text = text.replace(marker, SECTIONS + marker, 1)
NOTE.write_text(text, encoding='utf-8')
print('prep: the register carries the clip family and the two lessons')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-14660.py'
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14660.py', patch]
note = root / 'docs/lane-notes/library.md'
SECTION = """## Round 14660 (w12): the clip family and the hollow landing in the register

The guard health register lists the nine clip-fixture guards (live again since 14658), says plainly that 9650 and 12552 are not
judged on a loaded box rather than dead, and records the lesson that cost two rounds: 14654 named ten files and carried none of
their bytes, and 14659 did the same for a docs file because its prep only checked the file was there. The fix is a prep that
writes the change itself and refuses to land a file it does not carry, plus reading the merged tree after the merge.

"""
body = note.read_text(encoding='utf-8')
if SECTION.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + SECTION, encoding='utf-8')
index = root / 'docs/lane-notes.md'
it = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row in the lane index')
index.write_text(it[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + it[row.end(1):], encoding='utf-8')
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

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
