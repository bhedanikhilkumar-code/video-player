#!/usr/bin/env python3
"""Round 14710 (w12): what the declared budgets cost against the real ones - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

SECTION = """
## A declared budget is a ceiling, not a measurement

The landing trims its sample by each guard's declared `GUARD-BUDGET`, so a budget far above the real cost makes a cheap
guard look expensive. Measured on 2026-12-27 on a fresh main, one guard at a time, against what each one declares:

| guard | declared | measured alone | verdict |
| --- | --- | --- | --- |
| `round13044-the-stack-guard-reads-the-code-that-is-there.test.cjs` | 240 s | 1 s | pass |
| `round14228-reapply-declares-its-own-version.test.cjs` | 240 s | 92 s | red (its own assertion; not this round's subject) |
| `round8304-focus-ring-audit.browser.cjs` | 240 s | over 101 s, still running at the cut | not finished |
| `round13678-a-refused-write-is-not-a-success.browser.cjs` | 240 s | over 95 s, still running at the cut | not finished |
| `round13697-a-refused-write-is-not-a-success.browser.cjs` | 240 s | over 95 s, still running at the cut | not finished |
| `round14118-every-code-reaches-the-card.test.cjs` | 300 s | 97.4 s (its own header, 2026-12-25) | pass |

The spread is the point: two guards that declare 240 s finish in 1 s and 92 s, and the browser guards that do run long are
still under a third of what they declare. A sample trimmed by these numbers is not trimmed by cost.

Two guards of the lander's own family were red on main while this was measured - `round13465` ("a browser guard that
declares nothing gets 60 s", actual 120) and `round13209` ("the mentions are bounded by the room: 0"). Both are the
lander's to fix, and they are named here so the register does not read as if every guard in it were sound.

`docs/guard-costs.json` carries measured costs and the ratchet guard reads it; the landing's trim does not, and that is the
gap this table makes visible. Until it does, the declared number is the only one a landing sees.
"""

marker = '## A patch can name a file and carry no bytes'
if '## A declared budget is a ceiling' not in text:
    if marker not in text:
        raise SystemExit('prep: the register has no bytes section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
NOTE.write_text(text, encoding='utf-8')
print('prep: the register carries the budget table')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round 14710 (w12): declared budgets against the real ones

Eight guards that declare 240-300 s, run one at a time on a fresh main: 1 s, 92 s, and four browser guards that were still
running when the cut came at 95-101 s. Nothing came near what it declares, which is why the sample's trim - priced by the
declared number - keeps cheap guards out and lets slow ones in. The register has the table; `docs/guard-costs.json` has the
measured costs the ratchet reads, and the landing still does not consult it.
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
patch = 'scripts/patch-14710.py'
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-14710.py', patch]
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
