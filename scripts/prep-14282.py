#!/usr/bin/env python3
"""Round 14282 (downloader): a trimmed clip keeps the captions it was saved with.

App round: the trim pass in server/app.py maps the picture and the sound and leaves the subtitle stream behind. Re-runnable on purpose:
land.py runs this inside the landing lock when main has moved under the round, so every step checks the tree first.

    python3 scripts/prep-14282.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14282'
G = 'tests/round14282-a-trimmed-clip-keeps-its-captions_test.py'
W = 'tests/round14282-a-trimmed-clip-keeps-its-captions.test.cjs'
APP = 'server/app.py'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


app = read(APP)
if 'Round 14282 (downloader)' not in app:
    old = '''        if end is not None: cmd += ["-t", str(end - (start or 0))]
        # Re-encode local cuts so a clip starting between keyframes retains video.
        # Stream copy here can silently produce an audio-only clip.
        cmd += [trimmed]'''
    new = '''        if end is not None: cmd += ["-t", str(end - (start or 0))]
        # Re-encode local cuts so a clip starting between keyframes retains video.
        # Stream copy here can silently produce an audio-only clip.
        # Round 14282 (downloader): the captions the download embedded travel with the cut. ffmpeg's default mapping for an mp4
        # output takes the picture and the sound and leaves the subtitle stream behind, so a clip saved with captions came back
        # without them - measured on a 5 s clip carrying one mov_text track: the trimmed file held video and audio only. The maps
        # are explicit and the subtitle is copied rather than re-encoded, so a cue inside the range keeps its words and its place:
        # a clip cut from 1 s shows the cue at 1.5 s as 0.5 s. The question mark makes a file with no such stream a cut, not a
        # refusal, which is every download saved without captions. Copying rather than re-encoding is what keeps the cues in step:
        # a re-encoded subtitle keeps the source's own clock and reads late. The price is that a cue straddling the end keeps its
        # words, so the container can run a moment past the picture - the picture itself is still the range that was asked for.
        cmd += ["-map", "0:v:0", "-map", "0:a?", "-map", "0:s?", "-c:s", "copy"]
        cmd += [trimmed]'''
    if old not in app:
        sys.exit('prep: the trim command is not the shape this round was written against')
    write(APP, app.replace(old, new, 1))
    print('prep: the trim keeps the subtitle stream')
else:
    print('prep: the trim already keeps the subtitle stream')

note = read('docs/lane-notes/downloader.md')
if '## Round 14282 (downloader lane)' not in note:
    section = '''
## Round 14282 (downloader lane): a trimmed clip keeps the captions it was saved with

13940 made the captions travel with the file, and 14278 made the cut start where the person asked. Nobody had driven the two together,
and they do not compose: the trim runs after the download, and ffmpeg's default mapping for an mp4 output takes the picture and the sound
and leaves the subtitle stream behind.

Measured on 2026-12-25 with the real ffmpeg: a 5 s clip carrying one `mov_text` track came out of the shipped trim command (cut from 1 s
for 2 s) with video and audio only - the captions the download had just embedded were gone, and the queue row still said the file held
them. With the maps explicit and the subtitle copied, the same cut carries the track and the cue that falls inside the range keeps its
words and its place: the cue at 1.5 s reads as 0.5 s in a clip cut from 1 s, and the cue before the cut is not in the clip. Copying
the subtitle rather than re-encoding it is what keeps the cues in step - a re-encoded subtitle keeps the source's own clock and reads
late - and the price of a copy is that a cue straddling the end keeps its words, so the container can run a moment past the picture.
The picture is still exactly the range that was asked for, and the guard measures the picture, not the container.

Guard: `tests/round14282-a-trimmed-clip-keeps-its-captions_test.py`, run through its `.test.cjs` entry point because land.py runs a round
test with node. The fake yt-dlp writes a clip with an embedded caption track and reports the language it fetched, the shape a download
with captions comes back as, then the guard reads the produced file with ffmpeg: a subtitle stream survives the cut, its first cue is the
one that falls inside the range and starts where the cut starts, the cue before the range is not there, the duration is the range, and the
row's `captions` list names the track the file really holds.

Shown able to fail by taking the maps out of the trim (the shipped command): the cut is still 2.00 s and still has picture and sound, and
the guard fails with "a trimmed clip must keep the caption track the download embedded: ['video', 'audio']" - the assertion a duration or
a stream count cannot make. App round: the file a person gets is the file the card describes.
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
FILES = ['scripts/prep-14282.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md', APP, G, W]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14282.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
