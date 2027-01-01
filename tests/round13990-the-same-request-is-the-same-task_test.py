"""Round 13990 (downloader): the same download request that is still running is the same task, not a second one.

Measured before the change, on the deployed server: the same download body posted twice came back with two ids, and both tasks ran
the whole file to completion - so a refresh-and-retry, a double tap or a retry after a blip downloaded everything twice and held two
of the three job slots. The card could not resume either: it kept no record of the task, so a reloaded page had no way to find the
file the server was still making.

Two claims, two proofs:

  1. an identical request that is still queued or running is answered with the task already doing it, and the identity is the set of
     fields that decide the file - so the same request with the device's own "names already saved" list, or with the caption
     languages in a different order, is still the same request, while a different trim or a different filename pattern is not;
  2. a request that is not the same one still gets its own task, and the reuse never happens once the first task has finished.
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

BODY = {'type': 'download', 'url': 'https://fixture.example/clip', 'kind': 'video', 'format': '22'}


class NoThread:
    """A thread that never runs, so a task stays queued and the reuse is what is being measured, not the download."""

    def __init__(self, *args, **kwargs):
        pass

    def start(self):
        pass


class TheSameRequestIsTheSameTask(unittest.TestCase):
    def setUp(self):
        # A fresh slate per case: the admission window and the job slots are module state, and a thread that never runs never
        # gives its slot back.
        b.TASKS.clear()
        b.ADMISSIONS.clear()
        b.JOBS = b.threading.BoundedSemaphore(b.MAX_TASKS)
        self.client = b.app.test_client()

    def post(self, body):
        # The destination check resolves the host, which is not what this case measures: the reuse is.
        with patch.object(b.threading, 'Thread', NoThread), patch.object(b, 'check_url', lambda u: u):
            answer = self.client.post('/tasks', json=body)
        return answer

    def test_the_same_request_twice_is_one_task(self):
        first = self.post(BODY)
        second = self.post(BODY)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(first.get_json().get('id'), second.get_json().get('id'),
                         'the second request is answered with the task already doing it')
        self.assertIs(second.get_json().get('reused'), True, 'and says so')
        self.assertEqual(len(b.TASKS), 1, 'one task, not two')

    def test_the_devices_own_name_list_is_not_part_of_the_request(self):
        first = self.post(BODY)
        second = self.post(dict(BODY, taken=['Fixture clip.mkv', 'other.mp4']))
        self.assertEqual(first.get_json().get('id'), second.get_json().get('id'),
                         'the names already saved on the device do not make it a different download')

    def test_the_caption_order_is_not_part_of_the_request(self):
        first = self.post(dict(BODY, subs=['en', 'hi']))
        second = self.post(dict(BODY, subs=['hi', 'en']))
        self.assertEqual(first.get_json().get('id'), second.get_json().get('id'))

    def test_a_different_trim_is_a_different_task(self):
        first = self.post(dict(BODY, **{'from': 10, 'to': 20}))
        second = self.post(dict(BODY, **{'from': 10, 'to': 30}))
        self.assertNotEqual(first.get_json().get('id'), second.get_json().get('id'),
                            'a different range is a different file')
        self.assertEqual(len(b.TASKS), 2)

    def test_a_different_format_or_conversion_is_a_different_task(self):
        first = self.post(BODY)
        for other in ({'format': '137'}, {'vformat': 'mkv'}, {'merge': 'webm'}, {'namepattern': '{title}'}):
            with self.subTest(other=other):
                second = self.post(dict(BODY, **other))
                self.assertNotEqual(first.get_json().get('id'), second.get_json().get('id'), str(other) + ' is a different file')

    def test_a_finished_task_is_not_reused(self):
        first = self.post(BODY)
        with b.LOCK:
            for t in b.TASKS.values():
                t['status'] = 'done'
        second = self.post(BODY)
        self.assertNotEqual(first.get_json().get('id'), second.get_json().get('id'),
                            'a finished task is a file that is already there; a new request is a new download')

    def test_an_info_lookup_is_never_reused_as_a_download(self):
        first = self.post({'type': 'info', 'url': BODY['url']})
        second = self.post(dict(BODY))
        self.assertNotEqual(first.get_json().get('id'), second.get_json().get('id'))


if __name__ == '__main__':
    unittest.main()
