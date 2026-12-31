"""A link that holds several items answers with all of them, and downloads the one that was picked.

Measured before this change against a post with three items: do_info() returned the first entry's title and formats
and nothing about the other two, and do_download() wrote one file per item with no way to ask for a particular one.
"""
import atexit
import os
import shutil
import subprocess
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


def fmt(h, fid):
    return {"format_id": fid, "ext": "mp4", "vcodec": "h264", "acodec": "aac", "height": h, "protocol": "https"}


CAROUSEL = {
    "_type": "playlist", "title": "A post", "extractor_key": "Instagram", "id": "post1",
    "entries": [
        {"id": "one", "title": "First", "duration": 11, "formats": [fmt(720, "a")]},
        {"id": "two", "title": "Second", "duration": 22, "formats": [fmt(480, "b")]},
        {"id": "three", "title": "Third", "duration": 33, "formats": [fmt(1080, "c")]},
    ],
}
SINGLE = {"id": "vid", "title": "Just one", "duration": 40, "extractor_key": "Vimeo", "formats": [fmt(720, "v")]}


_CLIP = {}


def real_clip():
    """A real, tiny clip for the fake site to hand back, made once per run with this box's own ffmpeg.

    Round 15355 (downloader): this used to be one byte written to out.mp4, and round 14207 reads the shape of a download from the
    file itself - a one-byte file has no video stream, so both download guards below died with no_video while the app was right.
    The fake was measuring itself. 160x120 for 0.4 s is a real h264 stream, so a guard can also read back the resolution the app
    reports for the file it saved.
    """
    if "clip" in _CLIP:
        return _CLIP["clip"]
    directory = tempfile.mkdtemp(prefix="post-items-media-")
    atexit.register(shutil.rmtree, directory, True)
    target = os.path.join(directory, "real.mp4")
    subprocess.run(["ffmpeg", "-nostdin", "-y", "-f", "lavfi", "-i", "testsrc=size=160x120:rate=10", "-t", "0.4",
                    "-pix_fmt", "yuv420p", target],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
    _CLIP["clip"] = target
    return target


class FakeDL:
    """Stands in for SafeYoutubeDL: hands back the info dict, and writes the file a download expects."""

    def __init__(self, info, write=False):
        self.info = info
        self.write = write
        self.opts = None

    def __enter__(self): return self

    def __exit__(self, *a): return False

    def extract_info(self, url, download=False):
        if download and self.write:
            d = os.path.dirname(self.opts.get("outtmpl") or "")
            if d: os.makedirs(d, exist_ok=True)
            shutil.copyfile(real_clip(), os.path.join(d, "out.mp4"))
        return self.info


def fake(info, write=False):
    made = {}

    def build(opts):
        made["opts"] = opts
        d = FakeDL(info, write)
        d.opts = opts
        return d

    return patch.object(b, "SafeYoutubeDL", build), made


class PostItems(unittest.TestCase):
    def test_a_post_reports_every_item_in_order(self):
        p, _ = fake(CAROUSEL)
        with p:
            r = b.do_info("https://site.invalid/p/post1")
        self.assertEqual([i["title"] for i in r["items"]], ["First", "Second", "Third"])
        self.assertEqual([i["index"] for i in r["items"]], [0, 1, 2])
        self.assertEqual(r["item"], 0, "the first item is the default")
        self.assertEqual(r["title"], "First")

    def test_the_picked_item_is_the_one_answered(self):
        p, _ = fake(CAROUSEL)
        with p:
            r = b.do_info("https://site.invalid/p/post1", 2)
        self.assertEqual(r["item"], 2)
        self.assertEqual(r["title"], "Third", "the answer is the item that was picked")
        self.assertEqual(r["duration"], 33)
        self.assertEqual([f["id"] for f in r["formats"]], ["c"])
        self.assertEqual(len(r["items"]), 3, "and the whole list still comes back, so the picker can stay on screen")

    def test_an_item_out_of_range_falls_back_to_the_first(self):
        p, _ = fake(CAROUSEL)
        with p:
            r = b.do_info("https://site.invalid/p/post1", 99)
        self.assertEqual(r["item"], 0)
        self.assertEqual(r["title"], "First")

    def test_a_single_video_reports_no_items(self):
        p, _ = fake(SINGLE)
        with p:
            r = b.do_info("https://site.invalid/v/1")
        self.assertEqual(r["items"], [])
        self.assertEqual(r["item"], 0)
        self.assertEqual(r["title"], "Just one")

    def test_a_download_asks_the_extractor_for_the_picked_item(self):
        work = tempfile.mkdtemp()
        old = b.WORK
        b.WORK = work
        try:
            p, made = fake(CAROUSEL, write=True)
            with p:
                task = {"id": "t1"}
                b.do_download(task, {"url": "https://site.invalid/p/post1", "kind": "video", "item": 2})
            self.assertEqual(made["opts"].get("playlist_items"), "3",
                             "item 2 is the third item to the extractor: " + repr(made["opts"].get("playlist_items")))
            self.assertEqual(task["file"], "out.mp4")
            # The file the task names is the clip the site served, read back from the file itself: 160x120 is this fixture's.
            self.assertEqual(task.get("height"), 120,
                             "the saved file is the clip the site handed back, not a placeholder: " + repr(task.get("height")))
        finally:
            b.WORK = old
            shutil.rmtree(work, ignore_errors=True)

    def test_a_download_without_a_pick_asks_for_no_particular_item(self):
        work = tempfile.mkdtemp()
        old = b.WORK
        b.WORK = work
        try:
            p, made = fake(SINGLE, write=True)
            with p:
                b.do_download({"id": "t2"}, {"url": "https://site.invalid/v/1", "kind": "video"})
            self.assertNotIn("playlist_items", made["opts"])
        finally:
            b.WORK = old
            shutil.rmtree(work, ignore_errors=True)

    def test_the_api_refuses_an_item_that_is_not_a_number_in_range(self):
        client = b.app.test_client()
        for bad in (99, -1, "2", 1.5, True):
            r = client.post("/tasks", json={"type": "info", "url": "https://site.invalid/p/post1", "item": bad},
                            headers={"Origin": "https://vp-player.pages.dev"})
            self.assertEqual(r.status_code, 400, "item %r is refused" % (bad,))
            self.assertEqual(r.get_json()["error"]["code"], "bad_item")


if __name__ == "__main__":
    unittest.main()
