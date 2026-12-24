"""A link that holds several items answers with all of them, and downloads the one that was picked.

Measured before this change against a post with three items: do_info() returned the first entry's title and formats
and nothing about the other two, and do_download() wrote one file per item with no way to ask for a particular one.
"""
import os
import shutil
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'server'))
import app as b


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
            with open(os.path.join(d, "out.mp4"), "wb") as fh: fh.write(b"x")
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
