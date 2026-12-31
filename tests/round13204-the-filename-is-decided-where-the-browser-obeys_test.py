"""Round 13204 (downloader): the name a file is saved under is decided where the browser will obey it.

The page cannot choose the saved name - measured, Chrome gives the server's Content-Disposition filename precedence over the
anchor's download attribute, so an anchor asking for "Fixture - Fixture clip.m4a" saved "Fixture clip.m4a". The server therefore
resolves the pattern against the real extension of the file it produced, and refuses to use a name that would break the file.

Held here, one case each: the placeholders fill in; a suffix typed into the pattern is a word and not an extension, so the real
extension always wins; a pattern that empties out falls back to the file's own name rather than an empty one; a path separator
never reaches the header; and a name that differs only by case from one the device already saved gets a number.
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


class TheNameTheFileIsSavedUnder(unittest.TestCase):
    def _name(self, **p):
        seen = {}

        class FakeDownloader:
            def __init__(self, opts):
                pass

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def extract_info(self, url, download):
                os.makedirs(seen['dir'], exist_ok=True)
                with open(os.path.join(seen['dir'], 'out.m4a'), 'wb') as fh:
                    fh.write(b'fixture')
                return {'title': 'Fixture clip', 'extractor_key': 'Fixture', 'formats': []}

        root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, root, True)
        task = {'id': 'name-' + str(len(os.listdir(root))) + '-' + str(id(p))}
        seen['dir'] = os.path.join(root, task['id'])
        p = dict(p, url='unused', kind='video')
        with patch.object(b, 'WORK', root), patch.object(b, 'SafeYoutubeDL', FakeDownloader):
            b.do_download(task, p)
        return task.get('name')

    def test_the_placeholders_fill_in(self):
        self.assertEqual(self._name(namepattern='{site} - {title}'), 'Fixture - Fixture clip.m4a')

    def test_a_typed_suffix_is_not_the_extension(self):
        self.assertEqual(self._name(namepattern='clip.mp4'), 'clip.m4a')

    def test_a_pattern_that_empties_out_falls_back_to_the_files_own_name(self):
        self.assertEqual(self._name(namepattern='  ..  '), 'Fixture clip.m4a')

    def test_a_path_separator_never_reaches_the_header(self):
        name = self._name(namepattern='a/b\\c')
        self.assertEqual(name, 'a b c.m4a', 'the separator is a space, not a folder (' + name + ')')
        self.assertNotIn('/', name)
        self.assertNotIn('\\', name)

    def test_a_name_that_differs_only_by_case_from_one_already_saved_gets_a_number(self):
        self.assertEqual(self._name(namepattern='FIXTURE CLIP', taken=['Fixture clip.m4a']), 'FIXTURE CLIP (2).m4a')

    def test_no_pattern_keeps_the_files_own_name(self):
        self.assertEqual(self._name(), 'Fixture clip.m4a')


if __name__ == '__main__':
    unittest.main()
