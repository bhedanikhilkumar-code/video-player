#!/usr/bin/env python3
"""Round 15010 (w12): the jump toasts are waited for - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '15010'
G = root / 'tests/round3291-jump-toast-lang.browser.cjs'
new = Path('/downloads/claim-3291/guard.tmpl.cjs').read_text(encoding='utf-8').replace('15010', N)
old = G.read_text(encoding='utf-8')
if old != new:
    G.write_text(new, encoding='utf-8')
    print('prep: the 3291 guard waits for its sentences')
else:
    print('prep: the 3291 guard is already the waited-for one')

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
## A toast that queues behind another is not a red

round3291 was red on the base, on w8's two shas and on its own tree, always at the same line: it pressed Restart file and
expected "वापस शुरुआत पर", and read "बीच में जाएँ" - the middle chip's sentence. Measured at a9281b036 on 2026-12-27 with the
toast and the playhead sampled every 60 ms: restart sets the playhead to 0 at once, and its sentence arrives about 360 ms after
the click, because it queues behind the middle chip's toast. The guard slept 200 ms and read the queue.

So neither the label nor the action was wrong, and the two days of red were the guard's own timing. It now waits for the
sentence it expects, with a six second bound and the last text in the failure message, and it pins the facts rather than the
moment: the 20 percent chip lands near a fifth of the file, the middle chip near half, restart puts the playhead back at the
start, and a sound reset unmutes and returns the volume to full - each with the sentence the chip says in Hindi.

The rule this adds to the others: a fixed sleep before reading a sentence assumes nothing else is speaking. When the app
queues its own messages, the guard waits for the sentence it wants, not for a number of milliseconds.
"""
if "A toast that queues behind another is not a red" not in text:
    marker = "## A red about `git reset -q --hard main` is a red about a busy tree, not a detached head"
    if marker not in text:
        raise SystemExit('prep: no busy-tree section to anchor on')
    NOTE.write_text(text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1), encoding='utf-8')
    print('prep: the register carries the queue section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): a toast that queues is not a red

round3291 pressed Restart file, slept 200 ms and read the middle chip's sentence: the restart sentence queues behind it and
arrives at about 360 ms. The playhead went to 0 the whole time. The guard now waits for the sentence it expects and pins the
facts - where each chip lands and what it says - instead of the moment.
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
files = ['tests/round3291-jump-toast-lang.browser.cjs', 'docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N, patch]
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
