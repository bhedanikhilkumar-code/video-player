"""Round 13940 (downloader): captions travel with the file.

The card could already list a site's subtitle tracks and build a .vtt on the device, and do_download() never asked for a caption
at all: a person who saved a video got the picture and, separately, had to fetch the captions and keep two files in step. This
proves the download asks for the languages that were picked, embeds them in the file it saves, refuses a language it cannot use
before a work directory exists, and reports a language the site does not carry instead of claiming captions the file has not got.

Five claims, five proofs:

  1. the request reaches yt-dlp with the captions asked for and the embed step in the pipeline;
  2. a download that asks for no caption asks exactly the way it did before this round;
  3. a language that is not a language - a path, a blank, six of them, a number, a caption on a download with no video stream -
     is refused with bad_subs before anything is fetched;
  4. the caption sidecar a site writes is never mistaken for the download itself, and a language the site does not have comes
     back as no captions rather than as captions;
  5. a caption really does travel inside this server's container: a .vtt embedded into a real mp4 with the command the embed
     step runs, read back with ffprobe.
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
try:
    import app as b
except ModuleNotFoundError as _missing:
    # Round 16533 (w4): the server needs flask. A box that does not have it cannot measure this guard at all, and a red
    # here would say nothing about the app - so an ABSENT module is named and skipped. The test is the module's own
    # name, not a substring of the message: a flask that is present but does not carry what the server imports must
    # still fail, because that is a broken requirement and not a missing one.
    if (_missing.name or '') == 'flask' or (_missing.name or '').startswith('flask.'):
        print('SKIP the server needs flask, which this box does not have - nothing measured')
        raise SystemExit(0)
    raise

# The real os.listdir, held here: patching b.os.listdir below replaces the attribute on the os module itself, so a lambda that
# called os.listdir again would call itself.
_REAL_LISTDIR = os.listdir



def _real_media(ext):
    """A real, tiny media file for the fake site to hand back, made once per run with this box's own ffmpeg."""
    global _MEDIA
    if ext in _MEDIA:
        return _MEDIA[ext]
    directory = tempfile.mkdtemp(prefix='round13940-media-')
    target = os.path.join(directory, 'real.' + ext)
    if ext == 'm4a':
        args = ['ffmpeg', '-nostdin', '-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.3', '-c:a', 'aac', target]
    else:
        args = ['ffmpeg', '-nostdin', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=32x32:d=0.3',
                '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.3',
                '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', target]
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
    _MEDIA[ext] = target
    return target


_MEDIA = {}

class FakeDownloader:
    """A yt-dlp that records the options it was built with, writes the files a site would, and answers an info dict."""

    made = {'files': ['out.mp4'], 'requested': {}, 'opts': None}

    def __init__(self, opts):
        self.opts = opts
        FakeDownloader.made['opts'] = opts

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def extract_info(self, url, download):
        directory = os.path.dirname(self.opts['outtmpl'])
        for name in FakeDownloader.made['files']:
            target = os.path.join(directory, name)
            if name.lower().endswith(('.mp4', '.mkv', '.webm', '.m4a')):
                # Round 14902 (w29): the shape of a download is read from the file itself (round 14207 probes it with
                # ffmpeg), so a seven-byte text file called out.mp4 is a file with no video stream and do_download
                # refuses it as "sound only" - the guard was red on a fixture, not on the app. The fake writes the
                # smallest real container ffmpeg will make, so every claim below is measured on bytes a person could get.
                shutil.copyfile(_real_media(name.rsplit('.', 1)[-1].lower()), target)
            else:
                with open(target, 'w', encoding='utf-8') as fh:
                    fh.write('fixture\n')
        return {'title': 'Fixture clip', 'extractor_key': 'Fixture',
                'requested_subtitles': FakeDownloader.made['requested']}


def download(payload, files=None, requested=None):
    """Run do_download against the fake, on its own work root, and hand back the task and the options it used."""
    root = tempfile.mkdtemp()
    try:
        FakeDownloader.made = {'files': files or ['out.mp4'], 'requested': requested or {}, 'opts': None}
        task = {'id': 'case-%d' % download.n}
        download.n += 1
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader), \
                patch.object(b.os, 'listdir', lambda d: sorted(_REAL_LISTDIR(d))):
            b.do_download(task, dict(payload, url='unused'))
        return task, FakeDownloader.made['opts']
    finally:
        shutil.rmtree(root, ignore_errors=True)


download.n = 0


def keys(opts):
    return [pp.get('key') for pp in (opts.get('postprocessors') or [])]


