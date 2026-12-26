#!/usr/bin/env python3
"""Round 14207 (downloader): the shape of the file is read from the file, not from yt-dlp's info dict.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there.

    python3 scripts/prep-14207.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundles it retires, and the module path.
"""
import glob
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14207'

OLD = '''    if kind == "audio" and str(i.get("vcodec") or "none") != "none":
        raise Bad("no_audio_only", "This link has no separate audio track, so there is no audio file to keep as it is. "
                                   "Ask for MP3 to get just the sound.")
    if kind in ("video", "muted") and str(i.get("vcodec") or "none") == "none":
        raise Bad("no_video", "This link carries sound only, with no video to save. Ask for Audio to keep it as it is, "
                              "or MP3 to convert it.")
'''

NEW = '''    pass
'''

CHECK = '''    # Round 14207 (downloader): the shape is read from the file itself, not from yt-dlp's info dict. 14163 asked the info dict for
    # vcodec, and a plain direct link carries no codec fields at all - measured on this box: extract_info of a .mp4 answers
    # vcodec None and acodec None - so "Video" and "Video, no sound" were refused on links that really do have video. ffmpeg is
    # already this server's own tool, and what it says about the file it has just produced is the thing the person receives.
    if kind in ("audio", "video", "muted"):
        probe = subprocess.run(["ffmpeg", "-nostdin", "-i", os.path.join(d, f)], capture_output=True, text=True, timeout=120)
        streams = re.findall(r"Stream #\\d+:\\d+[^:]*: (Video|Audio):", probe.stderr or "")
        has_video, has_audio = "Video" in streams, "Audio" in streams
        if kind == "audio" and not (has_audio and not has_video):
            raise Bad("no_audio_only", "This link has no separate audio track, so there is no audio file to keep as it is. "
                                       "Ask for MP3 to get just the sound.")
        if kind in ("video", "muted") and not has_video:
            raise Bad("no_video", "This link carries sound only, with no video to save. Ask for Audio to keep it as it is, "
                                  "or MP3 to convert it.")
'''

ANCHOR = '''    if not files: raise Bad("no_file", "The file could not be created.")
    f = files[0]
'''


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


def named(prefix):
    tree = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, read('index.html'))
    head_html = subprocess.run(['git', 'show', 'HEAD:index.html'], cwd=ROOT, capture_output=True, text=True).stdout
    head = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, head_html)
    if not tree:
        raise SystemExit('prep: index.html names no app-%s bundle' % prefix)
    return tree.group(0), (head.group(0) if head else None)


# 1. the server decides on the file
server = read('server/app.py')
if 'Round 14207 (downloader): the shape is read from the file itself' not in server:
    server = once(server, OLD, NEW, 'the server: the info-dict check comes out')
    server = once(server, ANCHOR, ANCHOR + CHECK, 'the server: the file check goes in')
    write('server/app.py', server)
    print('prep: the shape is read from the produced file')
else:
    print('prep: the server already reads the file')

# 2. the lane note, the index row
note = read('docs/lane-notes/downloader.md')
if '## Round 14207 (downloader lane)' not in note:
    section = '''
## Round 14207 (downloader lane): 14163 refused "Video" on links that have video, because it asked yt-dlp for a field that is not there

14163 stopped yt-dlp's silent swap between "Audio" and "Video" by reading the shape out of the info dict's `vcodec`. That field is not
always there: a plain direct link - a `.mp4`, which is what a lot of links in this app are - comes back from `extract_info` with
`vcodec: None` and `acodec: None`, measured on this box. So `vcodec or "none"` read as "no video", and **Video and "Video, no sound"
were refused on links that really have video**. Measured on main after 14163 landed: `muted` on flower.mp4 answered `no_video` and
`video` on the same link answered `no_video`, where the same link had produced 1,128,375 bytes of h264+aac before that round.

The guard did not catch it because the guard's fake yt-dlp set `vcodec` itself. A fake that answers a field the real extractor does not
send is an instrument error, and it hid a live regression.

The decision is made on the file now: after the download, the server asks its own ffmpeg what streams the file it just produced carries,
and refuses only when the file really is not the shape the person asked for - no video stream for Video or "Video, no sound", or
something that is not audio-only for Audio. That is also the honest place to decide it: the person gets the file, not the info dict.

Guard: `tests/round14207-the-shape-is-read-from-the-file_test.py` drives `do_download` against a fake yt-dlp that answers the info dict
the real generic extractor answers (`vcodec` and `acodec` absent) and writes real files, then reads the produced file with ffmpeg: Video
on a link with video downloads, "Video, no sound" comes back with **no audio stream at all**, Audio on an audio-only link downloads, and
the two refusals still hold where the link really lacks the shape.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

# 3. relink and check
def drop_orphan_bundles():
    named_now = {named('1')[0], named('2')[0]}
    tracked = set(subprocess.run(['git', 'ls-tree', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.split())
    for f in sorted(glob.glob(os.path.join(ROOT, 'app-*.js'))):
        base = os.path.basename(f)
        if base not in named_now and base not in tracked:
            os.remove(f)
            print('prep: removed the orphan bundle %s' % base)


drop_orphan_bundles()
subprocess.run(['sh', 'scripts/check-bundles.sh'], cwd=ROOT, check=True)
subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# 4. the plan
new1, head1 = named('1')
new2, head2 = named('2')
FILES = ['server/app.py', 'rounds/NUMBERS.md', 'scripts/prep-14207.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round14207-the-shape-is-read-from-the-file_test.py',
         'tests/round14207-the-shape-is-read-from-the-file.test.cjs']
GONE = []
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14207.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md', module, base] + FILES + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
