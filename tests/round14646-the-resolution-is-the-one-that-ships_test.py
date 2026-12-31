"""Round 14646 (downloader): the resolution the card reports is the one that ships, not the one before the conversion.

The server reads the height of the file it produced and the card holds it against the resolution that was picked (Round 14621).
That reading happened before the container conversion, and one of the containers scales the picture: "MP4 (smaller)" carries
`-vf scale=-2:min(720,ih)`, so a 1080p pick comes out 720p. Measured on this box with the real ffmpeg and the real do_download: a
1080p source converted with mp4-small produced a 720p file while the task answered height 1080 - the card compared 1080 against
1080, said nothing, and the person kept a 720p file under a 1080p choice. The card's own label says only "MP4 (smaller)";
nothing on it says the picture is capped at 720.

Two claims, two proofs, both on the file that was actually written:

  1. a 1080p source converted with mp4-small answers the height of the file it produced (720), not the height it started from;
  2. a conversion that does not scale answers the height it kept (1080) - the report follows the file, it is not a constant.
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
_SRC = {}


def source():
    """A two-second 1080p file with a picture and a sound, made once with the box's own ffmpeg."""
    if 'p' in _SRC:
        return _SRC['p']
    d = tempfile.mkdtemp()
    path = os.path.join(d, 'src.mp4')
    subprocess.run(['ffmpeg', '-nostdin', '-y',
                    '-f', 'lavfi', '-i', 'testsrc=size=1920x1080:rate=10:duration=2',
                    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2',
                    '-c:v', 'mpeg4', '-q:v', '8', '-c:a', 'aac', '-shortest', path],
                   check=True, capture_output=True, timeout=180)
    _SRC['p'] = path
    return path


class FakeDownloader:
    """A yt-dlp that writes the file a site would hand over, and answers an info dict for it."""

    made = {'opts': None}

    def __init__(self, opts):
        self.opts = opts
        FakeDownloader.made['opts'] = opts

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download):
        d = os.path.dirname(self.opts['outtmpl'])
        shutil.copy(source(), os.path.join(d, 'out.mp4'))
        return {'title': 'Fixture clip', 'extractor_key': 'Fixture', 'duration': 2}


def convert(payload):
    """Run the real do_download over the fixture and hand back the file it produced, plus the task it answered with."""
    root = tempfile.mkdtemp()
    out = tempfile.mkdtemp()
    try:
        task = {'id': 'conv-14646'}
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader), \
                patch.object(b.os, 'listdir', lambda d: sorted(_REAL_LISTDIR(d))):
            b.do_download(task, dict(payload, url='unused', kind='video'))
        made = os.path.join(root, task['id'], task['file'])
        kept = os.path.join(out, task['file'])
        shutil.copy(made, kept)
        return kept, task
    finally:
        shutil.rmtree(root, ignore_errors=True)


def height(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=height',
                        '-of', 'json', path], capture_output=True, text=True, timeout=120)
    streams = (json.loads(r.stdout or '{}') or {}).get('streams') or []
    return streams[0].get('height') if streams else None


class TheHeightIsTheOneThatShips(unittest.TestCase):
    def test_a_conversion_that_scales_down_answers_the_height_it_produced(self):
        path, task = convert({'vformat': 'mp4-small'})
        self.assertEqual(height(path), 720, 'the file really is 720p after the smaller-container conversion')
        self.assertEqual(task.get('height'), 720, 'and the answer the card compares is that 720, not the 1080 it started from')

    def test_a_conversion_that_does_not_scale_answers_the_height_it_kept(self):
        path, task = convert({'vformat': 'mp4'})
        self.assertEqual(height(path), 1080, 'a plain mp4 conversion keeps the picture it was given')
        self.assertEqual(task.get('height'), 1080, 'so the answer is that same 1080')


if __name__ == '__main__':
    unittest.main(verbosity=2)
