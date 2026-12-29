#!/usr/bin/env python3
"""Round 15036 (w12): a toast names a press, not the state - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '15036'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
## A toast names the press, not the state - and the Hindi surface is complete

Two measurements taken while the jump toasts were being fixed, both worth having before a guard reads a toast as if it were
the state.

The first: on a Hindi phone, at 390 wide with every section opened, the only text nodes still in English are the app title
(`HD Video Player`) and the four storage keys the storage card prints on purpose (`vp-prefs.v1`, `vp-lp.v1`, `vp-tips.v1`,
`vp-tour.v1`). The translation surface is complete - there is no untranslated sentence left on the main page or in the panels,
so a guard that finds one has found a regression, not a gap.

The second: press Restart file and then Jump to the middle thirty milliseconds later. The playhead goes to the middle at once
(1.0 of 2.0), and the toast keeps saying "वापस शुरुआत पर" for about 600 ms before the middle chip's sentence arrives. In the
other order - middle, then restart - the playhead is back at 0 at once and the restart sentence arrives about 360 ms late.
So a toast is a sentence about the press that raised it, queued behind the one before, and it can be describing a position the
playhead has already left.

What that means for guards: read a toast to check the sentence a chip says, and read the playhead, the store or the DOM to
check the state. A guard that treats the toast as the state will be wrong for a few hundred milliseconds in either direction,
which is exactly how round3291 was red for two days.
"""
if "A toast names the press, not the state" not in text:
    marker = "## A toast that queues behind another is not a red"
    if marker not in text:
        raise SystemExit('prep: no toast section to anchor on')
    NOTE.write_text(text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1), encoding='utf-8')
    print('prep: the register carries the toast-as-press section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): a toast names the press, not the state

On a Hindi phone with every section open the only English left is the app title and the four storage keys - the translation
surface is complete. And a toast describes the press that raised it: press Restart then Middle within 30 ms and the toast
says "वापस शुरुआत पर" for about 600 ms while the playhead is already at the middle. Guards read the toast for the sentence and
the playhead or store for the state.
""" % N
body = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
index = root / 'docs/lane-notes.md'
it = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row in the lane index')
index.write_text(it[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + it[row.end(1):], encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N, patch]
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
