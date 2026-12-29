# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "docs/lane-notes.md 6c714ebadf98eeac38690578dcbdc81dac36705b564dadb45ce374e53feb3d8a 834602778a6a161f30f227e1f6da6868eead7f3614fcc6371d2f3c2dd8a4099b"
HUNKS_0 = "docs/lane-notes.md 1 2080"
BASEFILE_1 = "docs/lane-notes/w11.md 43536552669460c08b1528a110184762b5dd98c9089b7e27886b7657dbf9ea87"
HUNKS_1 = "docs/lane-notes/w11.md 1 1634"
HUNK_0 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index c6efa3b0..6c456f3e 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -31,7 +31,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w4.md](lane-notes/w4.md) | 51 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 159 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 110 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
-| [w11.md](lane-notes/w11.md) | 187 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
+| [w11.md](lane-notes/w11.md) | 188 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 142 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 101 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/w11.md b/docs/lane-notes/w11.md
index 92fc3bb5..83d11679 100644
--- a/docs/lane-notes/w11.md
+++ b/docs/lane-notes/w11.md
@@ -3391,3 +3391,15 @@ assembles "कम से कम 5 दिन लगातार देखे" and
 Guard: tests/round13952-sharecopy-translates.test.cjs asserts the four new keys exist with their Hindi and Gujarati rows,
 that each row keeps its placeholder, that the old compositions are gone, and that the call sites use the new keys. Red on
 the base ("the new key is in the table: Share link copied for {name}."), green with the repair.
+
+## Round 13958 (w11, docs): two landing lessons from round 13952
+
+**A row inserted into a bundle's translation table must end without a trailing comma.** Round 13952's first gate run refused
+the tree with "index.html does not parse": the insert had added rows ending `],` in front of the object's own comma, so the
+table read `],,`. The whole-file parse check (scripts/prepush-parse.mjs) caught it before anything was pushed. An insert
+anchor that ends at the closing `]` of an existing row keeps its own comma, so the last new row must not add another.
+
+**A version collision is fixed by re-running, not by editing.** The same round then refused with "the version 71.7.0 this
+round carries is already published as v71.7": another lane had published that version between the prep and the merge. The
+refusal is safe - nothing was pushed or merged - and re-running the launcher against the new tip re-derives the version from
+the tree it lands on. It landed as v71.8 on the second run, with no change to the round's content.
"""
REMOVED = r"""
| [w11.md](lane-notes/w11.md) | 187 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
BASEFILE_9 = "rounds/NUMBERS.md d2751aa7191ca9b6a8b975060960ea84dba3eacaf3276c52ec98ffe96c7b0857"
