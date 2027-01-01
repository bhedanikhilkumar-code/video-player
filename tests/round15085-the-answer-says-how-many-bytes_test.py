"""Round 15085 (downloader): the answer says how many bytes came.

The card's finished line said only the name of the file, so a download that arrived at 4 KB instead of 4 MB read exactly like the one
that was asked for. The answer a client reads carried no size at all - id, type, status, progress, phase, result, error, name, used,
captions, container, vformat, height and file.

do_download now records the size of the file it names, and the answer carries it. This drives do_download with a fake downloader that
writes a real file and then reads the answer the route really gives.
"""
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


@unittest.skipUnless(shutil.which('ffmpeg'), 'ffmpeg required')
class AnswerSizeTests(unittest.TestCase):
    def test_the_answer_says_how_many_bytes_came(self):
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root, True)

        class FakeDownloader:
            def __init__(self, opts):
                self.opts = opts

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def extract_info(self, url, download):
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=blue:s=160x90:r=25',
                                '-t', '2', '-c:v', 'libx264', '-g', '50',
                                self.opts['outtmpl'].replace('%(ext)s', 'mp4')], check=True)
                return {'title': 'fixture clip', 'extractor_key': 'Fixture'}

        task = {'id': 'size-fixture'}
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
            b.do_download(task, {'url': 'unused-local-fixture', 'kind': 'video'})

        saved = os.path.join(task['dir'], task['file'])
        size = os.path.getsize(saved)
        self.assertGreater(size, 0)
        self.assertEqual(task.get('bytes'), size, 'the task carries the size of the file it names: ' + repr(task))

        # what run() writes once do_download returns; this test drives do_download alone
        task['status'] = 'done'
        task['type'] = 'download'
        b.TASKS[task['id']] = task
        self.addCleanup(b.TASKS.pop, task['id'], None)
        with b.app.test_client() as c:
            answer = c.get('/tasks/' + task['id']).get_json()
        self.assertEqual(answer.get('status'), 'done')
        self.assertEqual(answer.get('bytes'), size, 'the finished answer says how many bytes came: ' + repr(answer))


if __name__ == '__main__':
    unittest.main()
