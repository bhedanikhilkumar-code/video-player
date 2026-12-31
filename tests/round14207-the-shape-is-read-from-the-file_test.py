"""Round 14207 (downloader): the shape of the file is read from the file, not from yt-dlp's info dict.

14163 stopped yt-dlp's silent swap between Audio and Video by reading the info dict's `vcodec`. A plain direct link answers that field
as None - measured on this box: extract_info of a .mp4 gives vcodec None, acodec None - so Video and "Video, no sound" were refused on
links that really have video.

This drives do_download against a fake yt-dlp that answers the info dict the real generic extractor answers (no vcodec, no acodec) and
writes a real file, then reads the produced file back with ffmpeg: the shape the person gets, not the metadata the server was told.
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


class FakeDownloader:
    """A yt-dlp whose link carries what the case says, answering the info dict a generic extractor really answers."""

    shape = 'both'   # both | video_only | audio_only

    def __init__(self, opts):
        self.opts = opts

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download):
        directory = os.path.dirname(self.opts['outtmpl'])
        shape = FakeDownloader.shape
        # a real yt-dlp converts when the request carries the extraction postprocessor; the fake writes what that step would leave
        if any(str((pp or {}).get('key') or '') == 'FFmpegExtractAudio' for pp in (self.opts.get('postprocessors') or [])):
            out = os.path.join(directory, 'out.mp3')
            subprocess.run([FFMPEG, '-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1',
                            '-c:a', 'libmp3lame', '-b:a', '192k', out], check=True)
            return {'title': 'Fixture Clip', 'extractor_key': 'Generic', 'id': 'fixture', 'ext': 'mp3'}
        if shape == 'audio_only':
            out = os.path.join(directory, 'out.m4a')
            subprocess.run([FFMPEG, '-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1',
                            '-c:a', 'aac', out], check=True)
        elif shape == 'video_only':
            out = os.path.join(directory, 'out.mp4')
            subprocess.run([FFMPEG, '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=64x48:rate=5', '-t', '1',
                            '-pix_fmt', 'yuv420p', '-an', out], check=True)
        else:
            out = os.path.join(directory, 'out.mp4')
            subprocess.run([FFMPEG, '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=64x48:rate=5',
                            '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-t', '1',
                            '-pix_fmt', 'yuv420p', '-c:a', 'aac', out], check=True)
        # the real generic extractor sends neither field for a direct file link
        return {'title': 'Fixture Clip', 'extractor_key': 'Generic', 'id': 'fixture', 'ext': 'm4a' if shape == 'audio_only' else 'mp4'}


def streams(path):
    out = subprocess.run([FFMPEG, '-nostdin', '-i', path], capture_output=True, text=True).stderr or ''
    return re.findall(r'Stream #\d+:\d+[^:]*: (Video|Audio):', out)


def attempt(payload, shape):
    root = tempfile.mkdtemp()
    task = {'id': 's-' + str(abs(hash((json.dumps(payload, sort_keys=True), shape))) % 10 ** 8)}
    FakeDownloader.shape = shape
    code = None
    try:
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
            b.do_download(task, payload)
    except b.Bad as e:
        code = e.code
    produced, streams_seen = None, []
    directory = os.path.join(root, task['id'])
    if os.path.isdir(directory):
        for f in sorted(os.listdir(directory)):
            if f.startswith('out.'):
                produced = f
                streams_seen = streams(os.path.join(directory, f))
                break
    shutil.rmtree(root, True)
    return code, produced, streams_seen, task.get('name')


URL = 'https://fixture.invalid/clip.mp4'


class TheShapeIsReadFromTheFile(unittest.TestCase):
    def test_video_on_a_link_with_video_downloads(self):
        code, produced, seen, _name = attempt({'type': 'download', 'url': URL, 'kind': 'video'}, 'both')
        self.assertIsNone(code, 'a plain link with video must download when Video is asked for - this is the regression 14163 caused')
        self.assertIn('Video', seen, 'and the file really carries a video stream: %r' % (seen,))

    def test_video_without_sound_comes_back_with_no_audio_stream(self):
        code, produced, seen, name = attempt({'type': 'download', 'url': URL, 'kind': 'muted'}, 'both')
        self.assertIsNone(code, 'a link with video must download when "Video, no sound" is asked for')
        self.assertIn('Video', seen, 'the silent file keeps its video stream: %r' % (seen,))
        self.assertNotIn('Audio', seen, 'and it carries no audio stream at all: %r' % (seen,))

    def test_video_on_an_audio_only_link_is_refused(self):
        code, produced, seen, _name = attempt({'type': 'download', 'url': URL, 'kind': 'video'}, 'audio_only')
        self.assertEqual(code, 'no_video', 'an audio-only link has no video to save (it came back as %r %r)' % (produced, seen))

    def test_video_without_sound_on_an_audio_only_link_is_refused(self):
        code, produced, seen, _name = attempt({'type': 'download', 'url': URL, 'kind': 'muted'}, 'audio_only')
        self.assertEqual(code, 'no_video', 'nor a silent video (it came back as %r %r)' % (produced, seen))

    def test_audio_on_a_link_whose_only_stream_carries_video_is_refused(self):
        code, produced, seen, _name = attempt({'type': 'download', 'url': URL, 'kind': 'audio'}, 'both')
        self.assertEqual(code, 'no_audio_only', 'Audio must not answer with the video file (it came back as %r %r)' % (produced, seen))

    def test_audio_on_an_audio_only_link_downloads_and_carries_sound(self):
        code, produced, seen, name = attempt({'type': 'download', 'url': URL, 'kind': 'audio'}, 'audio_only')
        self.assertIsNone(code, 'an audio-only link must download when Audio is asked for')
        self.assertIn('Audio', seen, 'and the file carries sound: %r' % (seen,))
        self.assertNotIn('Video', seen, 'and no video: %r' % (seen,))

    def test_mp3_from_a_video_link_still_converts(self):
        code, produced, seen, name = attempt({'type': 'download', 'url': URL, 'kind': 'mp3', 'quality': '192'}, 'both')
        self.assertIsNone(code, 'MP3 from a link with video must still work')
        self.assertTrue(str(name or '').endswith('.mp3'), 'and it comes back as an mp3: %r' % (name,))


if __name__ == '__main__':
    unittest.main(verbosity=2)
