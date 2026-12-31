"""The free server says which sites it can read, and leaves YouTube out.

Measured before this change: there was no way to ask. The downloader card named four sites in its opening line, and a
link from a site the server does read looked exactly like one from a site it does not until the lookup failed.
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'server'))
# w15 repair (guard triage): flask is not installed on every runner, and a traceback from this import is a red nobody can read -
# the server module cannot be driven here at all, which is the environment and not the code. This is the sentence
# scripts/ci-regressions.py counts as a skip, with its reason (the shape round 13953 / 14126 already uses).
try:
    import app as b
except ModuleNotFoundError as _missing:
    print('flask is not loadable on this box (%s), so the download server cannot be driven here' % _missing)
    raise SystemExit(2)


class Sites(unittest.TestCase):
    def get(self):
        r = b.app.test_client().get('/sites', headers={'Origin': 'https://vp-player.pages.dev'})
        return r, r.get_json()

    def test_the_list_is_the_servers_own_extractors(self):
        r, d = self.get()
        self.assertEqual(r.status_code, 200)
        self.assertGreater(d["count"], 100, "the server runs yt-dlp, which knows far more than a hundred sites")
        keys = [s["key"].lower() for s in d["sites"]]
        for known in ("instagram", "tiktok", "vimeo", "soundcloud"):
            self.assertIn(known, keys, "the list names " + known)
        self.assertEqual(len(keys), len(set(keys)), "one row per site")
        self.assertTrue(all(s["key"] and s["name"] for s in d["sites"]), "every row has a key and a name")
        self.assertEqual(d["count"], len(d["sites"]), "the count is the list")

    def test_youtube_and_the_generic_fallback_are_not_in_it(self):
        _, d = self.get()
        for s in d["sites"]:
            self.assertFalse(s["key"].lower().startswith("youtube"), s["key"] + " is a YouTube extractor")
            self.assertFalse(s["name"].lower().startswith("youtube"), s["name"] + " is a YouTube extractor")
            self.assertNotEqual(s["key"].lower(), "generic", "the generic fallback is not a site")

    def test_the_list_reads_alphabetically_and_carries_the_cors_answer(self):
        r, d = self.get()
        names = [s["name"] for s in d["sites"]]
        self.assertEqual(names, sorted(names, key=str.lower), "the list reads A to Z")
        self.assertEqual(r.headers.get("Access-Control-Allow-Origin"), "https://vp-player.pages.dev")
        self.assertEqual(r.headers.get("Cache-Control"), "no-store")


if __name__ == "__main__":
    unittest.main()
