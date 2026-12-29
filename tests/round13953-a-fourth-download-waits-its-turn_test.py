"""Round 13937 (queue lane): a fourth download waits in line instead of being refused.

Three tasks running was the whole capacity of the free server, and the request that arrived fourth - the one a batch makes
right after its third - was answered "Server is busy, try again shortly." The task is now created and its thread takes a
slot when one frees, so the only refusal left is the retained list, which is a real limit on the host.

Held here: the fourth request is accepted and sits queued with its place in the line; it runs and finishes once a slot
frees; a running task carries no place; the retained list still refuses when nothing can be given up.
"""
import os
import sys
import threading
import time
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'server'))
# Round 14126 (w4): flask is not installed on a runner, and a traceback from an import is a red nobody can read -
# the queue cannot be driven here at all, which is the environment and not the code. This is the sentence
# scripts/ci-regressions.py counts as a skip, with its reason.
try:
    import app as b
except ModuleNotFoundError as _missing:
    print('flask is not loadable on this box (%s), so the download queue cannot be driven here' % _missing)
    raise SystemExit(2)

RealThread = threading.Thread


class FakeThread:
    def __init__(self, target=None, args=(), daemon=None):
        self.t = RealThread(target=target, args=args, daemon=True)

    def start(self):
        self.t.start()


class AFourthDownloadWaitsItsTurn(unittest.TestCase):
    def setUp(self):
        self._tasks, self._jobs, self._thread = b.TASKS, b.JOBS, b.threading.Thread
        self._run, self._check = b.run, b.check_url
        b.TASKS = {}
        b.JOBS = threading.BoundedSemaphore(b.MAX_TASKS)
        self.release = threading.Event()
        self.started = []
        b.threading.Thread = FakeThread
        # Round 14095 (downloader): the stub hands back the url it was given. It used to hand back one fixed url for every
        # request, which round 13990's reuse now reads as the same request posted again - so the guard saw one task where it was
        # measuring a queue.
        b.check_url = lambda u: u

        def held_run(t, fn, p):
            b.JOBS.acquire()
            try:
                self.started.append(t['id'])
                t['status'] = 'running'
                self.release.wait(10)
                t['status'] = 'done'
            finally:
                b.JOBS.release()

        b.run = held_run
        self.client = b.app.test_client()

    def tearDown(self):
        self.release.set()
        time.sleep(0.2)
        b.TASKS, b.JOBS, b.threading.Thread = self._tasks, self._jobs, self._thread
        b.run, b.check_url = self._run, self._check

    def post(self):
        # Round 14095 (downloader): each post is its own request. Round 13990 made an identical download body answer with the task
        # already doing it, so identical posts are one task now - which is what that round wanted, and it left this guard
        # measuring a queue of one. A distinct url is a distinct request, which is what queueing is about.
        self.n = getattr(self, 'n', 0) + 1
        return self.client.post('/tasks', json={'type': 'download', 'url': 'https://unit.invalid/v%d' % self.n, 'kind': 'video'})

    def test_the_fourth_download_is_accepted_and_waits_its_turn(self):
        ids = []
        for _ in range(b.MAX_TASKS):
            r = self.post()
            self.assertEqual(r.status_code, 200, r.get_data(as_text=True))
            ids.append(r.json['id'])
        time.sleep(0.2)
        self.assertEqual(sum(1 for v in b.TASKS.values() if v['status'] == 'running'), b.MAX_TASKS)
        r = self.post()
        self.assertEqual(r.status_code, 200,
                         'the fourth download is taken, not refused: ' + r.get_data(as_text=True))
        fourth = r.json['id']
        time.sleep(0.2)
        self.assertEqual(b.TASKS[fourth]['status'], 'queued', 'and it waits for a slot')
        s = self.client.get('/tasks/' + fourth).json
        self.assertEqual(s['status'], 'queued')
        self.assertEqual(s.get('ahead'), 0, 'first in line: nothing is queued ahead of it')
        r5 = self.post()
        self.assertEqual(r5.status_code, 200)
        time.sleep(0.2)
        self.assertEqual(self.client.get('/tasks/' + r5.json['id']).json.get('ahead'), 1,
                         'the next one says one download is ahead of it')
        self.assertEqual(self.client.get('/tasks/' + ids[0]).json.get('ahead'), None,
                         'a running task carries no place in the line')
        self.release.set()
        time.sleep(1.0)
        self.assertEqual(b.TASKS[fourth]['status'], 'done', 'the queued download ran once a slot freed')

    def test_the_retained_list_still_refuses_when_nothing_can_be_given_up(self):
        for i in range(b.MAX_RETAINED):
            b.TASKS['run%d' % i] = {'status': 'running', 'created': time.time() - i}
        r = self.post()
        self.assertEqual(r.status_code, 400, 'a host that cannot hold another task still says so')


if __name__ == '__main__':
    unittest.main()
