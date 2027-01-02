"""Round 13298 (downloader): a link the server cannot read says which kind of failure it is.

Every failure used to end in one sentence, "The media request failed. Try another supported link.", which is what made a working
link look dead. Two different failures sat behind it: a link no extractor could read at all, and a page an extractor matched but
could not parse. Held here: each names its own cause and what to do about it, and neither borrows the other's wording - a page
with a video on it must never be called a page with no video on it.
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


class WhichFailureItWas(unittest.TestCase):
    def _fail_with(self, message):
        t = {"id": "f", "type": "download", "status": "queued"}

        def boom(url, item=None):
            raise Exception(message)

        b.JOBS.acquire()  # run() releases it in its finally
        with patch.object(b, 'do_download', boom):
            b.run(t, None, {"url": "https://example.com/a-link"})
        return t["error"]

    def test_a_page_with_no_video_says_so(self):
        err = self._fail_with('ERROR: Unsupported URL: https://example.com/a-page-with-no-video')
        self.assertEqual(err["code"], "unsupported")
        self.assertIn("no video on it", err["message"])
        self.assertIn("use its download button", err["message"])

    def test_a_page_with_a_video_it_cannot_read_says_so(self):
        err = self._fail_with('ERROR: [Example] 1234: Unable to extract video data')
        self.assertEqual(err["code"], "unreadable")
        self.assertIn("could not read the video on it", err["message"])
        self.assertNotIn("no video on it", err["message"], 'the video is there; saying otherwise sends a person elsewhere')

    def test_the_generic_sentence_is_not_what_a_person_gets_for_either(self):
        for msg in ('ERROR: Unsupported URL: https://example.com/x', 'ERROR: [Example] 1: Unable to extract video data'):
            err = self._fail_with(msg)
            self.assertNotIn("Try another supported link.", err["message"], msg)


if __name__ == "__main__":
    unittest.main(verbosity=2)
