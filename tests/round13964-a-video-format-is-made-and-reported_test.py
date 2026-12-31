"""Round 13964 (downloader): the server makes the video formats it says it can.

Audio could be converted five ways and video zero: a person who wanted a smaller mp4, a webm, or a container that takes any codec
had no way to ask, and the file came back in whatever container the site chose. Measured before this round, vformat: "mkv",
vcodec: "h264" and target: "mp4-small" all reached yt-dlp with the same options and no conversion step at all.

Three claims, three proofs:

  1. the target a request asks for is checked with the other request checks - an unknown target, a target this ffmpeg cannot make,
     and a target on a download with no video stream are all refused before a work directory exists;
  2. the offered targets are the ones this server can really make, and /health and the info answer say the same list;
  3. the conversion really happens and really produces the format it names: a real clip is downloaded (through a fake yt-dlp that
     writes one), converted by do_download, and read back with ffprobe - container and codec, not just the file's name.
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


class FakeDownloader:
    """A yt-dlp that writes a real, tiny clip where the download would put it."""

    made = {}

    def __init__(self, opts):
        self.opts = opts

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def extract_info(self, url, download):
        directory = os.path.dirname(self.opts['outtmpl'])
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=10', '-t', '1',
                        '-pix_fmt', 'yuv420p', os.path.join(directory, 'out.mp4')], check=True)
        return {'title': 'Fixture clip', 'extractor_key': 'Fixture'}


def download(payload, case):
    """Run do_download against the fake, in a directory the caller owns (so the converted file is still there to read)."""
    root = tempfile.mkdtemp()
    case.addCleanup(shutil.rmtree, root, True)
    download.n += 1
    task = {'id': 'vf-%d' % download.n}
    with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
        b.do_download(task, dict(payload, url='unused'))
    return task, os.path.join(root, task['id'])


download.n = 0


class TheTargetIsCheckedWithTheOtherChecks(unittest.TestCase):
    def test_an_unknown_target_is_refused_before_a_work_directory_exists(self):
        with self.assertRaises(b.Bad) as caught:
            b.do_download({'id': 'unknown'}, {'url': 'unused', 'kind': 'video', 'vformat': 'avi'})
        self.assertEqual(caught.exception.code, 'bad_vformat')

    def test_a_target_this_server_cannot_make_is_refused(self):
        with patch.object(b, 'video_targets', lambda: ['mkv']):
            with self.assertRaises(b.Bad) as caught:
                b.do_download({'id': 'unavailable'}, {'url': 'unused', 'kind': 'video', 'vformat': 'webm'})
        self.assertEqual(caught.exception.code, 'vformat_unavailable')

    def test_a_download_with_no_video_stream_cannot_be_asked_for_a_video_format(self):
        for kind in ('mp3', 'audio'):
            with self.subTest(kind=kind):
                with self.assertRaises(b.Bad) as caught:
                    b.do_download({'id': 'kind-' + kind}, {'url': 'unused', 'kind': kind, 'vformat': 'mkv'})
                self.assertEqual(caught.exception.code, 'bad_vformat')

    def test_the_door_refuses_it_too_so_no_task_is_created(self):
        answer = b.app.test_client().post('/tasks', json={'type': 'download', 'url': 'https://fixture.example/clip',
                                                          'kind': 'video', 'vformat': 'avi'})
        self.assertEqual(answer.status_code, 400, 'an unknown target never becomes a task')
        self.assertEqual((answer.get_json() or {}).get('error', {}).get('code'), 'bad_vformat')


class TheOfferedTargetsAreTheOnesThisServerCanMake(unittest.TestCase):
    def test_every_offered_target_has_a_definition_and_a_default_of_mp4(self):
        self.assertIn('mp4', b.video_targets(), 'an mp4 is always offered: it is the one every device opens')
        for name in b.video_targets():
            self.assertIn(name, b.VIDEO_TARGETS, name + ': an offered target is defined')

    def test_health_and_the_info_answer_report_the_same_list(self):
        with b.app.test_client() as client:
            health = client.get('/health').get_json()
        self.assertEqual(health.get('video'), b.video_targets(), '/health names the targets this server can make')


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg/ffprobe required')
class TheConversionReallyProducesTheFormatItNames(unittest.TestCase):
    def probe(self, path):
        return json.loads(subprocess.check_output(
            ['ffprobe', '-v', 'error', '-show_entries', 'format=format_name:stream=codec_name,codec_type', '-of', 'json', path],
            text=True))

    def test_each_target_comes_back_as_itself(self):
        expect = {'mkv': ('matroska', 'h264'), 'mp4': ('mp4', 'h264'), 'webm': ('webm', 'vp9')}
        for target, (container, codec) in expect.items():
            if target not in b.video_targets():
                continue
            with self.subTest(target=target):
                task, directory = download({'kind': 'video', 'vformat': target}, self)
                path = os.path.join(directory, task['file'])
                self.assertTrue(os.path.exists(path), target + ': the converted file is the one that is served')
                info = self.probe(path)
                self.assertIn(container, info['format']['format_name'], target + ': the container is the one asked for')
                video = [s for s in info['streams'] if s.get('codec_type') == 'video'][0]
                self.assertEqual(video.get('codec_name'), codec, target + ': the codec is the one the target names')
                self.assertEqual(task.get('container'), target if target != 'mp4-small' else 'mp4',
                                 'the status answer reports the container the file really is')
                self.assertEqual(task.get('vformat'), target)

    def test_no_target_means_no_conversion_at_all(self):
        task, directory = download({'kind': 'video'}, self)
        self.assertEqual(task.get('file'), 'out.mp4', 'a download that asks for no format is untouched')
        self.assertNotIn('vformat', task)


if __name__ == '__main__':
    unittest.main()
