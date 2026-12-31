#!/usr/bin/env python3
"""Round 15318 (w12): the record said ten and the round fixed sixteen - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15318'

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
edits = [
    ('## Ten guards required their harness by an absolute path, so ten guards never ran',
     '## Sixteen guards required their harness by an absolute path, so sixteen guards never ran'),
    ('Grepping for it found ten, every one of them committed and counted as a guard:',
     'Grepping for it found sixteen, every one of them committed and counted as a guard, in three families: ten into\n`/home/sandbox/work/video-player`, four into `/tmp/vp`, two into `/downloads/vp`:'),
    ('    round15064-lyrics-timed-paste          round15185-lyrics-cut-paste-one-line\n',
     '    round15064-lyrics-timed-paste          round15185-lyrics-cut-paste-one-line\n'
     '    round14121-the-link-box-says-it-is-invalid  round14133-a-download-button-that-cannot-work-says-why\n'
     '    round14153-the-strip-says-where-you-are     round14167-a-jump-chip-that-cannot-move-says-why\n'
     '    round7426-import-settings-refused-no-reload  round7427-moment-save-refused-toast\n'),
    ('None of the ten is on the fifty-three', 'None of the sixteen is on the fifty-three'),
]
changed = 0
for old, new in edits:
    if old in text and new not in text:
        text = text.replace(old, new, 1)
        changed += 1
NOTE.write_text(text, encoding='utf-8')
print('prep: %d of %d corrections written into the register' % (changed, len(edits)))

TAIL = """
### The words said ten while the round fixed sixteen

That heading, the commit subject of the round that fixed them, and this section's own list were written from a grep that
found ten. The guard I wrote to keep the shape from coming back found the other six on its first run - four requiring
`/tmp/vp/tests/round538-harness.cjs` (14121, 14133, 14153, 14167) and two requiring `/downloads/vp/...` (7426, 7427) - and
the round fixed all sixteen while saying ten. The fix is right and the record was wrong, which is the failure this register
exists to catch, so it is corrected here rather than in a passing sentence: the guard is the measurement, the grep is the
guess, and a count written before the guard ran is a guess.
"""
if '### The words said ten while the round fixed sixteen' not in text:
    NOTE.write_text(NOTE.read_text(encoding='utf-8').rstrip('\n') + '\n' + TAIL, encoding='utf-8')
    print('prep: the correction paragraph is written')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): sixteen guards, and the words that said ten

Round 15310 fixed sixteen committed guards that required their harness by an absolute path into one clone - ten into
/home/sandbox/work/video-player, four into /tmp/vp, two into /downloads/vp - and said "ten" in its subject, its register
heading and its file list, because the count came from my grep and not from the guard. The guard found the other six on its
first run. Corrected in the register, with the families named.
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
patch = 'scripts/patch-module-%s.py' % N
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
