#!/usr/bin/env python3
"""Round 13163 (downloader lane): a link that holds several items answers with all of them, and downloads the one picked.

Measured on the base against a post with three items: do_info() answered with the first entry's title and formats and
said nothing about the other two, and do_download() wrote one file per item with no way to ask for a particular one.
Re-apply the change onto the base the lock holds. tests/post_items_test.py is staged in the tree by the prep, not written
here: it is a whole new file and the round names it in --files.
"""
import re
import sys

OLD_INFO = '''def do_info(url):
    with SafeYoutubeDL(base_opts()) as y:
        i = y.extract_info(url, download=False)
    if (i.get("extractor_key") or "").lower().startswith("youtube"): raise Bad("youtube_blocked", "YouTube blocked.")
    if i.get("_type") == "playlist" and i.get("entries"):
        i = next(e for e in i["entries"] if e)
'''

NEW_INFO = '''MAX_ITEMS = 20

def item_list(i):
    """Every item a multi-item link carries, in the order the site lists them.

    A post can hold several videos or pictures - an Instagram carousel, a gallery, a post with more than one clip -
    and yt-dlp hands those back as a playlist. This server used to answer with the first entry and say nothing about
    the rest, so the only item anyone could get was the one the site happened to list first."""
    ents = [e for e in (i.get("entries") or []) if isinstance(e, dict)]
    out = []
    for n, e in enumerate(ents[:MAX_ITEMS]):
        out.append({"index": n, "id": e.get("id") or "", "title": e.get("title") or "",
                    "duration": e.get("duration"), "thumbnail": e.get("thumbnail")})
    return out

def pick_item(i, item):
    """The entry a person picked and its index. Anything unreadable or out of range is the first item."""
    ents = [e for e in (i.get("entries") or []) if isinstance(e, dict)]
    if not ents: return None, 0
    try: n = int(item)
    except (TypeError, ValueError): n = 0
    if n < 0 or n >= len(ents): n = 0
    return ents[n], n

def do_info(url, item=None):
    with SafeYoutubeDL(base_opts()) as y:
        i = y.extract_info(url, download=False)
    if (i.get("extractor_key") or "").lower().startswith("youtube"): raise Bad("youtube_blocked", "YouTube blocked.")
    items, picked = [], 0
    if i.get("_type") == "playlist" and i.get("entries"):
        items = item_list(i)
        i, picked = pick_item(i, item)
        if not i: raise Bad("extract_failed", "That link holds no playable item.")
'''

OLD_RET = '            "formats": fmts, "subtitles": subs}'
NEW_RET = '            "formats": fmts, "subtitles": subs, "items": items, "item": picked}'

OLD_MAX = '    o["max_filesize"] = MAX_BYTES\n'
NEW_MAX = ('    o["max_filesize"] = MAX_BYTES\n'
           '    # A post with several items downloads the one that was picked, not every item in it: without this the\n'
           '    # extractor wrote one file per item and whichever file os.listdir returned first became "the" download.\n'
           '    item = p.get("item")\n'
           '    if isinstance(item, int) and not isinstance(item, bool) and item >= 0:\n'
           '        o["playlist_items"] = str(item + 1)\n')

OLD_RUN = '        if t["type"] == "info": t["result"] = do_info(p["url"])'
NEW_RUN = '        if t["type"] == "info": t["result"] = do_info(p["url"], p.get("item"))'

OLD_CK = "        if b.get('kind', 'video') not in ('video', 'audio', 'mp3'): raise Bad('bad_kind', 'Invalid download kind.')\n"
NEW_CK = ("        if b.get('kind', 'video') not in ('video', 'audio', 'mp3'): raise Bad('bad_kind', 'Invalid download kind.')\n"
          "        it = b.get('item')\n"
          "        if it is not None and (isinstance(it, bool) or not isinstance(it, int) or it < 0 or it >= MAX_ITEMS):\n"
          "            raise Bad('bad_item', 'Invalid item number.')\n")

OLD_CI = ("      - name: API, SSRF, local trim and hostile XML regressions\n"
          "        run: python -m unittest discover -s tests -p 'security_*_test.py' -v\n")
NEW_CI = ("      - name: Every Python regression under tests/ (API, SSRF, local trim, hostile XML, post items)\n"
          "        run: python -m unittest discover -s tests -p '*_test.py' -v\n")


def sub(path, pairs):
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        if s.count(old) != 1:
            sys.exit('apply: %s is not where round 13163 expects it (%d): %r' % (path, s.count(old), old[:60]))
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8').write(s)


sub('server/app.py', [(OLD_INFO, NEW_INFO), (OLD_RET, NEW_RET), (OLD_MAX, NEW_MAX), (OLD_RUN, NEW_RUN), (OLD_CK, NEW_CK)])
sub('.github/workflows/ci.yml', [(OLD_CI, NEW_CI)])

NOTE_PATH = 'docs/lane-notes/downloader.md'
NOTE_HEAD = '## Round 13163 (downloader lane): a post with several items reports every item, and downloads the one picked'
NOTE_TEXT = NOTE_HEAD + """

The downloader's own card could not offer a choice, because the server never had one to offer. `do_info()` answered a
multi-item link - an Instagram carousel, a gallery, a post with more than one clip - with `next(e for e in entries if e)`
and dropped the rest, and `do_download()` let the extractor write one file per item and then took the first file in the
output directory as "the" download. Measured on the base against a three-item post: the answer carried the first item's
title, duration and formats, and no trace of the other two.

The answer carries `items` now (index, id, title, duration, thumbnail, in the site's own order, capped at 20) and `item`,
the index it answered for. `/tasks` accepts `item` on both kinds of task: `info` answers that item, `download` passes
`playlist_items` so the extractor fetches that one item rather than all of them. An index that is not a number in range
is refused at the door with `bad_item` rather than silently answered with the first item; a missing index still means the
first item, which is what every existing caller sends.

`tests/post_items_test.py` drives it with a fake extractor: three items come back in order, item 2 is the third item's
title and formats while the list still comes back whole, an out-of-range index falls back to the first, a single video
reports no items, a download asks for `playlist_items` "3" for item 2 and asks for none when nothing was picked, and the
API refuses 99, -1, "2", 1.5 and True with `bad_item`.

The Python tests under `tests/` were only ever discovered by the `security_*` pattern, so a server round could not have a
guard that CI runs. The step discovers `*_test.py` now; the four security files still match it, and this file runs with
them.
"""

import os
if not os.path.exists(NOTE_PATH):
    open(NOTE_PATH, 'w', encoding='utf-8').write('''---
id: lane-notes-downloader
type: notes
aliases: [downloader lane notes]
---

# The downloader lane

The downloader card, the free server behind it, the download queue and its status line, and what each surface promises
about a link. Branches land under `downloader/`. The older downloader notes live in [w7.md](w7.md).

''' + NOTE_TEXT)
else:
    note = open(NOTE_PATH, encoding='utf-8').read()
    if NOTE_HEAD not in note:
        open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

INDEX = 'docs/lane-notes.md'
idx = open(INDEX, encoding='utf-8').read()
ROW = ('| [downloader.md](lane-notes/downloader.md) | 1 | The downloader lane: what the free server answers for a link '
       'that holds several items, and which item a download fetches. |')
if '[downloader.md](lane-notes/downloader.md)' not in idx:
    sep = '| --- | --- | --- |'
    if sep not in idx:
        sys.exit('apply: the lane-notes index table is not where round 13163 expects it')
    idx = idx.replace(sep, sep + '\n' + ROW, 1)
    m = re.search(r'(\d+) sections in all', idx)
    if m:
        idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 13163: post items in the server and its test')
