"""Round 13289 (downloader): /health says which code the deployed server is running, and never guesses.

A merge is not a deploy. /health carried the media-guard revision, the yt-dlp version and the codecs, and nothing that says which
commit this process was built from - so the only way to answer "is the backend current" was to download something and look at the
file. Held here: the host's own commit and branch are reported when the host sets them, shortened to the length people quote; when
they are not set nothing is reported, so an absent field means unknown rather than current; the process start time is reported and
labelled as such, because the host exposes no build time; and every key /health had before is still there, unchanged.
"""
import json
import os
import sys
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

SHA = '800caac1a312560eb8c740c5db729112188aa1d4'


class HealthNamesTheCode(unittest.TestCase):
    def _health(self, env):
        client = b.app.test_client()
        with patch.dict(os.environ, env, clear=False):
            return json.loads(client.get('/health').get_data(as_text=True))

    def test_the_deploy_commit_and_branch_are_reported(self):
        body = self._health({'RENDER_GIT_COMMIT': SHA, 'RENDER_GIT_BRANCH': 'main'})
        self.assertEqual(body['revision'], SHA[:10], 'the commit the host built from, shortened as people quote it')
        self.assertEqual(body['branch'], 'main')

    def test_nothing_is_guessed_where_the_host_says_nothing(self):
        env = {k: '' for k in ('RENDER_GIT_COMMIT', 'RENDER_GIT_BRANCH')}
        body = self._health(env)
        self.assertNotIn('revision', body, 'an absent field means unknown, never current')
        self.assertNotIn('branch', body)
        self.assertTrue(body['ok'])

    def test_the_process_start_is_reported_and_is_not_a_build_time(self):
        body = self._health({'RENDER_GIT_COMMIT': SHA})
        started = body['started']
        self.assertRegex(started, r'^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$')
        stamp = time.mktime(time.strptime(started, '%Y-%m-%dT%H:%M:%SZ')) - time.timezone
        self.assertLessEqual(stamp, time.time() + 60, 'a start time in the future is a wrong clock, not a fact')
        self.assertGreater(stamp, time.time() - 86400)

    def test_every_key_health_had_before_is_still_there(self):
        body = self._health({'RENDER_GIT_COMMIT': SHA, 'RENDER_GIT_BRANCH': 'main'})
        self.assertIs(body['ok'], True)
        self.assertEqual(body['security_revision'], 'media-guard-2')
        self.assertTrue(body['yt_dlp'])
        self.assertIsInstance(body['ffmpeg'], bool)
        self.assertEqual(body['audio'], b.audio_codecs())


if __name__ == "__main__":
    unittest.main(verbosity=2)
