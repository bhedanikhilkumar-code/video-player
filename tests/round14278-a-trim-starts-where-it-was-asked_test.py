"""Round 14278 (downloader): a trimmed download starts and ends where the person asked.

The panel lets a person ask for "From" and "To", and the server cuts the clip with ffmpeg (13951 measured that the cut is measured after it
happens, and that the source cap and the kept-file cap are different limits). What nobody had driven is the picture: a duration can be
right while the content is wrong, which is exactly what a cut that forgets its start looks like.

Measured on 2026-12-25 with the real yt-dlp and ffmpeg on a 5.06 s clip: from 1 to 3 gave 2.00 s whose first frame matches the source at
1.5 s (SSIM 0.9665) and not the source at 0.5 s (0.8258); from 3 gave 2.06 s; to 2 gave 2.00 s; from 4 to 30 gave 1.06 s - the rest of the
clip, not the twenty-six seconds asked for. All of it holds.

This guard drives do_download against a fake yt-dlp that writes a clip whose picture changes every frame, then reads the produced file with
ffmpeg: the duration of each range, and - the assertion a duration alone cannot make - that the first frame of the trimmed clip matches the
source at the start the person asked for and not the source at zero.
"""
import json
import os
import re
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
FFPROBE = 'ffprobe'
SECONDS = 6.0


class FakeDownloader:
    """A yt-dlp whose link is a clip that visibly changes over time, so a frame says where it came from."""

    def __init__(self, opts):
        self.opts = opts

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download):
        directory = os.path.dirname(self.opts['outtmpl'])
        out = os.path.join(directory, 'out.mp4')
        subprocess.run([FFMPEG, '-v', 'error', '-y',
                        '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=25:duration=%d' % int(SECONDS),
                        '-f', 'lavfi', '-i', 'sine=frequency=440:duration=%d' % int(SECONDS),
                        '-t', str(SECONDS), '-pix_fmt', 'yuv420p', '-c:a', 'aac', out], check=True)
        # a copy the server never touches (it only picks files whose name starts with "out."), so the guard can compare the trimmed
        # picture with the source it came from - the server replaces the downloaded file with the trimmed one in place
        shutil.copyfile(out, os.path.join(directory, 'reference.mp4'))
        return {'title': 'Trim Fixture', 'extractor_key': 'Generic', 'id': 'fixture', 'ext': 'mp4'}


def probe(path):
    out = subprocess.run([FFPROBE, '-v', 'error', '-show_format', '-of', 'json', path], capture_output=True, text=True).stdout
    return float((json.loads(out or '{}').get('format') or {}).get('duration') or 0)


def frame(path, at, dest):
    subprocess.run([FFMPEG, '-v', 'error', '-y', '-ss', str(at), '-i', path, '-frames:v', '1', dest], check=True)
    return dest


def ssim(a, b):
    out = subprocess.run([FFMPEG, '-hide_banner', '-i', a, '-i', b, '-lavfi', 'ssim', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr or ''
    m = re.search(r'All:\s*([0-9.]+)', out)
    return float(m.group(1)) if m else None


def download(payload):
    root = tempfile.mkdtemp()
    task = {'id': 'trim-' + str(abs(hash(json.dumps(payload, sort_keys=True))) % 10 ** 8)}
    FakeDownloader.shape = None
    with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
        b.do_download(task, payload)
    out = os.path.join(root, task['id'], task['file'])
    return root, out, task


class ATrimStartsWhereItWasAsked(unittest.TestCase):
    def range_case(self, payload, want_seconds, start):
        root, out, task = download(payload)
        try:
            got = probe(out)
            self.assertAlmostEqual(got, want_seconds, delta=0.25,
                                   msg='the clip must be %s seconds long, not %s' % (want_seconds, got))
            work = tempfile.mkdtemp()
            try:
                here = frame(out, 0.5, os.path.join(work, 'trimmed.png'))
                reference = os.path.join(root, task['id'], 'reference.mp4')
                near = frame(reference, start + 0.5, os.path.join(work, 'near.png'))
                far = frame(reference, 0.5, os.path.join(work, 'far.png'))
                near_ssim, far_ssim = ssim(here, near), ssim(here, far)
                self.assertIsNotNone(near_ssim, 'the trimmed frame and the source frame must both decode')
                self.assertGreater(near_ssim, 0.90,
                                   msg='the first frame of the clip must be the picture at %ss (SSIM %s)' % (start, near_ssim))
                if abs(start - 0.5) > 0.6:
                    self.assertGreater(near_ssim, far_ssim + 0.05,
                                       msg='and not the picture at the start of the source: near %s vs far %s' % (near_ssim, far_ssim))
            finally:
                shutil.rmtree(work, True)
        finally:
            shutil.rmtree(root, True)

    def test_from_one_to_three(self):
        self.range_case({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video', 'from': 1, 'to': 3}, 2.0, 1.0)

    def test_from_three_to_the_end(self):
        self.range_case({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video', 'from': 3}, SECONDS - 3, 3.0)

    def test_to_two(self):
        self.range_case({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video', 'to': 2}, 2.0, 0.0)

    def test_a_range_past_the_end_does_not_invent_length(self):
        root, out, task = download({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video',
                                    'from': 4, 'to': 30})
        try:
            got = probe(out)
            self.assertAlmostEqual(got, SECONDS - 4, delta=0.3,
                                   msg='a range past the end must give the rest of the clip (%s), not the length asked for'
                                       % (SECONDS - 4))
        finally:
            shutil.rmtree(root, True)

    def test_a_trim_keeps_both_streams(self):
        root, out, task = download({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video',
                                    'from': 1, 'to': 3})
        try:
            info = subprocess.run([FFPROBE, '-v', 'error', '-show_streams', '-of', 'json', out],
                                  capture_output=True, text=True).stdout
            kinds = [s.get('codec_type') for s in (json.loads(info or '{}').get('streams') or [])]
            self.assertIn('video', kinds, 'a trimmed clip keeps its picture: %r' % (kinds,))
            self.assertIn('audio', kinds, 'and its sound: %r' % (kinds,))
        finally:
            shutil.rmtree(root, True)


if __name__ == '__main__':
    unittest.main(verbosity=2)
