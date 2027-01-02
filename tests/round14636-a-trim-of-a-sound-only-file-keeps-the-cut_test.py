"""Round 14636 (downloader): a trim of a sound-only file keeps the cut.

The trim cuts the file the server already pulled, with ffmpeg's maps written out by hand. The video map was written as a demand -
`-map 0:v:0` - so a file with no picture had no such stream and ffmpeg refused the whole cut. Measured on the live server
(2026-12-26): the same SoundCloud track downloaded whole as a 4.3 MB m4a in 213.9 s, and the same track asked for 0 to 10 answered
extract_failed with "The media request failed. Try another supported link." - a sentence about the link for a file the server had
already fetched. ffmpeg's own words were "Stream map '0:v:0' matches no streams". A direct .mp4 trimmed fine in the same minute,
which is why nothing caught it: every trim anybody tried had a picture in it.

Two claims, two proofs, both on the real ffmpeg and the real do_download:

  1. a sound-only file trimmed 1 s to 3 s comes back as a file of about two seconds that carries sound, and is not refused;
  2. a file with a picture and a sound still comes back with both after the same cut - the fix must not buy the sound by
     dropping the picture.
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

_REAL_LISTDIR = os.listdir
_FIXTURES = {}


def fixture(kind):
    """A six-second source of the shape asked for, made once with the box's own ffmpeg."""
    if kind in _FIXTURES:
        return _FIXTURES[kind]
    d = tempfile.mkdtemp()
    if kind == 'audio':
        path = os.path.join(d, 'src.m4a')
        args = ['-f', 'lavfi', '-i', 'sine=frequency=440:duration=6', '-c:a', 'aac', path]
    else:
        path = os.path.join(d, 'src.mp4')
        args = ['-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=25:duration=6',
                '-f', 'lavfi', '-i', 'sine=frequency=440:duration=6',
                '-c:v', 'mpeg4', '-q:v', '5', '-c:a', 'aac', '-shortest', path]
    subprocess.run(['ffmpeg', '-nostdin', '-y'] + args, check=True, capture_output=True, timeout=180)
    _FIXTURES[kind] = path
    return path


class FakeDownloader:
    """A yt-dlp that writes the fixture a site would hand over, and answers an info dict for it."""

    made = {'src': None, 'opts': None}

    def __init__(self, opts):
        self.opts = opts
        FakeDownloader.made['opts'] = opts

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download):
        src = FakeDownloader.made['src']
        d = os.path.dirname(self.opts['outtmpl'])
        shutil.copy(src, os.path.join(d, 'out' + os.path.splitext(src)[1]))
        return {'title': 'Fixture clip', 'extractor_key': 'Fixture', 'duration': 6}


def trim(payload, kind):
    """Run the real do_download over the fixture, and hand back the file it produced plus the task."""
    root = tempfile.mkdtemp()
    out = tempfile.mkdtemp()
    try:
        FakeDownloader.made = {'src': fixture(kind), 'opts': None}
        task = {'id': 'trim-14636'}
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader), \
                patch.object(b.os, 'listdir', lambda d: sorted(_REAL_LISTDIR(d))):
            b.do_download(task, dict(payload, url='unused'))
        made = os.path.join(root, task['id'], task['file'])
        kept = os.path.join(out, task['file'])
        shutil.copy(made, kept)
        return kept, task
    finally:
        shutil.rmtree(root, ignore_errors=True)


def probe(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration:stream=codec_type',
                        '-of', 'json', path], capture_output=True, text=True, timeout=120)
    got = json.loads(r.stdout or '{}')
    streams = [s.get('codec_type') for s in got.get('streams') or []]
    try:
        dur = float((got.get('format') or {}).get('duration'))
    except (TypeError, ValueError):
        dur = None
    return streams, dur


class ASoundOnlyFileCanBeTrimmed(unittest.TestCase):
    def test_a_sound_only_file_trimmed_one_to_three_comes_back_as_a_clip(self):
        path, task = trim({'kind': 'audio', 'from': 1, 'to': 3}, 'audio')
        streams, dur = probe(path)
        self.assertIn('audio', streams, 'the clip carries the sound it was cut for')
        self.assertNotIn('video', streams, 'a sound-only source stays sound-only')
        self.assertTrue(dur and 1.4 <= dur <= 2.6, 'the clip is the two seconds asked for, not the whole file: %r' % (dur,))


class APictureSurvivesTheSameCut(unittest.TestCase):
    def test_a_file_with_a_picture_keeps_its_picture_and_its_sound(self):
        path, task = trim({'kind': 'video', 'from': 1, 'to': 3}, 'video')
        streams, dur = probe(path)
        self.assertIn('video', streams, 'the picture is still there after the cut')
        self.assertIn('audio', streams, 'and so is the sound')
        self.assertTrue(dur and 1.4 <= dur <= 2.6, 'the clip is the two seconds asked for: %r' % (dur,))


if __name__ == '__main__':
    unittest.main(verbosity=2)
