"""Round 14017 (downloader): a download can be stopped, and a stopped download says why.

Measured before the change, with the server module driven through its own test client and the threads stubbed so a task stayed
where it was put: DELETE /tasks/<id> answered 405 for a queued task and for a running one, the task stayed in TASKS with its status
on "running" for ever, and its work directory kept its half-written part file. With MAX_TASKS 3, a download that will not finish was
a job slot gone until its thread ended by itself.

Six claims, each a case here:

  1. a queued task can be cancelled: it leaves TASKS, the answer is {"cancelled": true};
  2. a running task's work directory is removed at once, and the id answers "cancelled" instead of 404 - a person who stopped a
     download is not told the free server restarted;
  3. the slot comes back: a real thread that is holding one gives it back when the cancel lands, so the next download runs;
  4. a task cancelled while it waits for a slot never starts its work at all;
  5. a second cancel of the same id answers the same thing, and an id the server never had still 404s;
  6. the beacon's route (POST /tasks/<id>/cancel) does exactly what DELETE does.
"""
import os
import sys
import tempfile
import threading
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

BODY = {'type': 'download', 'url': 'https://fixture.example/clip', 'kind': 'video', 'format': '22'}


class NoThread:
    """A thread that never runs, so a task stays exactly where the case puts it."""

    def __init__(self, *args, **kwargs):
        pass

    def start(self):
        pass


class ACancelledDownloadStopsAndSaysSo(unittest.TestCase):
    def setUp(self):
        b.TASKS.clear()
        b.CANCELLED.clear()
        b.ADMISSIONS.clear()
        b.JOBS = b.threading.BoundedSemaphore(b.MAX_TASKS)
        self.client = b.app.test_client()

    def post(self, body=None):
        with patch.object(b.threading, 'Thread', NoThread), patch.object(b, 'check_url', lambda u: u):
            return self.client.post('/tasks', json=body or BODY)

    def make(self, status='queued', with_dir=False):
        answer = self.post()
        tid = answer.get_json()['id']
        d = None
        with b.LOCK:
            t = b.TASKS[tid]
            t['status'] = status
            if with_dir:
                d = tempfile.mkdtemp(prefix='vpwork14017-', dir='/tmp')
                with open(os.path.join(d, 'part.mp4'), 'w') as fh:
                    fh.write('half a file')
                t['dir'] = d
        return tid, d

    def test_a_queued_task_can_be_cancelled(self):
        tid, _ = self.make()
        answer = self.client.delete('/tasks/' + tid)
        self.assertEqual(answer.status_code, 200)
        self.assertIs(answer.get_json().get('cancelled'), True)
        self.assertNotIn(tid, b.TASKS, 'the task is gone from the list the server works from')
        self.assertIn(tid, b.CANCELLED, 'and the id is remembered, so a poll can be told why it stopped')

    def test_a_running_tasks_work_directory_goes_at_once(self):
        tid, d = self.make(status='running', with_dir=True)
        self.assertTrue(os.path.isdir(d))
        self.client.delete('/tasks/' + tid)
        self.assertFalse(os.path.isdir(d), 'the half-written file does not sit there until the sweep')

    def test_a_cancelled_id_says_cancelled_rather_than_404(self):
        tid, _ = self.make(status='running')
        self.client.delete('/tasks/' + tid)
        answer = self.client.get('/tasks/' + tid)
        self.assertEqual(answer.status_code, 200, 'a poll after a cancel is not a missing task')
        body = answer.get_json()
        self.assertEqual((body.get('error') or {}).get('code'), 'cancelled',
                         'the card is told the person stopped it, not that the server restarted')
        self.assertEqual(body.get('status'), 'error')

    def test_the_slot_comes_back(self):
        # A real thread, and a download that only ends when the cancel flag is set: the slot it holds has to come back when the
        # cancel lands, not when the file would have finished.
        def hang(t, p):
            while not t.get('cancel'):
                time.sleep(0.02)

        with patch.object(b, 'do_download', hang), patch.object(b, 'check_url', lambda u: u):
            tid = self.client.post('/tasks', json=BODY).get_json()['id']
            for _ in range(200):
                if b.TASKS.get(tid, {}).get('status') == 'running':
                    break
                time.sleep(0.02)
            self.assertEqual(b.TASKS.get(tid, {}).get('status'), 'running', 'the download is running')
            self.assertEqual(b.JOBS._value, b.MAX_TASKS - 1, 'and it holds one of the slots')
            self.client.delete('/tasks/' + tid)
            for _ in range(300):
                if b.JOBS._value == b.MAX_TASKS:
                    break
                time.sleep(0.02)
            self.assertEqual(b.JOBS._value, b.MAX_TASKS, 'the slot came back when the cancel landed')

    def test_a_task_cancelled_while_it_waits_never_starts(self):
        started = []

        def record(t, p):
            started.append(t['id'])

        # Every slot taken, so the next task waits in the queue where a cancel can reach it.
        held = [b.JOBS.acquire() for _ in range(b.MAX_TASKS)]
        try:
            with patch.object(b, 'do_download', record), patch.object(b, 'check_url', lambda u: u):
                tid = self.client.post('/tasks', json=BODY).get_json()['id']
                self.client.delete('/tasks/' + tid)
                for _ in held:
                    b.JOBS.release()
                time.sleep(0.3)
            self.assertEqual(started, [], 'a task cancelled while it waited never downloaded anything')
        finally:
            while b.JOBS._value < b.MAX_TASKS:
                b.JOBS.release()

    def test_a_second_cancel_answers_the_same_and_an_unknown_id_still_404s(self):
        tid, _ = self.make()
        first = self.client.delete('/tasks/' + tid)
        second = self.client.delete('/tasks/' + tid)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200, 'the beacon that arrives after the fetch is not an error')
        self.assertIs(second.get_json().get('cancelled'), True)
        self.assertEqual(self.client.delete('/tasks/nothing-here').status_code, 404)

    def test_the_beacons_route_does_what_delete_does(self):
        tid, d = self.make(status='running', with_dir=True)
        answer = self.client.post('/tasks/%s/cancel' % tid)
        self.assertEqual(answer.status_code, 200)
        self.assertIs(answer.get_json().get('cancelled'), True)
        self.assertNotIn(tid, b.TASKS)
        self.assertFalse(os.path.isdir(d))
        self.assertEqual((self.client.get('/tasks/' + tid).get_json().get('error') or {}).get('code'), 'cancelled')


if __name__ == '__main__':
    unittest.main()
