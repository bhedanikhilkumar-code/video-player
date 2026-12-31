"""Round 16030 (downloader): a private video and an age-restricted one are named as what they are.

Measured 2026-12-29: both arrive at the server as an extractor failure and both came back extract_failed, whose card sentence
names both causes - "the link may be private, or the site may block the free server" - so one of the two was always false. An
age-gated video was worse: the extractor says "Sign in to confirm your age", which carries "sign in", and the server's generic
rule filed it as site_blocked, so the card told the person the site was blocking the free server.

The extractor's own words decide now, and anything it does not recognise keeps today's sentence. The control case is the one
that must not change.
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


class FakeYDL:
    def __init__(self, err):
        self.err = err

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def extract_info(self, url, download=False, **kw):
        raise Exception(self.err)


class TheCauseIsTheOneTheExtractorGave(unittest.TestCase):
    def run_task(self, message):
        t = {"id": "t", "type": "info", "status": "queued", "progress": 0, "cancel": False}
        p = {"url": "https://fixture.example/clip", "item": None}
        with patch.object(b, "SafeYoutubeDL", lambda opts: FakeYDL(message)):
            b.run(t, None, p)
        return (t.get("error") or {}).get("code"), (t.get("error") or {}).get("message")

    def test_an_age_gated_video_is_age_restricted_not_blocked(self):
        for msg in ("ERROR: [youtube] abc: Sign in to confirm your age. This video may be inappropriate for some users.",
                    "ERROR: This video is age-restricted"):
            code, said = self.run_task(msg)
            self.assertEqual(code, "age_restricted", "an age-gated video answered %r: %r" % (code, said))
            self.assertIn("age-restricted", said)
            self.assertNotIn("private", said)

    def test_a_private_video_is_private(self):
        for msg in ("ERROR: [vimeo] 123: Private video. Sign in if you've been granted access to this video",
                    "ERROR: This video is private"):
            code, said = self.run_task(msg)
            self.assertEqual(code, "private_video", "a private video answered %r: %r" % (code, said))
            self.assertIn("private", said)
            self.assertNotIn("age-restricted", said)

    def test_a_blocked_site_is_still_blocked(self):
        code, said = self.run_task("ERROR: HTTP Error 403: Forbidden")
        self.assertEqual(code, "site_blocked", "a blocked site answered %r: %r" % (code, said))

    def test_what_the_extractor_does_not_name_keeps_todays_sentence(self):
        code, said = self.run_task("ERROR: something nobody has seen before")
        self.assertEqual(code, "extract_failed", "an unknown failure answered %r: %r" % (code, said))
        self.assertEqual(said, "The media request failed. Try another supported link.")


if __name__ == "__main__":
    unittest.main(verbosity=2)
