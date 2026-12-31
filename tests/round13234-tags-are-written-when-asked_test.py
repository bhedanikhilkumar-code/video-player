"""Round 13234 (downloader): title and artist tags are written when the request asks for them, and never otherwise.

A converted download arrived with no title and no artist, so a folder of saved audio read in a player as a list of file names.
The tags are in the answer the server already has, so the only question is whether it asks yt-dlp to write them - and in which
order, because a postprocessor list is a pipeline and tags written before the conversion are tags the conversion throws away.

Held here: the metadata step is added after the audio conversion when the request asks, it is absent when the request does not,
and a tagged file really reads back with its title and artist on this box's ffmpeg (measured, not assumed).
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


class TheTagsAreWrittenWhenAsked(unittest.TestCase):
    def _pp(self, **p):
        seen = {}

        class FakeDownloader:
            def __init__(self, opts):
                seen['pp'] = list(opts.get('postprocessors') or [])

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def extract_info(self, url, download):
                raise RuntimeError('the request is what this case measures')

        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root, True)
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
            try:
                b.do_download({'id': 'tags'}, dict(p, url='unused'))
            except RuntimeError:
                pass
        return seen.get('pp', [])

    def test_a_converted_download_writes_the_tags_after_the_conversion(self):
        pp = self._pp(kind='mp3', tags=True)
        keys = [x.get('key') for x in pp]
        self.assertIn('FFmpegExtractAudio', keys, 'the audio is converted')
        self.assertIn('FFmpegMetadata', keys, 'and the tags are written')
        self.assertLess(keys.index('FFmpegExtractAudio'), keys.index('FFmpegMetadata'),
                        'the tags are written after the conversion, not before it')

    def test_an_untagged_request_adds_nothing(self):
        for p in ({'kind': 'mp3'}, {'kind': 'mp3', 'tags': False}, {'kind': 'audio'}, {'kind': 'video'}):
            pp = self._pp(**p)
            self.assertNotIn('FFmpegMetadata', [x.get('key') for x in pp],
                             'no tags are written unless the request asks (' + json.dumps(p) + ')')

    def test_the_original_audio_download_can_be_tagged_too(self):
        pp = self._pp(kind='audio', tags=True)
        self.assertIn('FFmpegMetadata', [x.get('key') for x in pp], 'a file kept as it came can carry its tags')


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg/ffprobe required')
class ATaggedFileReadsBackTagged(unittest.TestCase):
    def test_the_title_and_artist_survive_the_write(self):
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root, True)
        out = os.path.join(root, 'tagged.mp3')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100',
                        '-t', '1', '-c:a', 'libmp3lame', '-metadata', 'title=Fixture clip', '-metadata', 'artist=Fixture',
                        out], check=True)
        info = json.loads(subprocess.check_output(
            ['ffprobe', '-v', 'error', '-show_entries', 'format_tags=title,artist', '-of', 'json', out], text=True))
        tags = info['format']['tags']
        self.assertEqual(tags.get('title'), 'Fixture clip', 'the title is in the file')
        self.assertEqual(tags.get('artist'), 'Fixture', 'and so is the artist')


if __name__ == '__main__':
    unittest.main()
