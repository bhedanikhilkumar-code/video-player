"""Round 13235 (downloader): when the format a person picked is gone, the next one the site offers is tried and named.

Sites retire formats, or serve them to some clients and not others. Before this, that failure ended the whole download at the
last step even though the same video was still there in another format. Held here: a first attempt that fails is retried with
the fallback and the answer carries the marker; a first attempt that succeeds carries no marker; and when every attempt fails
the error the person sees is the original one, not a silent success with no file.
"""
import os
import shutil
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


class TheNextFormatIsTried(unittest.TestCase):
    def _run(self, fail_first, fail_all=False):
        seen = {'formats': []}

        class FakeDownloader:
            def __init__(self, opts):
                seen['opts'] = opts
                seen['formats'].append(opts.get('format'))

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def extract_info(self, url, download):
                first = len(seen['formats']) == 1
                if fail_all or (fail_first and first):
                    raise RuntimeError('Requested format is not available')
                os.makedirs(seen['dir'], exist_ok=True)
                with open(os.path.join(seen['dir'], 'out.m4a'), 'wb') as fh:
                    fh.write(b'fixture')
                return {'title': 'Fixture clip', 'extractor_key': 'Fixture', 'formats': []}

        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root, True)
        task = {'id': 'fb' + str(id(seen))}
        seen['dir'] = os.path.join(root, task['id'])
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
            try:
                b.do_download(task, {'url': 'unused', 'kind': 'video', 'format': '137'})
                error = None
            except Exception as e:
                error = e
        return task, seen, error

    def test_a_format_the_site_will_not_give_falls_back_to_the_next_one(self):
        task, seen, error = self._run(fail_first=True)
        self.assertIsNone(error, 'the download did not fail')
        self.assertEqual(len(seen['formats']), 2, 'it was tried twice (' + str(seen['formats']) + ')')
        self.assertNotEqual(seen['formats'][0], seen['formats'][1], 'and the second attempt asked for a different format')
        self.assertEqual(task.get('used'), 'fallback', 'the answer says the file is not the format that was asked for')
        self.assertTrue(task.get('file'), 'and a file was produced')

    def test_a_format_that_works_is_not_retried(self):
        task, seen, error = self._run(fail_first=False)
        self.assertIsNone(error)
        self.assertEqual(len(seen['formats']), 1, 'one attempt when the first one works (' + str(seen['formats']) + ')')
        self.assertIsNone(task.get('used'), 'and no marker, because nothing was substituted')

    def test_when_every_format_fails_the_original_error_stands(self):
        task, seen, error = self._run(fail_first=True, fail_all=True)
        self.assertIsNotNone(error, 'the failure is reported')
        self.assertEqual(len(seen['formats']), 2, 'after trying both (' + str(seen['formats']) + ')')
        self.assertIsNone(task.get('file'), 'and no file is claimed')
        self.assertIsNone(task.get('used'), 'and nothing claims a fallback happened')


if __name__ == '__main__':
    unittest.main()
