"""Round 13951 (downloader): the size gate measures the clip, not the item it was cut from.

The free server refuses a download over 64 MB so the host's disk and its patience survive. A trim asks for a few seconds out of
an item, and the gate was measuring the whole source against that limit - so trimming a long item to a short clip was refused as
too large, which is the one thing a trim is for. The code's own note recorded TED with from=10 to=20 coming back too_large.

The gate is not removed here; it is moved onto the thing it is about. A trim pulls the whole source, so the source is held to
MAX_TRIM_BYTES, and the clip that comes out is measured against MAX_BYTES. A source too large to pull even for a clip is refused
with a sentence that says so, before a byte is downloaded where the site says how big the file is.

Four claims, four proofs:

  1. the cap a download is held to is the trim cap when a range is asked for, and the ordinary cap when it is not;
  2. the progress hook enforces that same cap - the state a person meets mid-download, not only the option;
  3. the finished clip is what is measured: a clip over the limit is refused with a sentence naming the clip, and one under it
     is kept;
  4. yt-dlp's own early refusal ("File is larger than max-filesize") reaches the panel as too_large with a sentence a person can
     act on, instead of the generic "the media request failed" that reads as a dead link.
"""
import os
import shutil
import sys
import tempfile
import types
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


class FakeDownloader:
    """A yt-dlp that records its options, writes the file a site would, and answers an info dict."""

    made = {'size': 350, 'opts': None}

    def __init__(self, opts):
        self.opts = opts
        FakeDownloader.made['opts'] = opts

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def extract_info(self, url, download):
        directory = os.path.dirname(self.opts['outtmpl'])
        with open(os.path.join(directory, 'out.mp4'), 'wb') as fh:
            fh.write(b'x' * FakeDownloader.made['size'])
        return {'title': 'Fixture clip', 'extractor_key': 'Fixture'}


def download(payload, source_size=350, cut_size=None):
    """Run do_download against the fake. cut_size is what the (stubbed) ffmpeg leaves behind for the clip."""
    root = tempfile.mkdtemp()
    try:
        FakeDownloader.made = {'size': source_size, 'opts': None}
        download.n += 1
        task = {'id': 'trim-%d' % download.n}

        def fake_ffmpeg(cmd, **kw):
            # Round 14909 (w29): the app probes with this same binary, so one fake has to answer three different questions -
            # what the file carries, how many frames the cut really kept, and the cut itself. It used to answer none of them
            # (no stderr at all), which is why this guard died on a missing attribute and then on a missing frame count.
            if 'null' in cmd:
                return types.SimpleNamespace(returncode=0, stdout='',
                                             stderr='frame=   12 fps=0.0 q=-1.0 size=N/A time=00:00:01.00 bitrate=N/A speed=1x\n')
            if '-i' in cmd and not any(a.startswith('-c') for a in cmd):
                return types.SimpleNamespace(returncode=0, stdout='', stderr=(
                    'Input #0, mov,mp4,m4a,3gp,3g2,mj2, from \'source.mp4\':\n'
                    '  Duration: 00:00:30.00, start: 0.000000, bitrate: 128 kb/s\n'
                    '  Stream #0:0[0x1](und): Video: h264 (High), yuv420p(progressive), 32x32, 25 fps\n'
                    '  Stream #0:1[0x2](und): Audio: aac (LC), 44100 Hz, mono, fltp\n'))
            with open(cmd[-1], 'wb') as fh:
                fh.write(b'y' * (source_size if cut_size is None else cut_size))
            return types.SimpleNamespace(returncode=0, stdout='', stderr='')

        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader), \
                patch.object(b, 'MAX_BYTES', 100), patch.object(b, 'MAX_TRIM_BYTES', 400), \
                patch.object(b.subprocess, 'run', fake_ffmpeg), \
                patch.object(b.os, 'listdir', lambda d: sorted(_REAL_LISTDIR(d))):
            b.do_download(task, dict(payload, url='unused'))
        return task, FakeDownloader.made['opts']
    finally:
        shutil.rmtree(root, ignore_errors=True)


download.n = 0


class TheCapIsTheOneTheDownloadNeeds(unittest.TestCase):
    def test_a_trim_is_held_to_the_trim_cap_and_a_plain_download_to_the_ordinary_one(self):
        task, opts = download({'kind': 'video', 'from': 10, 'to': 20}, source_size=350, cut_size=60)
        self.assertEqual(opts.get('max_filesize'), 400, 'a trim pulls the source, so it is held to the trim cap')
        task, opts = download({'kind': 'video'}, source_size=60)
        self.assertEqual(opts.get('max_filesize'), 100, 'a download with no range is held to the ordinary cap, unchanged')

    def test_the_progress_hook_enforces_the_same_cap(self):
        task, opts = download({'kind': 'video', 'from': 10, 'to': 20}, source_size=350, cut_size=60)
        hook = opts['progress_hooks'][0]
        hook({'status': 'downloading', 'downloaded_bytes': 200, 'total_bytes': 1000})  # over MAX_BYTES, under the trim cap
        task, opts = download({'kind': 'video'}, source_size=60)
        with self.assertRaises(b.Bad) as caught:
            opts['progress_hooks'][0]({'status': 'downloading', 'downloaded_bytes': 200, 'total_bytes': 1000})
        self.assertEqual(caught.exception.code, 'too_large', 'with no trim, the same bytes are still too many')


class TheClipIsWhatIsMeasured(unittest.TestCase):
    def test_a_clip_under_the_limit_is_kept_even_from_a_source_over_it(self):
        task, opts = download({'kind': 'video', 'from': 10, 'to': 20}, source_size=350, cut_size=60)
        self.assertEqual(task.get('file'), 'out.mp4', 'a long source trimmed to a short clip is a file this server keeps')
        self.assertNotIn('error', task)

    def test_a_clip_over_the_limit_is_refused_in_its_own_words(self):
        with self.assertRaises(b.Bad) as caught:
            download({'kind': 'video', 'from': 10, 'to': 20}, source_size=350, cut_size=350)
        self.assertEqual(caught.exception.code, 'too_large')
        self.assertIn('clip', caught.exception.msg, 'the sentence is about the clip, not about the source it came from')


class AnEarlyRefusalIsTheSameAnswer(unittest.TestCase):
    def test_a_file_over_the_cap_reaches_the_panel_as_too_large(self):
        class Slots:
            # Round 14095 (downloader): run() takes the slot itself since round 13953 moved it into the thread, so the stub needs
            # acquire() as well as release(). Without it the guard failed on an AttributeError that said nothing about the trim
            # it is named for.
            def acquire(self, *a, **k):
                return True

            def release(self):
                pass

        task = {'id': 'early', 'type': 'download', 'status': 'queued'}
        # run() calls do_download itself for a download task; the refusal is what yt-dlp raises when the site says how big
        # the file is before anything is fetched.
        with patch.object(b, 'JOBS', Slots()), \
                patch.object(b, 'do_download', side_effect=RuntimeError('File is larger than max-filesize (999999999 bytes > 67108864 bytes)')):
            b.run(task, None, {})
        self.assertEqual(task['status'], 'error')
        self.assertEqual(task['error']['code'], 'too_large', 'the size gate working early is not a dead link')
        self.assertIn('larger', task['error']['message'])


if __name__ == '__main__':
    unittest.main()
