#!/usr/bin/env python3
"""Round 14278 (downloader): a trimmed download starts and ends where the person asked.

Tooling round: a guard, its node entry point and a lane note. Re-runnable on purpose: land.py runs this inside the landing lock when main
has moved under the round, so every step checks the tree first and does nothing when its change is already there.

    python3 scripts/prep-14278.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14278'
G = 'tests/round14278-a-trim-starts-where-it-was-asked_test.py'
W = 'tests/round14278-a-trim-starts-where-it-was-asked.test.cjs'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


note = read('docs/lane-notes/downloader.md')
if '## Round 14278 (downloader lane)' not in note:
    section = '''
## Round 14278 (downloader lane): the trim, read back as a picture

The panel lets a person ask for a clip "From" and "To", and the server cuts it with ffmpeg. 13951 measured that the cut is measured after it
happens and that the source cap and the kept-file cap are different limits. What nobody had driven is the picture itself: a duration can be
right while the content is wrong, which is exactly what a cut that forgets its start looks like.

Measured on 2026-12-25 with the real yt-dlp and the real ffmpeg on a 5.06 s clip: `from 1 to 3` gave 2.00 s whose first frame matches the
source at 1.5 s (SSIM 0.9665) and not the source at 0.5 s (0.8258); `from 3` gave 2.06 s; `to 2` gave 2.00 s; `from 4 to 30` gave 1.06 s -
the rest of the clip, not the twenty-six seconds asked for. All of it holds.

Guard: `tests/round14278-a-trim-starts-where-it-was-asked_test.py`, run through its `.test.cjs` entry point because land.py runs a round
test with node. The fake yt-dlp writes a clip whose picture changes every frame and keeps an untouched `reference.mp4` beside it - the server
replaces the downloaded file with the trimmed one in place, so the guard needs the original to compare against. It asserts the duration of
each range, that the first frame of the cut is the picture at the start the person asked for (SSIM above 0.90, and above the source's own
start), that a range past the end does not invent length, and that both streams survive.

Shown able to fail by making the cut forget its start (`-ss` dropped, the length kept): the duration stays right, and the guard fails with
"the first frame of the clip must be the picture at 1.0s (SSIM 0.851904)" - the assertion a duration-only guard cannot make. Tooling round:
no app change, no version.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# rounds/NUMBERS.md is the lander's - it writes the row, and a lane that carries the file rewrites rows other lanes landed after it.
FILES = ['scripts/prep-14278.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md', G, W]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14278.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
