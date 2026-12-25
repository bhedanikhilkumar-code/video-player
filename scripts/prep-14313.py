#!/usr/bin/env python3
"""Round 14313 (downloader): a converted download keeps its captions.

App round: the convert pass asks for `-c:s copy` in every container but mp4, and no container this server makes takes a mov_text track
as it stands - so a person who asked for a WebM or an MKV and captions lost the whole download to a failure the app reports as an extract
failure, though the fetch itself worked.
Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the tree first.

    python3 scripts/prep-14313.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14313'
G = 'tests/round14313-a-converted-download-keeps-its-captions_test.py'
W = 'tests/round14313-a-converted-download-keeps-its-captions.test.cjs'
APP = 'server/app.py'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


app = read(APP)
if 'Round 14313 (downloader)' not in app:
    table = '''VIDEO_TARGETS = {'''
    table_new = '''# Round 14313 (downloader): the caption codec each container this server makes accepts. A downloaded caption arrives as mov_text
# inside an mp4, and `-c:s copy` into a webm or an mkv is refused by ffmpeg - measured on 2026-12-25: "Only VP8 or VP9 or AV1 video and
# Vorbis or Opus audio and WebVTT subtitles are supported for WebM" and "Subtitle codec mov_text (94213) is not supported" for matroska.
# So a conversion to either one failed after the whole download, with a sentence that named the conversion rather than the captions.
SUB_CODEC = {"mp4": "mov_text", "webm": "webvtt", "mkv": "srt"}
VIDEO_TARGETS = {'''
    if table not in app:
        sys.exit('prep: the video target table is not the shape this round was written against')
    app = app.replace(table, table_new, 1)

    old = '''        cmd = ["ffmpeg", "-nostdin", "-y", "-protocol_whitelist", "file,crypto,data", "-i", source] + args
        if subs: cmd += ["-c:s", "mov_text" if ext == "mp4" else "copy"]'''
    new = '''        cmd = ["ffmpeg", "-nostdin", "-y", "-protocol_whitelist", "file,crypto,data", "-i", source] + args
        # Round 14313 (downloader): the captions travel into every container this server makes. The streams are mapped explicitly so
        # the subtitle is not left behind, and each container gets the caption codec it accepts (SUB_CODEC): mov_text in an mp4,
        # webvtt in a webm, subrip in an mkv. A re-encode of the caption is the price of the conversion, and it keeps the cue times,
        # which is what a person reads.
        if subs: cmd += ["-map", "0:v:0", "-map", "0:a?", "-map", "0:s?", "-c:s", SUB_CODEC.get(ext, "copy")]'''
    if old not in app:
        sys.exit('prep: the convert command is not the shape this round was written against')
    write(APP, app.replace(old, new, 1))
    print('prep: every container gets a caption codec it accepts')
else:
    print('prep: the convert pass already carries the captions')

note = read('docs/lane-notes/downloader.md')
if '## Round 14313 (downloader lane)' not in note:
    section = '''
## Round 14313 (downloader lane): a converted download keeps its captions

13940 made the captions travel with the file and 13964 let a person choose the container. Nobody had driven the two together, and they do
not compose: the convert pass asked for `-c:s copy` in every container but mp4, and none of the three takes a mov_text track as it stands.

Measured on 2026-12-25 with the real ffmpeg on a 5 s clip carrying one mov_text track: the shipped conversion was refused outright for webm
("Only VP8 or VP9 or AV1 video and Vorbis or Opus audio and WebVTT subtitles are supported for WebM") and for matroska ("Subtitle codec
mov_text (94213) is not supported"). Both fail after the whole download has been pulled. ffmpeg's refusal comes back as a raised command rather than a
sentence of this server's, so the app reports an extract failure - the fetch worked, and the person is told the wrong step went wrong with
nothing to try next. Each container now gets the
caption codec it accepts (mov_text in an mp4, webvtt in a webm, subrip in an mkv) and the streams are mapped explicitly, so the track
travels and the cue times are unchanged.

Guard: `tests/round14313-a-converted-download-keeps-its-captions_test.py`, run through its `.test.cjs` entry point because land.py runs a
round test with node. The fake yt-dlp writes a clip with an embedded caption track, the guard asks for each container in turn, and reads the
produced file back with ffmpeg: the container it came back in, the streams it holds, the caption codec inside it, the cues and where they
sit, and the row's captions list. Shown able to fail by putting the shipped `-c:s copy` back: the webm and the mkv cases raise
"convert_failed" and the guard fails with "a converted download must keep its caption track". App round: the file a person gets is the file
the card describes, in the container they asked for.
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
FILES = ['scripts/prep-14313.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md', APP, G, W]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14313.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
