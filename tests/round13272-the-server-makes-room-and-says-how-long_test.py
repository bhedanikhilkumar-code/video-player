"""Round 13272 (downloader): a full list of recent downloads no longer turns people away, and the wait is named.

The server keeps the last few downloads so the row's "Download again from this row" still works, and the list is capped because
the free host is small. When the cap was reached every new request was refused with "Server storage is busy, try again later." -
a sentence that says nothing about whether the wait is a minute or an hour, and on the free host it is fifteen minutes. Held
here: a full list drops its oldest finished task and takes the new one; a task that is still running is never the one dropped;
and a list with nothing finished refuses in a sentence that carries the real number of files, the real minutes they are kept
for, and the real wait.
"""
import os
import shutil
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


class TheServerMakesRoom(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.root, True)
        self._tasks, self._work, self._jobs = b.TASKS, b.WORK, b.JOBS
        b.TASKS, b.WORK = {}, self.root
        b.JOBS = threading.BoundedSemaphore(3)
        self.addCleanup(self._restore)
        self.client = b.app.test_client()

    def _restore(self):
        b.TASKS, b.WORK, b.JOBS = self._tasks, self._work, self._jobs

    def _task(self, n, status="done", age_min=0, with_dir=False):
        t = {"id": "t%02d" % n, "type": "download", "status": status, "progress": 100,
             "created": time.time() - age_min * 60}
        if with_dir:
            d = os.path.join(self.root, t["id"])
            os.makedirs(d, exist_ok=True)
            with open(os.path.join(d, "out.mp4"), "wb") as fh:
                fh.write(b"fixture")
            t["dir"], t["file"], t["name"] = d, "out.mp4", "fixture.mp4"
        b.TASKS[t["id"]] = t
        return t

    def _post(self):
        class NoThread:
            def __init__(self, *a, **k):
                pass

            def start(self):
                pass

        with patch.object(b, "check_url", lambda u: u), \
             patch.object(b.threading, "Thread", NoThread), \
             patch.object(b.shutil, "disk_usage", lambda p: type("U", (), {"free": 8 << 30})()):
            return self.client.post("/tasks", json={"type": "download", "url": "https://example.com/v", "kind": "video"})

    def test_a_full_list_drops_its_oldest_finished_task(self):
        for n in range(b.MAX_RETAINED):
            self._task(n, age_min=10 - n, with_dir=True)
        r = self._post()
        self.assertEqual(r.status_code, 200, r.get_data(as_text=True))
        self.assertIn("id", r.get_json())
        self.assertEqual(len(b.TASKS), b.MAX_RETAINED)
        self.assertNotIn("t00", b.TASKS, "the oldest finished task should have made room")
        self.assertFalse(os.path.exists(os.path.join(self.root, "t00")), "its files should be gone too")
        self.assertIn("t01", b.TASKS)

    def test_a_running_task_is_never_the_one_dropped(self):
        self._task(0, status="running", age_min=30, with_dir=True)
        for n in range(1, b.MAX_RETAINED):
            self._task(n, age_min=10 - n, with_dir=True)
        r = self._post()
        self.assertEqual(r.status_code, 200, r.get_data(as_text=True))
        self.assertIn("t00", b.TASKS, "a task that is still running must not be evicted, however old it is")
        self.assertNotIn("t01", b.TASKS, "the oldest finished task should have gone instead")

    def test_a_list_with_nothing_finished_refuses_and_names_the_wait(self):
        for n in range(b.MAX_RETAINED):
            self._task(n, status="running", age_min=n)
        r = self._post()
        self.assertEqual(r.status_code, 400)
        msg = r.get_json()["error"]["message"]
        self.assertIn(str(b.MAX_RETAINED), msg, msg)
        self.assertIn("%d minutes" % (b.TTL // 60), msg, msg)
        self.assertIn("about", msg, msg)
        self.assertNotIn("Server storage is busy, try again later.", msg, msg)

    def test_the_sentence_names_the_minutes_left_for_the_oldest_file(self):
        for n in range(b.MAX_RETAINED):
            self._task(n, status="running" if n else "done", age_min=30 if n else 5)
        msg = b.room_sentence()
        self.assertIn("about 10 minutes", msg, msg)


if __name__ == "__main__":
    unittest.main(verbosity=2)
