#!/usr/bin/env python3
"""Round 15310 (w12): ten guards required the harness by an absolute path, so they never ran - the edit is in this file."""
import re
import re as _re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15310'

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

ABS_PAT = _re.compile(r"require\('(/[^']*round538-harness\.cjs)'\)")
REL = "require('./round538-harness.cjs')"
GUARD = root / ('tests/round%s-no-guard-requires-the-harness-by-an-absolute-path.test.cjs' % N)
if not GUARD.exists():
    GUARD.write_text(open('/downloads/abspath/guard.js').read().replace('15310', N), encoding='utf-8')
    print('prep: the absolute-path guard is written')

FIXED = [
    'round14121-the-link-box-says-it-is-invalid.browser.cjs',
    'round14133-a-download-button-that-cannot-work-says-why.browser.cjs',
    'round14153-the-strip-says-where-you-are.browser.cjs',
    'round14167-a-jump-chip-that-cannot-move-says-why.browser.cjs',
    'round14966-sleep-five-minute-chip.browser.cjs',
    'round15025-lyrics-timing-past-the-end.browser.cjs',
    'round15037-lyrics-two-lines-one-time.browser.cjs',
    'round15050-lyrics-timed-line-count.browser.cjs',
    'round15064-lyrics-timed-paste.browser.cjs',
    'round15094-lyrics-mixed-paste.browser.cjs',
    'round15133-lyrics-mixed-paste-one-line.browser.cjs',
    'round15149-lyrics-mixed-paste-reason.browser.cjs',
    'round15169-lyrics-timed-paste-cut.browser.cjs',
    'round15185-lyrics-cut-paste-one-line.browser.cjs',
    'round7426-import-settings-refused-no-reload.browser.cjs',
    'round7427-moment-save-refused-toast.browser.cjs',
]
# The prep runs twice, the second time on a moved base over a tree it has already edited, so the file list is written down
# here rather than collected from what changed: a list collected from what changed is empty on the second run, and the patch
# then declares none of the ten and the gate refuses the tree.
fixed = []
for name in FIXED:
    p = root / 'tests' / name
    t = p.read_text(encoding='utf-8')
    if ABS_PAT.search(t):
        p.write_text(ABS_PAT.sub(REL, t), encoding='utf-8')
    if REL in p.read_text(encoding='utf-8'):
        fixed.append(name)
if len(fixed) != len(FIXED):
    raise SystemExit('prep: only %d of the ten carry the relative require' % len(fixed))
print('prep: %d guard(s) now require the harness beside them' % len(fixed))

NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
HEAD = 'Ten guards required their harness by an absolute path'
SECTION = """
## Ten guards required their harness by an absolute path, so ten guards never ran

The changed-guards sweep of 2026-12-28 measured every `.browser.cjs` file that moved since 15147. Two of them came back in
0 s with `Error: Cannot find module '/home/sandbox/work/video-player/tests/round538-harness.cjs'` - an absolute path into one
box's clone. Grepping for it found ten, every one of them committed and counted as a guard:

    round14966-sleep-five-minute-chip      round15094-lyrics-mixed-paste
    round15025-lyrics-timing-past-the-end  round15133-lyrics-mixed-paste-one-line
    round15037-lyrics-two-lines-one-time   round15149-lyrics-mixed-paste-reason
    round15050-lyrics-timed-line-count     round15169-lyrics-timed-paste-cut
    round15064-lyrics-timed-paste          round15185-lyrics-cut-paste-one-line

None of the ten is on the fifty-three, which is how they stayed invisible: a guard that dies before it loads anything is
not red in a sweep that reads reds, and it is not green either. It is a file that has never measured the app on any checkout
but the one whose path it names, and `/home/sandbox/work/video-player` does not exist on this box at all.

The fix is the path beside the file, `require('./round538-harness.cjs')`, and a guard over the tests directory that refuses an
absolute harness require - so the shape cannot come back through a prep that pastes in the path it happened to run from.
"""
if HEAD not in text:
    NOTE.write_text(text.rstrip('\n') + '\n' + SECTION, encoding='utf-8')
    print('prep: the register carries the absolute-path section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): ten guards required their harness by an absolute path

Ten committed .browser.cjs guards required tests/round538-harness.cjs by the absolute path /home/sandbox/work/video-player,
which exists on no checkout but the one whose prep pasted it in - they died in 0 s and measured nothing. Fixed to a relative
require, and a guard over tests/ now refuses an absolute harness require.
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
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md'] + ['tests/' + f for f in fixed] + ['tests/' + GUARD.name, 'scripts/prep-%s.py' % N]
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
