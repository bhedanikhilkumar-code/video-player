#!/usr/bin/env python3
"""Round 14835 (w12): the sample in full - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14835'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

SECTION = """
## The sample, in full: twenty-four recent browser guards

The 24 hash-picked guards from the 480 that carry a fixed sleep of a second or more and an assertion are now all measured,
each alone on a tree at `origin/main` (behind 0), with no live chrome and a load under 0.2. The result is not what the
sweep's own reports would have said:

| outcome | count | guards |
| --- | --- | --- |
| pass alone | 21 | the rest of the sample |
| red alone | 1 | round7647 - the boot clears the scratch pad; an app defect, w22's round, not a guard to widen |
| red beside another guard, green alone | 2 | round14672 (10 s first-paint budget), round3341 (44 s in a wave, 21 s alone) |
| pass whose process never exits | 2 | round14609 (asserts passed, then `SKIP ... not judged (harness teardown)`), round13270-remembered |

So in this slice there is no guard that passes while blind. The one red is a real app defect, and the other four blemishes -
two false reds and two hangs - belong to the box and the harness: a sweep run the way sweeps run would have reported three
reds and two timeouts per 24 recent browser guards, and every one of those five would have been wrong.

The two hangs are the harness's remaining hole: the run is over, the verdict is printed, and something it opened is still
alive, so a sweep with a timeout records a timeout instead of a pass. That list goes to whoever owns the harness.
"""
if "The sample, in full: twenty-four recent browser guards" not in text:
    marker = "## A red may name the wrong cause"
    if marker not in text:
        raise SystemExit('prep: no wrong-cause section to anchor on')
    text = text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1)
    NOTE.write_text(text, encoding='utf-8')
    print('prep: the register carries the full-sample section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the sample in full

All 24 hash-picked recent browser guards, each alone on a tree at origin/main: 21 pass, 1 red alone (round7647, the boot
clears the scratch pad - w22's app defect), 2 red beside another guard and green alone (round14672, round3341), 2 pass with a
process that never exits (round14609, round13270-remembered). No blind guard in this slice; the five blemishes are the box and
the harness, and the harness's missing exit is the remaining hole.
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
