#!/usr/bin/env python3
"""Round 14902 (w29, tooling): round13940's fake site hands back real bytes.

The guard's fake yt-dlp wrote a seven-byte text file called out.mp4. Round 14207 reads the shape of a download from the file
itself with ffmpeg, so that fixture is a file with no video stream: do_download refuses it as "This link carries sound only"
and four of the guard's five claims never ran. The fake now writes the smallest real container ffmpeg will make, so the
captions it asks about are measured on bytes a person could actually get.
"""
import io, sys

PATH = 'tests/round13940-captions-travel-with-the-file_test.py'

OLD = """    def extract_info(self, url, download):
        directory = os.path.dirname(self.opts['outtmpl'])
        for name in FakeDownloader.made['files']:
            with open(os.path.join(directory, name), 'w', encoding='utf-8') as fh:
                fh.write('fixture\\n')"""

NEW = """    def extract_info(self, url, download):
        directory = os.path.dirname(self.opts['outtmpl'])
        for name in FakeDownloader.made['files']:
            target = os.path.join(directory, name)
            if name.lower().endswith(('.mp4', '.mkv', '.webm', '.m4a')):
                # Round 14902 (w29): the shape of a download is read from the file itself (round 14207 probes it with
                # ffmpeg), so a seven-byte text file called out.mp4 is a file with no video stream and do_download
                # refuses it as "sound only" - the guard was red on a fixture, not on the app. The fake writes the
                # smallest real container ffmpeg will make, so every claim below is measured on bytes a person could get.
                shutil.copyfile(_real_media(name.rsplit('.', 1)[-1].lower()), target)
            else:
                with open(target, 'w', encoding='utf-8') as fh:
                    fh.write('fixture\\n')"""

HELPER = '''

def _real_media(ext):
    """A real, tiny media file for the fake site to hand back, made once per run with this box's own ffmpeg."""
    global _MEDIA
    if ext in _MEDIA:
        return _MEDIA[ext]
    directory = tempfile.mkdtemp(prefix='round13940-media-')
    target = os.path.join(directory, 'real.' + ext)
    if ext == 'm4a':
        args = ['ffmpeg', '-nostdin', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.3', '-c:a', 'aac', target]
    else:
        args = ['ffmpeg', '-nostdin', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=32x32:d=0.3',
                '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.3',
                '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', target]
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
    _MEDIA[ext] = target
    return target


_MEDIA = {}
'''

s = io.open(PATH, encoding='utf-8').read()
if '_real_media(' in s:
    print('round 14902: already applied')
    sys.exit(0)
if s.count(OLD) != 1:
    raise SystemExit('round 14902: the fake file writer is not in %s (%d matches)' % (PATH, s.count(OLD)))
s = s.replace(OLD, NEW)
anchor = '\nclass FakeDownloader:'
if s.count(anchor) != 1:
    raise SystemExit('round 14902: the fake class header is not in %s' % PATH)
s = s.replace(anchor, HELPER + anchor)
io.open(PATH, 'w', encoding='utf-8', newline='\n').write(s)
print('round 14902: the fake site hands back a real file')
