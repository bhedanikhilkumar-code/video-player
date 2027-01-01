"""Round 13314 (downloader): a retained task without a "created" field refuses honestly instead of raising.

make_room() trimmed with key=lambda v: v["created"], so a retained task dict without that field raised KeyError and a request that
should have been refused with round 13272's honest 400 came back 500. room_sentence() reads the same field while composing the
refusal, and the TTL sweep reads it in a background thread where an exception stops every later sweep.

Held here: the request succeeds when the undated task is the only finished candidate, and the oldest dated task is the one given
up rather than the one with no age; a list that cannot make room refuses with 400 and the sentence, composed without raising; a
dict with neither field is survivable and is not the first thing thrown away; a list made only of undated finished tasks still
makes progress instead of looping.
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


class ARetainedTaskWithoutATimestamp(unittest.TestCase):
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

    def _task(self, n, status="done", age_min=0, created=True):
        t = {"id": "t%02d" % n, "type": "download", "status": status, "progress": 100}
        if created:
            t["created"] = time.time() - age_min * 60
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

    def test_the_request_makes_room_when_a_finished_task_has_no_age(self):
        for i in range(b.MAX_RETAINED - 1):
            self._task(i, status="done", age_min=60 - i)
        self._task(b.MAX_RETAINED - 1, status="done", created=False)
        r = self._post()
        self.assertEqual(r.status_code, 200, "the request makes room rather than raising: " + r.get_data(as_text=True))
        self.assertEqual(len(b.TASKS), b.MAX_RETAINED, "and the list is full again, not over-full")
        self.assertNotIn("t00", b.TASKS, "the oldest dated task is the one given up")
        self.assertIn("t%02d" % (b.MAX_RETAINED - 1), b.TASKS, "the task with no age is not the first thing thrown away")

    def test_a_list_that_cannot_make_room_refuses_with_its_sentence(self):
        for i in range(b.MAX_RETAINED - 1):
            self._task(i, status="running", age_min=30)
        self._task(b.MAX_RETAINED - 1, status="queued", created=False)
        r = self._post()
        self.assertEqual(r.status_code, 400, "a full list of unfinished tasks is refused, not a server error: " + r.get_data(as_text=True))
        body = r.get_json()
        self.assertEqual(body["error"]["code"], "busy", "the refusal keeps its code: " + str(body))
        self.assertEqual(body["error"]["message"], b.room_sentence(), "and the sentence room_sentence composes: " + str(body))
        self.assertIn("minute", body["error"]["message"], "which still names the wait: " + str(body))

    def test_a_dict_with_neither_field_does_not_stop_the_trim(self):
        for i in range(b.MAX_RETAINED - 1):
            self._task(i, status="done", age_min=60 - i)
        b.TASKS["t99"] = {"id": "t99"}
        self.assertTrue(b.make_room(), "the trim makes room instead of raising")
        self.assertEqual(len(b.TASKS), b.MAX_RETAINED - 1, "one task went, not the whole list")
        self.assertIn("t99", b.TASKS, "and the dict it cannot date is the last one it gives up")

    def test_a_list_of_only_undated_finished_tasks_still_makes_progress(self):
        for i in range(b.MAX_RETAINED):
            self._task(i, status="done", created=False)
        self.assertTrue(b.make_room(), "the trim still makes room when no task can be dated")
        self.assertEqual(len(b.TASKS), b.MAX_RETAINED - 1, "and it gives up exactly one")

    def test_the_sentence_is_composed_when_nothing_can_be_dated(self):
        self._task(1, status="done", created=False)
        self._task(2, status="done", age_min=1)
        said = b.room_sentence()
        self.assertIn("minute", said, "the sentence still names a wait: " + said)
        b.TASKS.pop("t02", None)
        self.assertIn("minute", b.room_sentence(), "and it survives a list where nothing can be dated")


    def test_a_dict_without_an_id_does_not_stop_the_trim(self):
        for i in range(b.MAX_RETAINED - 1):
            self._task(i, status="done", age_min=60 - i)
        b.TASKS["bare"] = {"status": "done"}
        self.assertTrue(b.make_room(), "the trim makes room instead of raising on a dict with no id")
        self.assertEqual(len(b.TASKS), b.MAX_RETAINED - 1, "one task went, not the whole list")
        self.assertIn("bare", b.TASKS, "and the dict it cannot date is the last one given up")


if __name__ == "__main__":
    unittest.main()
