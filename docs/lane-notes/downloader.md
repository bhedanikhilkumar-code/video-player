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

## Round 13187 (downloader lane): the card lists the items a link holds, and downloads the one picked

Round 13163 made the server answer with every item of a multi-item link and accept an index for the one to download.
The card still drew the first item's title and formats and nothing else, so a carousel's other clips were unreachable
from the app: measured with a three-item answer, the box showed "First" and its formats and no control named the other
two.

The card grows one row, above the format picker: "This link holds {n} items. Pick the one to download." and one chip per
item, the chosen one pressed. A chip asks the server for that item (the same `info` task with `item`), and the whole list
comes back with it, so the row stays and the pressed chip moves. The title, duration and formats under it are that item's.
Every download and queued download now carries `item` when the link holds more than one, so the file that arrives is the
one on screen rather than the site's first item. A link with one item hides the row exactly as before, and the server's
`bad_item` refusal has a sentence of its own instead of "Something went wrong."

Red first: the guard drives a three-item answer and fails on the base at "the card says the link holds 3 items" (the
element does not exist), then picks item 3 and fails at "the download carries the item that is on screen" because the
body has no item. After the change both hold, and a one-item answer keeps the row hidden.

Round 13187 landed with the guard sample off: the gate was green and the round's own guard was proved red on the
base and green after, and two of the downloader's guards were run by hand on the merged tree (round11952, round11934).
That is partial cover, not the set the sweep would have picked - the sample wanted 24 guards at 750 s of declared budget
and the landing window was thirteen minutes.

## Round 13192 (downloader lane): the server says which sites it can read

The downloader card's opening line names four sites - TikTok, TED, SoundCloud, Streamable - and nothing anywhere told a
person which other sites the free server can read. A link from a site it does read and a link from one it does not were
indistinguishable until the lookup failed, which is the round trip the card could not save.

`GET /sites` answers with the extractor list the server actually runs: yt-dlp's own working extractors, one row per site
(key and display name), sorted by name, with the count. YouTube is left out on purpose - this server refuses YouTube
links by design and the app plays them in the player above - and so is yt-dlp's generic fallback, which is not a site.
Measured on the change: 1596 sites, Instagram, TikTok, Vimeo and SoundCloud among them, no row whose key or name starts
with youtube, no generic, and the answer carries the same CORS and no-store headers as the rest of the API.

`tests/sites_test.py` holds three cases: the list is the server's own (more than a hundred, one row per site, every row
named, the count is the list), YouTube and the generic fallback are absent, and the list reads A to Z with the CORS
answer and no-store. Red on the base: 2 errors and 1 failure, because the route does not exist.

The version is this round's own, and it is derived from the base the round is applied onto rather than claimed: the
apply reads package.json after the prep's reset and writes the next step (rollover after .9), and refuses if that is
not ahead. That derivation has to happen inside the landing's lock, because two lanes reading the same base would
otherwise both write the same number, so the prep re-reads origin/main with `git ls-remote` instead of trusting a ref
fetched before the lock, and refuses to apply at all when it cannot see the tip. `tests/round13192-sites.test.cjs`
proves the result: package.json reads exactly one step above `HEAD:package.json`, which is the base at the moment a
landing runs its tests. Proved red by setting the version back to the base's own number.
