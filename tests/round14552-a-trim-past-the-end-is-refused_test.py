"""Round 14517 (downloader): a trim past the end of the clip is refused, not answered with an empty file.

Measured on the live server (task 99fb2be75d4a49b88724263866b74b89): the 30-second MDN flower.mp4 asked for from 600 to 605 came back
status done with a 261-byte mp4 - a container header with no frames. A person was told the download was ready and saved a file no player
opens. The server compared the range only with itself and with MAX_SECONDS, never with the length of the clip it had just read.
"""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server'))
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
        return {'title': 'Range Fixture', 'extractor_key': 'Generic', 'id': 'fixture', 'ext': 'mp4', 'duration': SECONDS}


def frames_and_seconds(path):
    """(frames decoded, duration in seconds) for a real media file, read with ffmpeg and ffprobe themselves."""
    counted = subprocess.run(['ffprobe', '-v', 'error', '-count_frames', '-select_streams', 'v:0',
                              '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', path],
                             capture_output=True, text=True)
    try:
        frames = int((counted.stdout or '0').strip().split(',')[0] or 0)
    except ValueError:
        frames = 0
    dur = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path],
                         capture_output=True, text=True)
    try:
        seconds = float((dur.stdout or '0').strip() or 0)
    except ValueError:
        seconds = 0.0
    return frames, seconds


class ATrimPastTheEnd(unittest.TestCase):
    def run_task(self, body):
        # the work directory stays until the test has read the file it holds - deleting it in a finally meant every case
        # measured an empty path (found while writing this guard).
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root, True)
        task = {'id': 'range-1'}
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
            b.do_download(task, dict({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video'}, **body))
        files = []
        for dirpath, _dirs, names in os.walk(root):
            files += [os.path.join(dirpath, n) for n in names]
        return task, files

    def test_a_range_past_the_end_is_refused_and_leaves_no_file(self):
        try:
            task, files = self.run_task({'from': 600, 'to': 605})
        except b.Bad as e:
            self.assertEqual(e.code, 'range_past_end', 'the refusal names the range, not something else: %r' % (e.code,))
            return
        measured = []
        for f in files:
            try:
                measured.append(frames_and_seconds(f))
            except Exception:
                pass
        self.fail('a range past the end was answered with %r instead of a refusal, and left %r'
                  % (task.get('name'), measured))

    def test_a_range_inside_the_clip_still_works_and_has_frames(self):
        task, files = self.run_task({'from': 0, 'to': 2})
        self.assertEqual(task.get('status') or 'done', 'done', 'a valid range still finishes: %r' % (task,))
        media = [f for f in files if f.lower().endswith('.mp4')]
        self.assertTrue(media, 'a valid range produced a file: %r' % (files,))
        frames, seconds = frames_and_seconds(media[0])
        self.assertGreater(frames, 0, 'and the file has pictures in it, not just a header: %r frames, %r s' % (frames, seconds))
        self.assertGreater(seconds, 0.5, 'and it lasts about as long as was asked: %r s' % (seconds,))

    def test_a_range_too_short_to_hold_a_frame_is_refused(self):
        # measured on this box before the fix: from 2.99 to 3.0 of a 3 s clip answered done with a 1306-byte mp4 that decodes
        # zero pictures - a file a player opens and shows nothing in.
        try:
            task, files = self.run_task({'from': 2.99, 'to': 3.0})
        except b.Bad as e:
            self.assertEqual(e.code, 'range_past_end', 'the refusal names the range: %r' % (e.code,))
            return
        measured = []
        for f in files:
            try:
                measured.append(frames_and_seconds(f))
            except Exception:
                pass
        self.fail('a range with no room for a picture was answered with %r instead of a refusal: %r'
                  % (task.get('name'), measured))

    def test_an_end_past_the_clip_is_cut_at_the_end(self):
        task, files = self.run_task({'from': 1, 'to': 600})
        self.assertEqual(task.get('status') or 'done', 'done', 'a range that starts inside the clip finishes: %r' % (task,))
        media = [f for f in files if f.lower().endswith('.mp4')]
        self.assertTrue(media, 'and produces a file: %r' % (files,))
        frames, seconds = frames_and_seconds(media[0])
        self.assertGreater(frames, 0, 'with pictures in it: %r frames' % (frames,))
        self.assertLess(seconds, SECONDS, 'cut at the end of the clip rather than run past it: %r s' % (seconds,))


if __name__ == '__main__':
    unittest.main(verbosity=2)
