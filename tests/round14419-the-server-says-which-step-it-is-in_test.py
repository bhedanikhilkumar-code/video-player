"""Round 14419 (downloader): the server says which step it is in.

The card could not tell a download at 90% from a conversion that had not started its own clock, because the server only ever reported a
number capped at 90. The server now reports `phase` - `download`, `trim`, `convert` - and this drives a real conversion with a fake yt-dlp
and reads the task while ffmpeg is working.
"""
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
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

SECONDS = 3.0


class FakeDownloader:
    def __init__(self, opts):
        self.opts = opts

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download):
        d = os.path.dirname(self.opts['outtmpl'])
        out = os.path.join(d, 'out.mp4')
        subprocess.run(['ffmpeg', '-v', 'error', '-y',
                        '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=25:duration=%d' % int(SECONDS),
                        '-f', 'lavfi', '-i', 'sine=frequency=440:duration=%d' % int(SECONDS),
                        '-t', str(SECONDS), '-pix_fmt', 'yuv420p', '-c:a', 'aac', out], check=True)
        return {'title': 'Phase Fixture', 'extractor_key': 'Generic', 'id': 'fixture', 'ext': 'mp4'}


class TheServerSaysWhichStepItIsIn(unittest.TestCase):
    def test_a_conversion_reports_the_convert_step(self):
        root = tempfile.mkdtemp()
        task = {'id': 'phase-1'}
        seen = []
        done = threading.Event()

        def go():
            try:
                with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
                    b.do_download(task, {'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video', 'vformat': 'webm'})
            finally:
                done.set()

        t = threading.Thread(target=go, daemon=True)
        t.start()
        while not done.is_set():
            seen.append(task.get('phase'))
            time.sleep(0.02)
        t.join(5)
        shutil.rmtree(root, True)
        self.assertIn('convert', seen, 'the convert step must be visible on the task: %r' % (sorted(set(map(str, seen))),))
        self.assertIn('download', seen, 'and so must the download it came from: %r' % (sorted(set(map(str, seen))),))

    def test_the_status_answer_carries_the_phase(self):
        with b.LOCK:
            b.TASKS['phase-2'] = {'id': 'phase-2', 'type': 'download', 'status': 'running', 'progress': 90, 'phase': 'convert'}
        try:
            out = b.app.test_client().get('/tasks/phase-2').get_json()
            self.assertEqual(out.get('phase'), 'convert', 'the card reads the step from the status answer: %r' % (out,))
        finally:
            with b.LOCK:
                b.TASKS.pop('phase-2', None)


if __name__ == '__main__':
    unittest.main(verbosity=2)
