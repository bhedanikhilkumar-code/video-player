"""Round 13189 (downloader): the server makes the audio formats it says it can.

The panel offered MP3 and nothing else, so a person who wanted m4a, wav, ogg or opus had no way to ask. The server now takes a
codec with the converted-audio download and reports through /health which formats its own ffmpeg can make - a format listed and
then refused at the last step is worse than one never offered.

Two proofs, because two different claims are being made:

  1. the download asks yt-dlp for the codec the person picked, and refuses a format this ffmpeg cannot make before anything is
     downloaded;
  2. the formats it offers really are encodable here - each one is encoded by ffmpeg with the encoder the table names and read
     back with ffprobe, so "the server can make this" is measured rather than assumed.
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

EXPECT = {'mp3': ('mp3', 'libmp3lame'), 'm4a': ('m4a', 'aac'), 'wav': ('wav', 'pcm_s16le'),
          'ogg': ('ogg', 'libvorbis'), 'opus': ('opus', 'libopus')}


class AskedForTheRightCodec(unittest.TestCase):
    def _postprocessor(self, codec):
        seen = {}

        class FakeDownloader:
            def __init__(self, opts):
                seen['pp'] = (opts.get('postprocessors') or [{}])[0]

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
                b.do_download({'id': 'codec-' + codec}, {'url': 'unused', 'kind': 'mp3', 'codec': codec})
            except RuntimeError:
                pass
        return seen['pp']

    def test_the_download_asks_for_the_codec_that_was_picked(self):
        for codec in b.audio_codecs():
            pp = self._postprocessor(codec)
            self.assertEqual(pp.get('key'), 'FFmpegExtractAudio', codec + ': the extract-audio step is used')
            self.assertEqual(pp.get('preferredcodec'), 'vorbis' if codec == 'ogg' else codec, codec + ': the codec asked for')
            self.assertEqual(pp.get('preferredquality'), '192', codec + ': the bitrate default is unchanged')

    def test_a_format_this_server_cannot_make_is_refused_before_the_download(self):
        with patch.object(b, 'audio_codecs', lambda: ['mp3']):
            with self.assertRaises(b.Bad) as caught:
                b.do_download({'id': 'refused'}, {'url': 'unused', 'kind': 'mp3', 'codec': 'wav'})
        self.assertEqual(caught.exception.code, 'codec_unavailable')

    def test_an_unknown_format_is_refused(self):
        with self.assertRaises(b.Bad) as caught:
            b.do_download({'id': 'refused2'}, {'url': 'unused', 'kind': 'mp3', 'codec': 'flac'})
        self.assertEqual(caught.exception.code, 'bad_codec')


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg/ffprobe required')
class TheOfferedFormatsAreReal(unittest.TestCase):
    def test_each_offered_format_encodes_and_reads_back_as_itself(self):
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root, True)
        offered = b.audio_codecs()
        self.assertIn('mp3', offered, 'the server can always make MP3')
        for codec in offered:
            ext, enc = EXPECT[codec]
            out = os.path.join(root, 'probe.' + ext)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100',
                            '-t', '1', '-c:a', enc, out], check=True)
            info = json.loads(subprocess.check_output(
                ['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name', '-of', 'json', out], text=True))
            self.assertEqual(info['streams'][0]['codec_name'], {'mp3': 'mp3', 'm4a': 'aac', 'wav': 'pcm_s16le', 'ogg': 'vorbis', 'opus': 'opus'}[codec],
                             codec + ': the encoder named in the table really makes this format')


if __name__ == '__main__':
    unittest.main()