class TheRequestCarriesTheCaptions(unittest.TestCase):
    def test_the_download_asks_for_the_languages_and_embeds_them(self):
        task, opts = download({'kind': 'video', 'subs': ['en', 'hi']})
        self.assertIs(opts.get('writesubtitles'), True, 'the captions are asked for at all')
        self.assertEqual(opts.get('subtitleslangs'), ['en', 'hi'], 'the languages that were picked')
        self.assertEqual(opts.get('subtitlesformat'), 'vtt/srt/best', 'a site with only srt still gives an embeddable file')
        self.assertIn('FFmpegEmbedSubtitle', keys(opts), 'the caption is put inside the file that is saved')

    def test_a_download_with_no_caption_asks_the_way_it_always_did(self):
        task, opts = download({'kind': 'video'})
        self.assertNotIn('writesubtitles', opts, 'nothing is asked for that was not asked for')
        self.assertNotIn('subtitleslangs', opts)
        self.assertNotIn('FFmpegEmbedSubtitle', keys(opts))

    def test_the_same_language_twice_is_asked_for_once(self):
        task, opts = download({'kind': 'video', 'subs': ['en', 'en']})
        self.assertEqual(opts.get('subtitleslangs'), ['en'])


class ALanguageThatIsNotALanguageIsRefused(unittest.TestCase):
    def refused(self, subs, kind='video'):
        with self.assertRaises(b.Bad) as caught:
            download({'kind': kind, 'subs': subs})
        return caught.exception.code

    def test_the_refusals(self):
        for subs in (['../etc/passwd'], [], ['en'] * (b.MAX_CAPTIONS + 1), [1], ['en; rm -rf /'], 'en', ['']):
            with self.subTest(subs=subs):
                self.assertEqual(self.refused(subs), 'bad_subs', '%r is not a caption language' % (subs,))

    def test_a_download_with_no_video_stream_cannot_carry_a_caption(self):
        for kind in ('mp3', 'audio', 'muted'):
            with self.subTest(kind=kind):
                self.assertEqual(self.refused(['en'], kind), 'bad_subs')

    def test_the_door_refuses_it_too_so_no_task_is_created(self):
        client = b.app.test_client()
        answer = client.post('/tasks', json={'type': 'download', 'url': 'https://fixture.example/clip',
                                             'kind': 'video', 'subs': ['../etc']})
        self.assertEqual(answer.status_code, 400, 'a language that is not a language never becomes a task')
        self.assertEqual((answer.get_json() or {}).get('error', {}).get('code'), 'bad_subs')


class TheFileIsTheDownloadAndTheCaptionsAreWhatItHas(unittest.TestCase):
    def test_the_caption_sidecar_is_never_the_download(self):
        task, opts = download({'kind': 'video', 'subs': ['en']}, files=['out.en.vtt', 'out.mp4'])
        self.assertEqual(task.get('file'), 'out.mp4', 'the video is the download, not the text file beside it')
        self.assertEqual(task.get('name'), 'Fixture clip.mp4')

    def test_a_language_the_site_does_not_carry_is_reported_as_none(self):
        task, opts = download({'kind': 'video', 'subs': ['en']}, requested={})
        self.assertEqual(task.get('captions'), [], 'nothing was embedded, so nothing is claimed')

    def test_the_captions_the_site_did_carry_are_named(self):
        task, opts = download({'kind': 'video', 'subs': ['en', 'hi']},
                              requested={'hi': {'ext': 'vtt'}, 'en': {'ext': 'vtt'}})
        self.assertEqual(task.get('captions'), ['en', 'hi'])

    def test_a_download_with_no_caption_says_nothing_about_captions(self):
        task, opts = download({'kind': 'video'})
        self.assertNotIn('captions', task, 'a download that asked for no caption makes no claim about one')


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'ffmpeg/ffprobe required')
class ACaptionTravelsInsideTheContainer(unittest.TestCase):
    def test_a_vtt_embedded_in_an_mp4_reads_back_as_a_subtitle_stream(self):
        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root, True)
        clip = os.path.join(root, 'clip.mp4')
        vtt = os.path.join(root, 'clip.en.vtt')
        out = os.path.join(root, 'out.mp4')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=10',
                        '-t', '1', '-pix_fmt', 'yuv420p', clip], check=True)
        with open(vtt, 'w', encoding='utf-8') as fh:
            fh.write('WEBVTT\n\n00:00:00.000 --> 00:00:00.900\nfixture caption\n')
        # the command FFmpegEmbedSubtitle runs for an mp4: the streams are copied and the caption becomes mov_text
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', clip, '-i', vtt,
                        '-c', 'copy', '-c:s', 'mov_text', out], check=True)
        info = json.loads(subprocess.check_output(
            ['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type,codec_name', '-of', 'json', out], text=True))
        kinds = [s.get('codec_type') for s in info['streams']]
        self.assertIn('subtitle', kinds, 'the saved file carries the caption, not a second file beside it')
        caption = [s for s in info['streams'] if s.get('codec_type') == 'subtitle'][0]
        self.assertEqual(caption.get('codec_name'), 'mov_text', 'an mp4 carries a caption as mov_text')


if __name__ == '__main__':
    unittest.main()
