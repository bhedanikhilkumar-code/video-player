# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "docs/lane-notes.md bf69e70a3bee9823e39e4b024f31c62ab08bf1306c23acf9ec34d83d46936c57 0533b2a79314075b5af0dde52af0341b9cc35262eb016ba96755bcd108ee41ca"
HUNKS_0 = "docs/lane-notes.md 2 3104"
BASEFILE_1 = "docs/lane-notes/library.md f9e279856cd7dedbf096d752d84cb610a9d67b702d524e045f21ac4616c78797"
HUNKS_1 = "docs/lane-notes/library.md 1 962"
WHOLEFILE_2 = "tests/round15152-the-getting-started-card-counts-what-is-saved.browser.cjs b06540718283e21bb0b7309ec3240a1d237eaea21ba9c25f0a71a48c108ee172 8a5cc78e033e2278f0f9e53ce874380efd574b7b0f597f9e1872fc81949148d2"
HUNKS_2 = "tests/round15152-the-getting-started-card-counts-what-is-saved.browser.cjs 1 2086"
BASEFILE_3 = "rounds/NUMBERS.md 7358e170fd241845c951ca5222ec10d4153e7d611d376209549e0d008f43a14a"
HUNK_0 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index df6e2670e..b7b766927 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -15,7 +15,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [coverage.md](lane-notes/coverage.md) | 25 | Hindi and Gujarati coverage: what is translated, how it was measured, the mechanism that kept five labels English, and the way to measure it again. |
 | [downloader.md](lane-notes/downloader.md) | 82 | The downloader lane: what the free server answers for a link that holds several items, and which item a download fetches. |
 | [core.md](lane-notes/core.md) | 2 | The core playback lane: the player, the speed and quality controls, loop and A-B, seeking, and the per-video memories those controls write. |
-| [library.md](lane-notes/library.md) | 109 | The library and search lane: the automatic backup's three-video gate, what the card's own line promises, and the reminder that still speaks for a device holding only notes. |
+| [library.md](lane-notes/library.md) | 110 | The library and search lane: the automatic backup's three-video gate, what the card's own line promises, and the reminder that still speaks for a device holding only notes. |
 | [w5.md](lane-notes/w5.md) | 1 | The single-switch scan and the dock's rest: how the scan steps, what it steps over, and where the mini dock stops after a drag. |
 | [w19.md](lane-notes/w19.md) | 70 | Multi-tab and data integrity: what a store the app could not read is kept as and what clearing it costs, the backup that names what it leaves out, the rollbacks that put both stores back, and the traps this lane paid for. |
 | [ci.md](lane-notes/ci.md) | 6 | The Actions queue and its API: why cancel accepts and does nothing, force-cancel, and why a concurrency group keyed on the ref was one group for every run. |
@@ -51,7 +51,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 7 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
 | [w28.md](lane-notes/w28.md) | 1 | Playback settings truth: whether the Speed card reaches the file that is playing, what the local speed setter owns, and the four card controls that wrote the preference themselves. |
-The rows above sum to 2914 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
+The rows above sum to 2915 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
 `awk -F'|' '/^\| \[/{gsub(/ /,"",$3); s+=$3} END {print s}' docs/lane-notes.md`. A row's number is meant to be the
 number of `## ` headings in its file, `grep -c '^## ' docs/lane-notes/<file>`, and a lane that appends a section
 raises its row and this total with it. Whether each row still matches its file is a separate check, and this line
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/library.md b/docs/lane-notes/library.md
index 3bf669669..36eee04f6 100644
--- a/docs/lane-notes/library.md
+++ b/docs/lane-notes/library.md
@@ -1476,3 +1476,10 @@ box: "7 of 8 done" showed eight identical empty squares, so the one glyph that s
 nothing. Measured on the tip with the whole card open. The mark is now an inline SVG drawn in the app's own
 colour - a check inside a ring when the step is done, a dashed empty ring when it is not - so it reads the
 same on every device.
+
+## Round 15252 (lane w27): the count guard reads the drawn tick
+
+Round 15152 read a step as done by the character U+2705 at the start of the row, and round 15153 replaced that
+character with an inline SVG, so the landed guard read no ticks at all on the tip and failed two of its
+checks while the card itself was right. It reads the drawn mark now (span.gs-tick.is-done) and still
+understands the old character, so it holds on both bundles.
"""
HUNK_2 = r"""
diff --git a/tests/round15152-the-getting-started-card-counts-what-is-saved.browser.cjs b/tests/round15152-the-getting-started-card-counts-what-is-saved.browser.cjs
index 55018165f..c35354f6f 100644
--- a/tests/round15152-the-getting-started-card-counts-what-is-saved.browser.cjs
+++ b/tests/round15152-the-getting-started-card-counts-what-is-saved.browser.cjs
@@ -47,7 +47,15 @@ const ALL8 = ['Play a video', 'Add a video to the queue', 'Make a favourite', 'S
       if (!card) return { err: 'no #startCard' };
       const msg = document.getElementById('gsMsg');
       const items = Array.from(card.querySelectorAll('#gsList li')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim());
-      const ticked = items.filter((t) => t.charAt(0) === '\u2705').map((t) => t.replace(/^\u2705\s*/, '').replace(/\s*(Show me|Done)$/, '').trim());
+      /* Round 15252 (lane w27): this guard read the tick as the character U+2705 at the start of the row, and round
+         15153 replaced that character with an inline SVG - so on the tip this guard read no ticks at all and failed two
+         checks while the card was right. It reads the drawn mark now, and still understands the old character, so it
+         passes on both bundles. */
+      const drawn = Array.from(card.querySelectorAll('#gsList .gs-tick'));
+      const rowName = (li) => (li.textContent || '').replace(/\s+/g, ' ').trim().replace(/\s*(Show me|Done|Not done yet)$/, '').trim();
+      const ticked = drawn.length
+        ? drawn.filter((m) => m.classList.contains('is-done')).map((m) => rowName(m.parentElement))
+        : items.filter((t) => t.charAt(0) === '\u2705').map((t) => t.replace(/^\u2705\s*/, '').replace(/\s*(Show me|Done)$/, '').trim());
       const desc = card.querySelector('p.hint');
       return { desc: desc ? desc.textContent.replace(/\s+/g, ' ').trim() : null, msg: msg ? msg.textContent.replace(/\s+/g, ' ').trim() : null, items, ticked, bar: (document.getElementById('gsBar') || {}).getAttribute ? document.getElementById('gsBar').getAttribute('aria-valuenow') : null };
     });
"""
REMOVED = r"""
      const ticked = items.filter((t) => t.charAt(0) === '\u2705').map((t) => t.replace(/^\u2705\s*/, '').replace(/\s*(Show me|Done)$/, '').trim());
The rows above sum to 2914 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
| [library.md](lane-notes/library.md) | 109 | The library and search lane: the automatic backup's three-video gate, what the card's own line promises, and the reminder that still speaks for a device holding only notes. |
"""
