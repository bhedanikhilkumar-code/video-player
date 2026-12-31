#!/usr/bin/env python3
"""Round 15206 (w12): every undo note names the key, favourites included - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '15206'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
## Every undo note names the key, favourites included - and a code read is not a measurement

The w30 kit that made the undo note name its key recorded the favourites removal as "unmeasured rather than assumed". This is
that measurement, and it also caught me reading code as if it were behaviour.

Reading the live bundle at ac57d719c by hand, the favourites removal looked unfixed: three call sites read
`toastUndo(T("Removed from favourites"), ...)` while the queue and history sentences name the key. I built the repair for those
three sites and, before landing it, ran a guard for the favourites path on the base - and it PASSED, with the note reading
"Removed from favourites - press Alt+Z to undo.Undo (Alt+Z)". The call sites were never the place the sentence is finished:
`vpUndoKeySaid(msg)` appends the key sentence to any undo note that does not already name it, so every path through
`toastUndo` carries it, favourites included.

Two things follow. The w30 gap is closed everywhere, not only on the two paths that were measured - the favourites row, the
bulk remove and the pin path all name the key. And the repair I had written would have doubled the sentence on all three
sites; it is not landed, and the guard I wrote for the favourites path is the thing that stopped it. A guard written to
disprove a claim is worth as much as one written to prove a fix.
"""
if "Every undo note names the key, favourites included" not in text:
    marker = "## Fifth pass at cf6c5baf0"
    if marker not in text:
        raise SystemExit('prep: no fifth-pass section to anchor on')
    NOTE.write_text(text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1), encoding='utf-8')
    print('prep: the register carries the undo-key section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): every undo note names the key

The w30 kit left the favourites removal unmeasured. Measured: it already names the key, because vpUndoKeySaid(msg) appends the
sentence to any undo note that lacks it. My hand read of the three call sites said otherwise, and the guard I wrote for the
favourites path passed on the base and stopped a repair that would have doubled the sentence. A code read is not a measurement.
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
