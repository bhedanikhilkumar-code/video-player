#!/usr/bin/env python3
"""Round 15147 (w12): fifth pass, fifteen green - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '15147'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
## Fifth pass at cf6c5baf0: fifteen green, and the four partial-clone guards pass now

All 53 re-run alone at 01:33 on 2026-12-28 on `origin/main` cf6c5baf0, on a quiet tree: **15 pass, 37 fail**. Two things moved
in this window and both are worth naming.

The four guards the partial-clone section below is about - round13082, round13124, round13138 and round13782 - pass here, on
the same partial clone. Nothing about them changed; the blobs they needed have been materialised since, which is exactly what
that section says the failure is: not the guard, not the app, but whether the clone has the bytes at the moment it asks.

Two went the other way, both in the lock family and both from `land.py` changing under them this window: round13739 ("a lock
held by another lane did not end in the refusal that says so") and round14103 ("the wait stopped with 0 rather than a lock
refusal (5)"). They are real reds against the lander's current behaviour and belong to whoever owns that family.

round13733 was killed on its re-run (exit 137, out of memory on a 2 GB box with the fleet busy), so it is still the harness
exit hole and still w13's.
"""
if "Fifth pass at cf6c5baf0" not in text:
    marker = "## A partial clone cannot serve the fixture, and that is what those four reds were"
    if marker not in text:
        raise SystemExit('prep: no partial-clone section to anchor on')
    NOTE.write_text(text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1), encoding='utf-8')
    print('prep: the register carries the fifth pass')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): fifth pass, fifteen green

All 53 alone at cf6c5baf0: 15 pass, 37 fail. The four partial-clone guards (13082, 13124, 13138, 13782) pass now because the
blobs were materialised since - the same fact 15106 records, from the other side. round13739 and round14103 went red on
land.py's current lock behaviour, and round13733 was killed on its re-run (exit 137, out of memory).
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
