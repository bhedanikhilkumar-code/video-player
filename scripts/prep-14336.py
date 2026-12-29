#!/usr/bin/env python3
"""A docs round: the trim, the conversion and the captions, measured together.

Re-runnable: land.py runs this inside the landing lock, so every step checks the tree first.

    python3 scripts/prep-14336.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14336'
NOTE = 'docs/lane-notes/downloader.md'
IDX = 'docs/lane-notes.md'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


note = read(NOTE)
if '## Round 14336 (downloader lane)' not in note:
    section = '''
## Round 14336 (downloader lane): the trim, the conversion and the captions, measured together

14282 made a trimmed clip keep its captions and 14313 made a converted one keep them. The three settings travel in one request, so the
question left is whether they compose - and nobody had driven a cut, a container change and captions in the same download.

Measured on 2026-12-25 on the landed tree (4047039f) with the real ffmpeg, on a 6 s clip carrying one mov_text track, a cut from 1 s to
3 s and captions asked for: every container came back with picture, sound and the caption in the codec it takes - webm as vp9 + opus +
webvtt, mkv as h264 + aac + subrip, mp4 as h264 + aac + mov_text - the row named `en` in all three, and the cues were the ones inside the
range and in step with the cut: `00:00:00,500 --> 00:00:01,400` and `00:00:01,500 --> 00:00:02,400`, not the source's own 1.5 s. The mkv
carries them a frame late (0,523) because subrip is written at millisecond precision from the re-encoded stream, and that is a container
detail rather than a lost cue.

The picture is 2.00 s in every case. The container runs to 2.40 s in the webm and 2.42 s in the mkv, which is the same trade 14282
recorded: a cue that straddles the end keeps its words, so the subtitle stream is longer than the picture.

All of it holds, so this round adds no guard - the two guards that own these paths (14282 for the cut, 14313 for the container) each drive
their half against the same fixture, and a third guard would measure the same two functions in the same order. Tooling round: no app
change, no version.
'''
    write(NOTE, note + section)
    idx = read(IDX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write(IDX, idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# rounds/NUMBERS.md is the lander's - it writes the row, and a lane that carries the file rewrites rows other lanes landed after it.
FILES = ['scripts/prep-14336.py', IDX, NOTE]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14336.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
