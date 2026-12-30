#!/usr/bin/env python3
"""Round 14043 (downloader): the repair guard makes its own clip instead of borrowing one from the box.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there.

    python3 scripts/prep-14043.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14043'
G = 'tests/round12479-re-saving-repairs-the-broken-row.browser.cjs'

CLIP = """// Round 14043 (downloader): the clip this guard needs is made here, not borrowed from the box. It used to be
// fs.readFileSync('/tmp/clip.webm') - a file nothing in the tree creates - so on any machine without somebody's leftover
// fixture it died with ENOENT before it opened a browser, and its red said nothing about the repair it is named for. One
// second of black at 64x64 is a valid webm, it costs a kilobyte, and it is deleted with the rest of the temp directory.
const clipDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-clip-'));
const CLIP_PATH = path.join(clipDir, 'clip.webm');
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=64x64:d=1',
  '-c:v', 'libvpx', '-b:v', '50k', '-y', CLIP_PATH], { stdio: 'ignore' });
const CLIP = fs.readFileSync(CLIP_PATH);"""

BUDGET = "// GUARD-BUDGET: 60 s - measured 17 s alone on this box (2026-12-25); it launches a browser and drives a real save, a real removal and a real re-save.\n"


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


def once(text, old, new, label):
    if text.count(old) != 1:
        raise SystemExit('prep: %s: expected one anchor, found %d' % (label, text.count(old)))
    return text.replace(old, new)


# 1. the guard makes its own clip
t = read(G)
if 'CLIP_PATH' not in t:
    t = once(t, "const CLIP = fs.readFileSync('/tmp/clip.webm');", CLIP, 'the guard: its own clip')
    t = t.replace("await page.setInputFiles('#offlineFiles432', '/tmp/clip.webm');",
                  "await page.setInputFiles('#offlineFiles432', CLIP_PATH);")
    t = once(t, '    fs.rmSync(tmp, { recursive: true, force: true });',
             '    fs.rmSync(tmp, { recursive: true, force: true });\n    fs.rmSync(clipDir, { recursive: true, force: true });',
             'the guard: the clip goes with the temp directory')
    write(G, t)
    print('prep: %s makes its own clip' % G)
else:
    print('prep: %s already makes its own clip' % G)

# 2. and declares what it takes
t = read(G)
if 'GUARD-BUDGET' not in t:
    write(G, BUDGET + t)
    print('prep: %s declares its budget' % G)
else:
    print('prep: %s already declares its budget' % G)

# 3. the lane note, the index row
note = read('docs/lane-notes/downloader.md')
if '## Round 14043 (downloader lane)' not in note:
    section = '''
## Round 14043 (downloader lane): the repair guard makes its own clip

`tests/round12479-re-saving-repairs-the-broken-row.browser.cjs` read `/tmp/clip.webm` at module load and nothing in the tree ever
created that file. On this box it died with `ENOENT: no such file or directory, open '/tmp/clip.webm'` before it opened a browser -
on ba608222, and on the base the gate measured earlier (42878353) for the same reason. A guard that cannot start is not a red about
the app; it is a red about the machine, and it sat in the sweep as if the repair it is named for were broken.

It now makes the clip it needs: one second of black at 64x64 with libvpx, about 1.1 KB, written into its own temp directory and
deleted with it. It also declares `GUARD-BUDGET: 60 s` - it launches a browser and drives a real save, a real removal of the stored
bytes and a real re-save, and measured 17 s alone here.

Measured with the fix: saved `Offline files: 1 · 1.1 KB of 250 MB`; the bytes removed and the shelf read again gives the broken row
with its health line visible and the count at 0; re-saving the same file puts the count back to 1, hides the health line, and the
copy opens again. That is the repair the row asks for, measured end to end.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

# 4. the plan - a tooling round: no app code, so no version and nothing published
FILES = ['rounds/NUMBERS.md', 'scripts/prep-14043.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md', G]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14043.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md', module, base] + FILES + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
