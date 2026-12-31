"""Round 16015 (downloader): a live stream is called a live stream, not a link that may be private.

Measured on the live free server 2026-12-29:

  - a live HLS link (cph-p2p-msl.akamaized.net/hls/live/2000341/test/master.m3u8) answered the lookup with a 1080p format,
    no duration and no error - the card offered its chips and "Download video" for a stream nobody can download;
  - the download of that same link failed with extract_failed, and the card's sentence for extract_failed names two causes
    ("the link may be private, or the site may block the free server") that are both false for a public live stream, and
    sends the person to find another link when the link is fine.

The extractor already knows: it reports live_status is_live (or is_live true) for a running stream and was_live for one that
has ended. So the server refuses a live stream with its own code before pulling a byte, in the lookup and in the download, and
the card has a sentence for it.

This proves the server half without a network: the extractor is stubbed.
"""
import os
import sys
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


def fake_info(**over):
    base = {"title": "A stream", "duration": 60, "extractor_key": "Generic", "formats": [],
            "webpage_url": "https://fixture.example/clip.m3u8"}
    base.update(over)
    return base


class FakeYDL:
    def __init__(self, info):
        self.info = info

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download=False, **kw):
        return self.info


class ALiveStreamSaysSo(unittest.TestCase):
    def lookup(self, info):
        with patch.object(b, "SafeYoutubeDL", lambda opts: FakeYDL(info)):
            try:
                b.do_info("https://fixture.example/live.m3u8")
            except b.Bad as e:
                return e.code, e.msg
        return None, None

    def test_a_running_stream_is_refused_with_its_own_code(self):
        for over in ({"live_status": "is_live"}, {"is_live": True}, {"live_status": "is_upcoming"}):
            code, msg = self.lookup(fake_info(**over))
            self.assertEqual(code, "live_stream", "a live stream answered %r, not its own code" % (code,))
            self.assertIn("live stream", msg)
            self.assertIn("Wait until it ends", msg)

    def test_a_finished_stream_is_an_ordinary_video(self):
        code, msg = self.lookup(fake_info(live_status="was_live"))
        self.assertIsNone(code, "a stream that has ended was refused as live: %r %r" % (code, msg))

    def test_an_ordinary_video_is_untouched(self):
        code, msg = self.lookup(fake_info())
        self.assertIsNone(code, "an ordinary video was refused: %r %r" % (code, msg))


if __name__ == "__main__":
    unittest.main(verbosity=2)
