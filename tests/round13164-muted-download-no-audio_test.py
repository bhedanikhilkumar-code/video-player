"""Round 13164 (downloader): a muted download carries no audio track.

The panel could trim a video but could not hand back a file with the sound taken out - the shape a person wants for a background
loop or a clip they will lay their own sound over. The server asks for the best video-only stream where the site has one, and
where it does not it strips the audio after the download, so the saved file never carries a track that was not asked for.

This drives do_download with a fake downloader that produces a real file with both streams, then reads the saved file back with
ffprobe: a video stream must be there and an audio stream must not.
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


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg/ffprobe required')
class MutedDownloadTests(unittest.TestCase):
    def _run(self, kind, payload_extra=None):
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root, True)
        fixture = os.path.join(root, 'fixture.mp4')
        subprocess.run(['ffmpeg', '-v', 'error', '-y',
                        '-f', 'lavfi', '-i', 'color=c=blue:s=160x90:r=25',
                        '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100',
                        '-t', '2', '-c:v', 'libx264', '-g', '50', '-c:a', 'aac', fixture], check=True)
        seen = {}

        class FakeDownloader:
            def __init__(self, opts):
                self.opts = opts
                seen['format'] = opts.get('format')

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def extract_info(self, url, download):
                shutil.copyfile(fixture, self.opts['outtmpl'].replace('%(ext)s', 'mp4'))
                return {'title': 'fixture clip', 'extractor_key': 'Fixture'}

        task = {'id': 'muted-fixture'}
        body = {'url': 'unused-local-fixture', 'kind': kind}
        body.update(payload_extra or {})
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
            b.do_download(task, body)
        saved = os.path.join(task['dir'], task['file'])
        info = json.loads(subprocess.check_output(
            ['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'json', saved], text=True))
        return seen, {s['codec_type'] for s in info['streams']}, task, saved

    def test_a_muted_download_keeps_the_video_and_drops_the_audio(self):
        seen, streams, task, saved = self._run('muted')
        self.assertEqual(streams, {'video'}, 'the saved file has a video stream and no audio stream')
        self.assertTrue(str(seen['format']).startswith('bv*'), 'the server asked for a video-only stream first')
        self.assertTrue(task['name'].endswith('.mp4'), 'and the file keeps its real extension: ' + task['name'])

    def test_a_video_download_still_keeps_its_audio(self):
        seen, streams, task, saved = self._run('video')
        self.assertEqual(streams, {'video', 'audio'}, 'the ordinary video download is untouched')


if __name__ == '__main__':
    unittest.main()
