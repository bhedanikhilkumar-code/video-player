# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "docs/lane-notes.md cc6f9693276cf2b6e732f945e3d19a419b75fc7c31564d4bbeb2c916c635c202 81db1fbcb2849362a4672bb1e907a93b158e5301b0843a3422cec9068d6c40f8"
HUNKS_0 = "docs/lane-notes.md 1 2080"
BASEFILE_1 = "docs/lane-notes/w11.md fd2088e4a59f302d21e690880cc775269779bcf712ddb401b5f4e8774d0b70ad"
HUNKS_1 = "docs/lane-notes/w11.md 1 2567"
HUNK_0 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index cee20ce8..7b7d6afe 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -31,7 +31,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w4.md](lane-notes/w4.md) | 51 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 158 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 109 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
-| [w11.md](lane-notes/w11.md) | 185 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
+| [w11.md](lane-notes/w11.md) | 186 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 140 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 101 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/w11.md b/docs/lane-notes/w11.md
index f61f52bc..bc1822a7 100644
--- a/docs/lane-notes/w11.md
+++ b/docs/lane-notes/w11.md
@@ -3333,3 +3333,29 @@ disagreement.
 
 Scope note: w6's 69 strings (48 repaint + 21 rows) stay with w6. This lane's next family is the sentences built OUTSIDE a
 `T()` call from translated pieces, where every piece translates but the word order stays English.
+
+## Round 13934 (w11, docs): the rule that separates a translated sentence from a translated label
+
+The second translation family is a sentence built OUTSIDE a `T()` call from pieces that each translate. Nothing misses a
+row - the guard fixed in 13931 is quiet about these - but the pieces are joined in English order, and in Hindi and Gujarati
+the verb sits at the end, so a value that belongs before the verb lands after it and the sentence reads wrong. The family
+needs a rule before it can be counted, because most `T("...") + ...` sites are not sentences.
+
+**A site is a LABEL** when the translated piece is a heading or a noun phrase - three words or fewer, no sentence
+punctuation - and what follows it is a value and its unit: `T("Dimmer") + ": " + pct`, `T("Video ") + name`,
+`T("Audio track") + " " + (i + 1) + "/" + n`. The reader sees a heading and a value, no clause is being assembled, and
+English order costs nothing.
+
+**A site is a SENTENCE** when the translated piece carries the grammar of a clause: it ends mid-clause with a space and the
+value continues the sentence (`T("Subtitles shifted by ") + fmtOff() + "."`, `T("Dimmer set to ") + v + "%"`), or it carries
+sentence punctuation, or two or more translated pieces are joined to make one clause (`T("Queue share link copied.") + " " +
+T("Anyone who opens it can add these") + " " + n + " " + (n === 1 ? T("video") : T("videos")) + "."`). These are the
+defects: the sentence has to become one placeholder key - `T("Subtitles shifted by {n}.").replace("{n}", ...)` - with its
+Hindi and Gujarati rows in the same round.
+
+Measured on index.html at tip c4a1c851: 66 `T("...") + ...` sites, of which 13 are sentences by that rule, 26 carry a
+second translated piece and need to be read one by one (the queue-share line is a sentence among them), and 27 are labels
+and not defects. The count comes from the file, not from a console that truncates.
+
+Batching: oldest-first, about eight sites per round, one sentence family per round, and every round carries its Hindi and
+Gujarati wording. w6's 69 strings (48 repaint + 21 rows) are w6's and are not touched here.
"""
REMOVED = r"""
| [w11.md](lane-notes/w11.md) | 185 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
BASEFILE_9 = "rounds/NUMBERS.md 87780888be291372c4c41998afb371a98d27fd250a8021d0b3edccc770186c1f"
