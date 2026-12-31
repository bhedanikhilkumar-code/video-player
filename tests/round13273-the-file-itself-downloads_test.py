"""Round 13273 (downloader): a link that is the file itself downloads, and the protections around it still refuse what they should.

The generic extractor - the one yt-dlp uses for a bare file URL - was switched off, so a pasted .mp4 had no extractor at all.
Turning it on is exactly the change that widens what this server will fetch, so the price of it is held here rather than assumed:
a loopback, a private, a link-local and a non-http link must still be refused, in the same words as before, and the YouTube
refusal and the protocol limit stay. What the server says when it still cannot read a link is the next round's guard.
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


class TheFileItself(unittest.TestCase):
    def test_the_generic_extractor_is_available(self):
        ydl = b.SafeYoutubeDL(b.base_opts())
        ies = getattr(ydl, '_ies', None) or {}
        names = [getattr(ie, 'ie_key', lambda: '')() for ie in (ies.values() if isinstance(ies, dict) else ies)]
        names = [str(n).lower() for n in names]
        self.assertIn('generic', names, 'a bare file URL needs the generic extractor')

    def test_private_and_loopback_links_are_still_refused(self):
        for url in ("http://127.0.0.1/x", "http://10.1.2.3/x", "http://169.254.169.254/latest/meta-data/",
                    "http://192.168.1.1/x", "http://[::1]/x"):
            with self.assertRaises(b.Bad, msg=url) as ctx:
                b.check_url(url)
            self.assertEqual(ctx.exception.code, 'bad_url', url)
            self.assertEqual(ctx.exception.msg, 'Invalid or disallowed web destination.', url)

    def test_non_http_links_are_still_refused(self):
        for url in ("file:///etc/passwd", "ftp://example.com/a.mp4", "data:text/html,hello"):
            with self.assertRaises(b.Bad, msg=url) as ctx:
                b.check_url(url)
            self.assertEqual(ctx.exception.code, 'bad_url', url)
            self.assertEqual(ctx.exception.msg, 'Only http/https links are supported.', url)

    def test_youtube_is_still_refused(self):
        with self.assertRaises(b.Bad) as ctx:
            b.check_url("https://www.youtube.com/watch?v=abc123")
        self.assertEqual(ctx.exception.code, 'youtube_blocked')


if __name__ == "__main__":
    unittest.main(verbosity=2)
