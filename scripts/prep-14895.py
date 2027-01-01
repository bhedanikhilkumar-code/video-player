#!/usr/bin/env python3
"""Round 14895 (w12): flask on the box, four of six - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14895'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

SECTION = """
## Flask on the box: four of the six go green, and two are a fixture that never learned about stderr

The six download guards above were called the box, and that was right for four of them. Flask 3.1.3 was installed on this box
at 05:30 on 2026-12-27 and the six were re-run alone on `origin/main` d62c68780:

| guard | before flask | with flask |
| --- | --- | --- |
| round13953 (a fourth download waits its turn) | ModuleNotFoundError | OK, 2 tests, 2.0 s |
| round13964 (a video format is made and reported) | ModuleNotFoundError | OK, 8 tests, 0.2 s |
| round13990 (the same request is the same task) | ModuleNotFoundError | OK, 7 tests, 0.0 s |
| round14017 (a cancelled download stops and says so) | ModuleNotFoundError | OK, 7 tests, 0.3 s |
| round13940 (captions travel with the file) | ModuleNotFoundError | FAILED (errors=7) |
| round13951 (a trim is measured after the cut) | ModuleNotFoundError | 1 pass, 4 errors |

The two that stay red fail the same way, and it is not the download's fault:
`AttributeError: 'types.SimpleNamespace' object has no attribute 'stderr'`. The fake result these guards hand the downloader
has no `stderr`, and the downloader reads it now. That is a fixture that never learned about a call the app already makes -
the guard's claim about caps and captions is untested, not disproved.

So a missing dependency can hide a real fixture defect behind a red: with flask absent, all six looked like one kind of
trouble, and only four of them were. Every guard in this register now carries the sha it was last run at, so the next pass
re-runs the guards whose batch changed instead of all 53.
"""
if "Flask on the box: four of the six go green" not in text:
    marker = "## The fifty-three, re-run on a tree that has moved"
    if marker not in text:
        raise SystemExit('prep: no re-run section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the flask section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): flask on the box, four of six

Flask 3.1.3 installed on the box; the six download guards re-run alone at d62c68780: 13953, 13964, 13990, 14017 pass
(unittest OK, 2 to 8 tests each), 13940 and 13951 stay red with `AttributeError: 'types.SimpleNamespace' object has no
attribute 'stderr'` - a fake result that never learned about a call the app makes now. A missing dependency hid a fixture
defect behind a red. Guards carry their last-run sha from here.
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
