#!/usr/bin/env python3
"""Round 14666 (w12): the newest rounds measured, and the guard that needs the server's requirements - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

# 1. the second pass says which tree it was measured on
old_intro = "Measured on 2026-12-26 against the bundle main served that day (`app-1.6deaf75708.js`, later `app-1.37d7b1563f.js`), one\nlane, one mutation at a time."
new_intro = old_intro + """

The five rows at the end of the table are the second pass, measured on 2026-12-27 against `app-1.44e87c9791.js` and
`scripts/land.py` at `0fe7f498f`. Two of them break the lander rather than the app, because those guards read the lander."""
if 'the second pass, measured on 2026-12-27' not in text:
    if old_intro not in text:
        raise SystemExit('prep: the register has no measurement line to anchor on')
    text = text.replace(old_intro, new_intro, 1)

# 2. the five newest rows, after the last row of the table
anchor = text.split('\n')
last = None
for i, line in enumerate(anchor):
    if line.startswith('| `round14268-'):
        last = i
if last is None:
    raise SystemExit('prep: the table has no round14268 row to anchor on')
ROWS = [
 "| `round14622-a-parked-row-says-yesterday-when-it-was-parked-yesterday.test.cjs` | live | `Math.round((n0 - d0) / 86400000)` -> `Math.round((n - d) / 86400000)` in `vpDayDiff8777` (a 24-hour difference instead of a calendar day) | red: \"a video parked at 23:00 yesterday was called \\\" \\u00b7 today\\\" at 00:30 today\" |",
 "| `round14624-an-app-bundle-is-not-a-guard-match-key.test.cjs` | live | `and not APP_BUNDLE_RE.match(...)` dropped from `guard_match_keys()` in `scripts/land.py` | red: \"the bundle is not a match key ([\\\"app-1.8383a81f6a.js\\\",\\\"index.html\\\"])\" |",
 "| `round14630-the-guard-sample-is-a-rotating-slice.test.cjs` | live | `k = offset % len(items)` -> `k = 0` in `guard_slice()` | red: \"two round numbers take different slices\". Breaking `guard_slice_offset()` instead left it green: the guard drives `guard_slice()`, so the mutation has to name the function the guard calls. |",
 "| `round14640-a-an-import-keeps-the-devices-continue-watching-positions.browser.cjs` | live | the device half of the merge dropped (`out[k] = e` -> `return`) in `mergeLpPos14640` | red: \"the device's positions survive and the file's is added: [\\\"bbbbbbbbbbb\\\"]\" - all three of the device's positions gone |",
 "| `round14652-a-chapters-store-damaged-in-session-is-copied-before-an-import.browser.cjs` | live | the `vp-corrupt-vp-chapters.v1` copy dropped from `__vpChapRead14652` | red: \"the damaged bytes were copied to vp-corrupt-vp-chapters.v1 before the import wrote over them: null\" |",
]
if 'round14622-a-parked-row' not in text:
    anchor[last] = anchor[last] + '\n' + '\n'.join(ROWS)
    text = '\n'.join(anchor)

# 3. the guard that is not dead, only unprepared
SECTION = """
## Needs the box to be prepared, not dead

- **round14636** (a trim of a sound-only file keeps the cut) is a python guard: it runs the server's own test file with
  `VP_PYTHON` when the desk sets one and `python3` otherwise, and the server's requirements include flask. On a bare box it
  stops at `ModuleNotFoundError: No module named 'flask'` before it reaches an assertion - that is the box, not the guard.
  Round 13442 keeps the node job installing the server's requirements, so it runs where that job runs. Not dead, and not
  judged here.
"""
if '## Needs the box to be prepared, not dead' not in text:
    marker = '## A patch can name a file and carry no bytes'
    if marker not in text:
        raise SystemExit('prep: the register has no bytes section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)

NOTE.write_text(text, encoding='utf-8')
print('prep: the register carries the second pass and the unprepared-box guard')

# 4. the lane note and its index
note = root / 'docs/lane-notes/library.md'
LANE = """## Round 14666 (w12): the second pass in the register

Five guards from the rounds after the register was written, each measured the same way - green, then the subject broken, then
the bytes put back and the sha checked. 14622, 14624, 14630, 14640 and 14652 all went red; 14640 and 14652 are the
copy-and-merge family, so the data-loss guards are the ones this pass spent the browser time on. 14636 is not dead: it is a
python guard that wants the server's requirements, and the register now says so instead of counting it among the twenty.

One thing this pass taught about the method: 14630 stayed green under a mutation of `guard_slice_offset()`, because the guard
calls `guard_slice()`. The mutation has to break the function the guard actually drives, or the run says nothing.
"""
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
patch = 'scripts/patch-14666.py'
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14666.py', patch]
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
