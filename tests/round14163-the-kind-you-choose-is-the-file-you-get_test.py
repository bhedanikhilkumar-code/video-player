"""Round 14163 (downloader): the kind a person chooses is the file they get, or a sentence saying why it cannot be.

Measured with the real yt-dlp on 2026-12-25, not stubs: a direct .mp4 whose only stream carries video, asked for as "Audio file (no
conversion)", came back as the video - 1,128,375 bytes, h264+aac, .mp4, the same file "Video" gives. The SoundCloud track asked for as
"Video" came back as the sound - 4,315,798 bytes, aac only, .m4a, the same file "Audio" gives. The queue row named the kind that was
chosen both times. yt-dlp's fallback did that: the server asks for bestaudio/best or bv*+ba/b, and a link without a stream of that
shape quietly gets the other one.

This drives do_download against a fake yt-dlp that writes a real file and says which stream it used, in both directions, and asserts
that the request is refused with the code that says which shape is missing - and that a link which really has the shape asked for is
still downloaded.
"""
import json
import os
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
    """A yt-dlp whose link has the shape the case says, and which writes the file that shape would give."""

    vcodec = 'h264'

    def __init__(self, opts):
        self.opts = opts

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download):
        directory = os.path.dirname(self.opts['outtmpl'])
        # a real yt-dlp converts when the request carries the extraction postprocessor; the fake writes the file that step would
        # leave behind, so the guard measures the server's own choice of file rather than the fake's
        converting = any(str((pp or {}).get('key') or '') == 'FFmpegExtractAudio' for pp in (self.opts.get('postprocessors') or []))
        if converting:
            out = os.path.join(directory, 'out.mp3')
            subprocess.run([FFMPEG, '-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1',
                            '-c:a', 'libmp3lame', '-b:a', '192k', out], check=True)
            return {'title': 'Fixture Clip', 'extractor_key': 'Fixture', 'id': 'fixture', 'vcodec': 'none', 'ext': 'mp3'}
        if FakeDownloader.vcodec == 'none':
            out = os.path.join(directory, 'out.m4a')
            subprocess.run([FFMPEG, '-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1',
                            '-c:a', 'aac', out], check=True)
        else:
            out = os.path.join(directory, 'out.mp4')
            subprocess.run([FFMPEG, '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=64x48:rate=5',
                            '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1', '-t', '1',
                            '-pix_fmt', 'yuv420p', '-c:a', 'aac', out], check=True)
        return {'title': 'Fixture Clip', 'extractor_key': 'Fixture', 'id': 'fixture', 'vcodec': FakeDownloader.vcodec,
                'ext': 'm4a' if FakeDownloader.vcodec == 'none' else 'mp4'}


def attempt(payload, vcodec):
    """Run one download against a link of that shape; return the error code (or None) and the file that came back."""
    root = tempfile.mkdtemp()
    task = {'id': 'k-' + str(abs(hash((json.dumps(payload, sort_keys=True), vcodec))) % 10 ** 8)}
    FakeDownloader.vcodec = vcodec
    code = None
    try:
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
            b.do_download(task, payload)
    except b.Bad as e:
        code = e.code
    finally:
        pass
    produced = None
    directory = os.path.join(root, task['id'])
    if os.path.isdir(directory):
        for f in sorted(os.listdir(directory)):
            if f.startswith('out.'):
                produced = f
                break
    shutil.rmtree(root, True)
    return code, produced, task.get('name')


URL = 'https://fixture.invalid/clip'


class TheKindYouChoose(unittest.TestCase):
    def test_audio_on_a_link_with_only_a_combined_stream_is_refused(self):
        code, produced, _name = attempt({'type': 'download', 'url': URL, 'kind': 'audio'}, 'h264')
        self.assertEqual(code, 'no_audio_only',
                         'asking for Audio on a link whose only stream carries video must be refused, not answered with the video '
                         '(it came back as %r)' % (produced,))

    def test_video_on_a_link_that_has_no_video_is_refused(self):
        code, produced, _name = attempt({'type': 'download', 'url': URL, 'kind': 'video'}, 'none')
        self.assertEqual(code, 'no_video',
                         'asking for Video on an audio-only link must be refused, not answered with the sound (it came back as %r)'
                         % (produced,))

    def test_video_without_sound_on_a_link_that_has_no_video_is_refused(self):
        code, produced, _name = attempt({'type': 'download', 'url': URL, 'kind': 'muted'}, 'none')
        self.assertEqual(code, 'no_video',
                         'asking for a silent video on an audio-only link must be refused (it came back as %r)' % (produced,))

    def test_audio_on_a_link_that_has_an_audio_only_stream_is_downloaded(self):
        code, produced, name = attempt({'type': 'download', 'url': URL, 'kind': 'audio'}, 'none')
        self.assertIsNone(code, 'a link that really has an audio-only stream must still download')
        self.assertEqual(produced, 'out.m4a', 'and the file is the audio the link carries')
        self.assertTrue(str(name or '').endswith('.m4a'), 'and it is saved as that file: %r' % (name,))

    def test_video_on_a_link_that_has_video_is_downloaded(self):
        code, produced, _name = attempt({'type': 'download', 'url': URL, 'kind': 'video'}, 'h264')
        self.assertIsNone(code, 'a link that really has video must still download')
        self.assertEqual(produced, 'out.mp4', 'and the file is the video the link carries')

    def test_mp3_on_an_audio_only_link_still_converts(self):
        code, produced, name = attempt({'type': 'download', 'url': URL, 'kind': 'mp3', 'quality': '192'}, 'none')
        self.assertIsNone(code, 'MP3 from an audio-only link must still work - that is the conversion the refusal points people to')
        self.assertTrue(str(name or '').endswith('.mp3'), 'and it comes back as an mp3: %r' % (name,))


if __name__ == '__main__':
    unittest.main(verbosity=2)
