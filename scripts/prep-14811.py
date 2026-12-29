#!/usr/bin/env python3
"""Round 14811 (w12): a red may name the wrong cause - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14811'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

OLD = ("The third is a real red and stays red: the export no longer carries `vp-scratch.v1`, which the app still ships and\n"
       "the import line still announces - an app decision, not something a guard should be widened around.")
NEW = ("The third is a real red and stays red, though not for the reason it names: the export does not carry `vp-scratch.v1`\n"
       "because the pad is already gone by then (w22 measured it - see the section below on a red naming the wrong cause).")
if OLD in text:
    text = text.replace(OLD, NEW, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the round7647 sentence now points at the real cause')

SECTION = """
## A red may name the wrong cause

round7647 reds with "the file carries the three stores" and reads like an export bug. w22 measured the app instead: the
scratch pad is deleted at boot - the writer stores a JSON string and the boot reader treats that string as damage and clears
it - so the pad is gone before the export runs, and the export has nothing to carry. The guard is right that something is
broken; its message named the wrong half of the path.

The rule this buys: a red is evidence that the guard saw a difference, not evidence about which step made it. Before blaming
the step the message names, watch what the app does at boot with the same fixture, and write down which step actually lost
the value. A red that names the wrong cause is a guard that will be "fixed" in the wrong file.
"""
if "A red may name the wrong cause" not in text:
    marker = "## The lander's own net is red, and its changes land through it"
    if marker not in text:
        raise SystemExit('prep: the register has no red-net section to anchor on')
    text = NOTE.read_text(encoding='utf-8')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the wrong-cause section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): a red may name the wrong cause

round7647's red reads as an export bug. w22 measured the app: the scratch pad is deleted at boot (the writer stores a JSON
string, the boot reader calls it damage and clears it), so the export has nothing to carry. The guard was right that a red is
there and wrong about which step made it - a red is evidence of a difference, not of where it came from.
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
