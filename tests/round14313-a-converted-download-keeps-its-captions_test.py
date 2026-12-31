"""Round 14313 (downloader): a converted download keeps its captions.

13940 made the captions travel with the file and 13964 let a person choose the container. Nobody had driven the two together: the convert
pass asked for `-c:s copy` in every container but mp4, and no container this server makes takes a mov_text track as it stands. Measured on
2026-12-25 with the real ffmpeg: a webm conversion was refused ("Only VP8 or VP9 or AV1 video and Vorbis or Opus audio and WebVTT
subtitles are supported for WebM") and an mkv one too ("Subtitle codec mov_text (94213) is not supported"), both after the whole download
had been pulled, and the person read "The video could not be converted."

This guard asks do_download for each container in turn, with captions, and reads the produced file back with ffmpeg: the container it came
back in, the streams it holds, the caption codec inside it, the cues and where they sit, and the row's own captions list.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'server'))
# w15 repair (guard triage): flask is not installed on every runner, and a traceback from this import is a red nobody can read -
# the server module cannot be driven here at all, which is the environment and not the code. This is the sentence
# scripts/ci-regressions.py counts as a skip, with its reason (the shape round 13953 / 14126 already uses).
try:
    import app as b
except ModuleNotFoundError as _missing:
    print('flask is not loadable on this box (%s), so the download server cannot be driven here' % _missing)
    raise SystemExit(2)

FFMPEG = 'ffmpeg'
FFPROBE = 'ffprobe'
SECONDS = 5.0
SRT = ('1\n00:00:00,500 --> 00:00:01,400\nONE\n\n'
       '2\n00:00:01,500 --> 00:00:02,400\nTWO\n\n'
       '3\n00:00:02,500 --> 00:00:03,400\nTHREE\n\n')
WANT = {'mp4': 'mov_text', 'webm': 'webvtt', 'mkv': 'subrip'}


class FakeDownloader:
    """A yt-dlp whose file comes back with a caption track embedded, the shape a download with captions has."""

    def __init__(self, opts):
        self.opts = opts

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download):
        directory = os.path.dirname(self.opts['outtmpl'])
        plain = os.path.join(directory, 'out.mp4')
        subprocess.run([FFMPEG, '-v', 'error', '-y',
                        '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=25:duration=%d' % int(SECONDS),
                        '-f', 'lavfi', '-i', 'sine=frequency=440:duration=%d' % int(SECONDS),
                        '-t', str(SECONDS), '-pix_fmt', 'yuv420p', '-c:a', 'aac', plain], check=True)
        cues = os.path.join(directory, 'cues.srt')
        with open(cues, 'w', encoding='utf-8') as fh:
            fh.write(SRT)
        embedded = os.path.join(directory, 'with-captions.mp4')
        subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', plain, '-i', cues,
                        '-map', '0:v:0', '-map', '0:a:0', '-map', '1:0',
                        '-c', 'copy', '-c:s', 'mov_text', embedded], check=True)
        os.replace(embedded, plain)
        return {'title': 'Convert Fixture', 'extractor_key': 'Generic', 'id': 'fixture', 'ext': 'mp4',
                'requested_subtitles': {'en': {'ext': 'vtt', 'data': SRT}}}


def download(payload):
    root = tempfile.mkdtemp()
    task = {'id': 'conv-' + str(abs(hash(json.dumps(payload, sort_keys=True))) % 10 ** 8)}
    with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
        b.do_download(task, payload)
    return root, os.path.join(root, task['id'], task['file']), task


def streams(path):
    out = subprocess.run([FFPROBE, '-v', 'error', '-show_streams', '-of', 'json', path],
                         capture_output=True, text=True).stdout
    return json.loads(out or '{}').get('streams') or []


def kinds(path):
    return [s.get('codec_type') for s in streams(path)]


def cues(path):
    out = subprocess.run([FFMPEG, '-v', 'error', '-i', path, '-map', '0:s:0', '-f', 'srt', '-'],
                         capture_output=True, text=True).stdout
    found = []
    for block in re.split(r'\n\s*\n', out.strip()):
        lines = [l for l in block.splitlines() if l.strip()]
        if len(lines) < 2:
            continue
        m = re.match(r'(\d+):(\d+):(\d+)[,.](\d+)\s*-->', lines[1])
        if not m:
            continue
        start = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3)) + int(m.group(4)) / 1000.0
        found.append((start, ' '.join(lines[2:]).strip()))
    return found


class AConvertedDownloadKeepsItsCaptions(unittest.TestCase):
    def container_case(self, target, ext, codec):
        payload = {'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video',
                   'subs': ['en'], 'vformat': target}
        try:
            root, out, task = download(payload)
        except Exception as e:  # the shipped conversion raised here, and that is the defect
            self.fail('a %s download with captions must convert, not fail: %s' % (ext, e))
        try:
            self.assertTrue(out.endswith('.' + ext),
                            msg='the file must come back in the container asked for: %s' % os.path.basename(out))
            held = kinds(out)
            self.assertIn('subtitle', held, msg='a converted download must keep its caption track: %r' % (held,))
            self.assertIn('video', held, 'and its picture: %r' % (held,))
            self.assertIn('audio', held, 'and its sound: %r' % (held,))
            codecs = [s.get('codec_name') for s in streams(out) if s.get('codec_type') == 'subtitle']
            self.assertEqual(codecs, [codec],
                             msg='a %s holds its captions as %s, not %r' % (ext, codec, codecs))
            got = cues(out)
            words = [w for _s, w in got]
            self.assertIn('TWO', words, msg='the cues must survive the conversion: %r' % (got,))
            self.assertAlmostEqual(got[0][0], 0.5, delta=0.3,
                                   msg='and keep their place: first cue at %s' % (got[0][0],))
            self.assertEqual(task.get('captions'), ['en'],
                             'the row must name the caption the file really holds: %r' % (task.get('captions'),))
        finally:
            shutil.rmtree(root, True)

    def test_a_webm_download_with_captions(self):
        self.container_case('webm', 'webm', WANT['webm'])

    def test_an_mkv_download_with_captions(self):
        self.container_case('mkv', 'mkv', WANT['mkv'])

    def test_an_mp4_download_with_captions(self):
        self.container_case('mp4', 'mp4', WANT['mp4'])

    def test_a_conversion_without_captions_is_still_a_conversion(self):
        root, out, task = download({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video',
                                    'vformat': 'webm'})
        try:
            self.assertTrue(out.endswith('.webm'), 'the container asked for is the container returned: %s' % out)
            held = kinds(out)
            self.assertIn('video', held, 'a plain conversion keeps its picture: %r' % (held,))
            self.assertIn('audio', held, 'and its sound: %r' % (held,))
        finally:
            shutil.rmtree(root, True)


if __name__ == '__main__':
    unittest.main(verbosity=2)
