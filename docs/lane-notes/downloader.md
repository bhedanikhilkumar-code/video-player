---
id: lane-notes-downloader
type: notes
aliases: [downloader lane notes]
---

# The downloader lane

The downloader card, the free server behind it, the download queue and its status line, and what each surface promises
about a link. Branches land under `downloader/`. The older downloader notes live in [w7.md](w7.md).

## Round 13163 (downloader lane): a post with several items reports every item, and downloads the one picked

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
