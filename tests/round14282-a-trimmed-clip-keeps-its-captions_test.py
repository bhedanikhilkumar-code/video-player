"""Round 14282 (downloader): a trimmed clip keeps the captions it was saved with.

13940 made the captions travel with the file and 14278 made the cut start where the person asked; nobody had driven the two together. The
trim runs after the download, and ffmpeg's default mapping for an mp4 output takes the picture and the sound and leaves the subtitle stream
behind - so a person who asked for captions and a range got a clip without the captions, with the queue row still saying the file held them.

Measured on 2026-12-25 with the real ffmpeg: a 5 s clip carrying one mov_text track came out of the shipped trim command with video and audio
only. With the maps explicit and the subtitle copied, the cut from 1 s for 2 s carries the track, the cue that falls inside the range keeps
its words and its place (the cue at 1.5 s reads as 0.5 s), and the cue before the range is gone.

This guard drives do_download against a fake yt-dlp that writes a clip with an embedded caption track and reports the language it fetched,
then reads the produced file back with ffmpeg: the streams it carries, the cues it holds and where they start, and the row's own captions
list against what the file really holds.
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
SRT = ('1\n00:00:00,500 --> 00:00:01,400\nONE\n\n'
       '2\n00:00:01,500 --> 00:00:02,400\nTWO\n\n'
       '3\n00:00:02,500 --> 00:00:03,400\nTHREE\n\n'
       '4\n00:00:03,500 --> 00:00:04,400\nFOUR\n\n')


class FakeDownloader:
    """A yt-dlp whose file comes back with a caption track embedded, the shape a download with captions has."""

    def __init__(self, opts):
        self.opts = opts

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download):
        directory = os.path.dirname(self.opts['outtmpl'])
        plain = os.path.join(directory, 'out.mp4')
        subprocess.run([FFMPEG, '-v', 'error', '-y',
                        '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=25:duration=%d' % int(SECONDS),
                        '-f', 'lavfi', '-i', 'sine=frequency=440:duration=%d' % int(SECONDS),
                        '-t', str(SECONDS), '-pix_fmt', 'yuv420p', '-c:a', 'aac', plain], check=True)
        cues = os.path.join(directory, 'cues.srt')
        with open(cues, 'w', encoding='utf-8') as fh:
            fh.write(SRT)
        embedded = os.path.join(directory, 'with-captions.mp4')
        subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', plain, '-i', cues,
                        '-map', '0:v:0', '-map', '0:a:0', '-map', '1:0',
                        '-c', 'copy', '-c:s', 'mov_text', embedded], check=True)
        os.replace(embedded, plain)
        return {'title': 'Caption Fixture', 'extractor_key': 'Generic', 'id': 'fixture', 'ext': 'mp4',
                'requested_subtitles': {'en': {'ext': 'vtt', 'data': SRT}}}


def download(payload):
    root = tempfile.mkdtemp()
    task = {'id': 'caps-' + str(abs(hash(json.dumps(payload, sort_keys=True))) % 10 ** 8)}
    with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
        b.do_download(task, payload)
    return root, os.path.join(root, task['id'], task['file']), task


def streams(path):
    out = subprocess.run([FFPROBE, '-v', 'error', '-show_streams', '-of', 'json', path],
                         capture_output=True, text=True).stdout
    return [s.get('codec_type') for s in (json.loads(out or '{}').get('streams') or [])]


def duration(path):
    out = subprocess.run([FFPROBE, '-v', 'error', '-show_format', '-of', 'json', path],
                         capture_output=True, text=True).stdout
    return float((json.loads(out or '{}').get('format') or {}).get('duration') or 0)


def picture_duration(path):
    """How long the picture runs. A copied cue that straddles the end keeps its words, so the container can run a moment past the
    picture; the range a person asked for is the picture."""
    out = subprocess.run([FFPROBE, '-v', 'error', '-select_streams', 'v:0', '-show_streams', '-of', 'json', path],
                         capture_output=True, text=True).stdout
    streams = json.loads(out or '{}').get('streams') or [{}]
    return float(streams[0].get('duration') or duration(path))


def cues(path):
    """The caption cues the file really holds, as (start seconds, text)."""
    if 'subtitle' not in streams(path):
        return []
    out = subprocess.run([FFMPEG, '-v', 'error', '-i', path, '-map', '0:s:0', '-f', 'srt', '-'],
                         capture_output=True, text=True).stdout
    found = []
    for block in re.split(r'\n\s*\n', out.strip()):
        lines = [l for l in block.splitlines() if l.strip()]
        if len(lines) < 2:
            continue
        m = re.match(r'(\d+):(\d+):(\d+)[,.](\d+)\s*-->', lines[1] if '-->' in lines[1] else lines[0])
        if not m:
            continue
        start = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + int(m.group(3)) + int(m.group(4)) / 1000.0
        text = ' '.join(lines[2:]).strip() if '-->' in lines[1] else ''
        found.append((start, text))
    return found


class ATrimmedClipKeepsItsCaptions(unittest.TestCase):
    def test_a_trim_keeps_the_caption_track(self):
        root, out, task = download({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video',
                                    'subs': ['en'], 'from': 1, 'to': 3})
        try:
            kinds = streams(out)
            self.assertIn('subtitle', kinds,
                          msg='a trimmed clip must keep the caption track the download embedded: %r' % (kinds,))
            self.assertIn('video', kinds, 'and its picture: %r' % (kinds,))
            self.assertIn('audio', kinds, 'and its sound: %r' % (kinds,))
            got = picture_duration(out)
            self.assertAlmostEqual(got, 2.0, delta=0.25, msg='the cut is still the range asked for, not %s' % got)
            held = cues(out)
            words = [w for _s, w in held]
            self.assertIn('TWO', words, msg='the cue inside the range must be in the clip: %r' % (held,))
            self.assertNotIn('ONE', words, msg='the cue before the range must not be: %r' % (held,))
            self.assertTrue(held, 'the clip must carry at least one cue')
            self.assertAlmostEqual(held[0][0], 0.5, delta=0.3,
                                   msg='the first cue must sit where the cut starts, not at %s' % (held[0][0],))
        finally:
            shutil.rmtree(root, True)

    def test_the_row_names_the_track_the_file_holds(self):
        root, out, task = download({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video',
                                    'subs': ['en'], 'from': 1, 'to': 3})
        try:
            self.assertEqual(task.get('captions'), ['en'],
                             'the row must name the caption the file really holds: %r' % (task.get('captions'),))
            self.assertIn('subtitle', streams(out), 'and the file must hold it')
        finally:
            shutil.rmtree(root, True)

    def test_a_download_without_captions_is_still_a_plain_cut(self):
        root, out, task = download({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video',
                                    'from': 1, 'to': 3})
        try:
            kinds = streams(out)
            self.assertIn('video', kinds, 'a plain cut keeps its picture: %r' % (kinds,))
            self.assertIn('audio', kinds, 'and its sound: %r' % (kinds,))
            self.assertAlmostEqual(picture_duration(out), 2.0, delta=0.25, msg='a plain cut is the range asked for')
        finally:
            shutil.rmtree(root, True)

    def test_captions_without_a_trim_are_untouched(self):
        root, out, task = download({'type': 'download', 'url': 'https://fixture.invalid/clip', 'kind': 'video',
                                    'subs': ['en']})
        try:
            kinds = streams(out)
            self.assertIn('subtitle', kinds, 'captions asked for and no cut: the track stays: %r' % (kinds,))
            self.assertAlmostEqual(duration(out), SECONDS, delta=0.3, msg='and the whole clip is there')
        finally:
            shutil.rmtree(root, True)


if __name__ == '__main__':
    unittest.main(verbosity=2)
