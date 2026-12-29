# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "docs/lane-notes.md 16283817cd9b39ffb28ba398f078a3d35fa3bad8de9c79eae3e48a38040861fe 552591803f814dbaa66effc7a849d74149443ce8e2783bd452648f283dce250b"
HUNKS_0 = "docs/lane-notes.md 1 2080"
BASEFILE_1 = "docs/lane-notes/w11.md 154d762a4d683d26c1ba61da7a6da00e9ad12c55daeb4450a36dd9ddd7fe639d"
HUNKS_1 = "docs/lane-notes/w11.md 1 3307"
HUNK_0 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 2c4f93e8..f70d175b 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -31,7 +31,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w4.md](lane-notes/w4.md) | 51 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 160 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 110 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
-| [w11.md](lane-notes/w11.md) | 189 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
+| [w11.md](lane-notes/w11.md) | 190 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 142 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 101 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/w11.md b/docs/lane-notes/w11.md
index 5941c70c..d1097159 100644
--- a/docs/lane-notes/w11.md
+++ b/docs/lane-notes/w11.md
@@ -3424,3 +3424,30 @@ a parenthetical is language-neutral - and the label-plus-unit sites are labels.
 
 Guard: tests/round13963-shareadded-translates.test.cjs - both new keys exist with their hi/gu rows and the placeholder, the
 old composition is gone, the call site uses the new keys. Red on the base, green with the repair.
+
+## Round 13967 (w11, docs): the Hindi and Gujarati glossary, and the register
+
+Measured on 11,707 `"key": ["hi", "gu"]` rows at tip 3318ffe4 (counts are rows, not occurrences). The canonical word for
+each concept, chosen by main, is the one every later round fixes towards.
+
+| concept | Hindi | Gujarati | variants found | notes |
+| --- | --- | --- | --- | --- |
+| queue | कतार | કતાર | hi कतार 410, क्यू 31 (26 without कतार); gu કતાર 418, ક્યૂ 19 | क्यू/ક્યૂ are also the word for "cue", so read before changing: only the rows that really mean the queue move |
+| watch later | बाद में देख | પછી જુઓ | hi 175; gu પછી જુઓ 168, પછી જોવા 6, પછી જો 6 | Gujarati has three forms where Hindi has one |
+| captions / subtitles | सबटाइटल | સબટાઇટલ | hi सबटाइटल 129, कैप्शन 32, उपशीर्षक 5; gu સબટાઇટલ 134, કૅપ્શન 32 | the downloader card's कैप्शन/કૅપ્શન join this group |
+| notes | नोट | નોંધ | hi नोट 120, टिप्पणी 0; gu નોંધ 116, નોટ 32 | per-language dominant, the two need not match each other |
+| moments | पल | ક્ષણ | hi पल 612, मोमेंट 29, क्षण 9; gu ક્ષણ 94, મોમેન્ટ 32 | |
+| frame | फ़्रेम (with nukta) | ફ્રેમ | hi फ़्रेम 219, फ्रेम 23; gu ફ્રેમ 242 | a spelling variant, not a translation |
+| storage | स्टोरेज | સ્ટોરેજ | hi स्टोरेज 31, जगह 71; gu સ્ટોરેજ 31 | जगह is "space", not storage - left alone |
+| download | डाउनलोड | ડાઉનલોડ | consistent, 88 each | nothing to do |
+
+Register: Hindi is consistent - आप-family in 119 rows, तुम/तू in 0. Gujarati is not - તમે-family in 224 rows and
+તું/તારું in 51. The Gujarati reader is therefore addressed informally in 51 places where the Hindi is formal, and the
+canonical register is the formal one (તમે/તમારું/તમને).
+
+Order of the rounds, one group each: (a) the 51 Gujarati informal rows, split across two rounds if 51 is too many for one
+change but always one grammar direction; (b) watch later in Gujarati, three forms to one; (c) captions, three Hindi names
+to one; (d) notes across the two languages; (e) moments; (f) the frame spelling; then queue/cue and storage after a read.
+
+Tone is not measured yet: "नहीं हो सका" against "फेल" needs a list of failure sentences read one by one, not a substring
+count, and a guess would be worse than a gap.
"""
REMOVED = r"""
| [w11.md](lane-notes/w11.md) | 189 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
BASEFILE_9 = "rounds/NUMBERS.md e12c3d794da71dc1f881808f799003311528ec2502963412cde5a7c731cbd5dd"
