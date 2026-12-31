# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html f33600b0f62b1c3195536fb7f055a0ff4cd0202ffdc139055d470475969d7c9e b9c22237f9828c067190e6f5b6ddc5bc896fd6f2d98d8c881fe4de8b65cbd71a"
HUNKS_0 = "index.html 1 679"
WHOLEFILE_1 = "app-1.7357226b3e.js absent 0d7225be52cb845d9893b02c21eb6875f84f408067575f5d8a2bd46da19afbb2"
WHOLEFILE_2 = "scripts/bundles.manifest 7f4fef21e845e20be719ce85ff4455c08ef8e866fbce168c4c84a8fcaea951dd 95659251c101373ff2e8598ea5fde6162458fab8d23cd35df8d3daf65880d361"
BASEFILE_3 = "docs/lane-notes/w4.md 147f51ee6f72881349b9a24a8adefad309a261d753d22d5698ed5958adcb7d44"
HUNKS_3 = "docs/lane-notes/w4.md 1 1955"
WHOLEFILE_4 = "docs/lane-notes.md 8ab5de4faa80829ecb0d2a827f6457539a3d28ded80592635e92413a2bcc3347 ef642aa51831d290d3fff9208a6391bc2d3b79254dcd1d992a58d77a86cd88f6"
HUNKS_4 = "docs/lane-notes.md 1 1878"
WHOLEFILE_5 = "tests/round14758-a-second-tab-does-not-move-the-resume-spot-backwards.browser.cjs absent 337aedc34a405d2b0de159be8cf1d7c96d8158a347b209d821315d795b9fc49d"
WHOLEFILE_6 = "app-1.26f7e5f870.js 7570a3f00f2e25505555928eef36ff308768e1009f071e5e50dab5a75d18338b absent"
DECLARATIONS_ONLY_6 = "app-1.26f7e5f870.js"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index b6aabbcecf..f53735a9de 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.26f7e5f870.js"></script>
+<script src="app-1.7357226b3e.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/w4.md b/docs/lane-notes/w4.md
index 9cf1d51753..a52fe8df27 100644
--- a/docs/lane-notes/w4.md
+++ b/docs/lane-notes/w4.md
@@ -1808,3 +1808,19 @@ Five questions about where a position is kept, all answered on the fake player a
 - The resume chip is history-only by design: the queue row never shows it. The cutoff is the app s finished rule,
   `vpFinishAt(dur)` (55 for a 60 s video, 595 for 600 s), not a percentage: a row at 54/60 still reads "· Resume 0:54",
   a row at 59/60 drops the chip, flips to "✓ Watched", and its resume record is cleared on load.
+
+## Round 14758 (w4): a second tab does not move the resume spot backwards
+The resume record is one key in a shared store, so the last tab to save owned it. Measured with two pages on one video:
+tab A played to 35 s and saved, tab B (the same video, only ever at 10 s) saved after it, and the record came back 35 ->
+10 - the tab that had watched further lost its spot to the tab that had not. The record now carries the id of the page
+that wrote it, and a save from another page is refused when the record already holds a further position for the same
+video and was written in the last half hour, which is the window in which two tabs are actually open together. Writes
+from the page that owns the record are untouched, so a rewind in the tab you are watching still moves the spot, and a
+position genuinely further on writes as before.
+
+tests/round14758-a-second-tab-does-not-move-the-resume-spot-backwards.browser.cjs drives two pages on one video: A to
+30 s, B to 10 s after it, then A on to 45 s, then a rewind in A. Run it red first: "tab B did not move the resume spot
+back to its 10 s" is the assertion the old code fails.
+
+The version is the landing s to write: a prep that pins one goes stale the moment another lane moves main, and this one
+did - 112.3.0 was behind the 112.9.0 the base had reached by the time the landing took the lock.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 937fe3a31f..73556fb621 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -29,7 +29,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w6.md](lane-notes/w6.md) | 43 | One section from the hang lane. |
 | [w8.md](lane-notes/w8.md) | 8 | Fetching main in this box, and measuring a surface after it has stopped moving. |
 | [round-88xx-89xx.md](lane-notes/round-88xx-89xx.md) | 2 | The core playback lane: the controls, seeking, media loading, and the length reader every surface asks. Rounds whose branches named no lane. |
-| [w4.md](lane-notes/w4.md) | 70 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
+| [w4.md](lane-notes/w4.md) | 71 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 187 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 113 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
 | [w11.md](lane-notes/w11.md) | 208 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
F2 = base64.b64decode(r'''YXBwLTEuNzM1NzIyNmIzZS5qcyA3MzU3MjI2YjNlCmFwcC0yLjJmNmM3NTBiNzYuanMgMmY2Yzc1MGI3NgphcHAtMy4wODYwYjQyMGI3LmpzIDA4NjBiNDIwYjcKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''Ly8gR3VhcmQ6IHR3byB0YWJzIG9uIG9uZSB2aWRlbyBrZWVwIHRoZSBmdXJ0aGVyIHBvc2l0aW9uLCBhbmQgYSBnZW51aW5lbHkgbmV3ZXIgcG9zaXRpb24gc3RpbGwgd3JpdGVzLgovLyBSdW4gd2l0aDogbm9kZSB0ZXN0cy9yb3VuZDE0NzU4LWEtc2Vjb25kLXRhYi1kb2VzLW5vdC1tb3ZlLXRoZS1yZXN1bWUtc3BvdC1iYWNrd2FyZHMuYnJvd3Nlci5janMKLy8gR1VBUkQtQlVER0VUIDE4MApjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgZmFrZSA9IHJlcXVpcmUoJy4vZmFrZS1wbGF5ZXItaWZyYW1lLmNqcycpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCB9KSA9PiB7CiAgY29uc3Qgb3JpZ2luID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiBsb2NhdGlvbi5vcmlnaW4pOwogIGNvbnN0IGN0eCA9IHAuY29udGV4dCgpOwogIGNvbnN0IEEgPSAndHR0dHR0dHR0dDEnOwogIGNvbnN0IGxpYiA9IHsgZmF2czogW10sIHF1ZXVlOiBbeyBpZDogQSwgdGl0bGU6ICdUd28gdGFicycgfV0sIGhpc3Q6IFtdLCBsYXRlcjogW10sIHBsYXlsaXN0czogW10gfTsKICBjb25zdCByZWMgPSAocGcpID0+IHBnLmV2YWx1YXRlKCgpID0+IHsgdHJ5IHsgcmV0dXJuIEpTT04ucGFyc2UobG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLXJlc3VtZS52MScpIHx8ICdudWxsJyk7IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIG51bGw7IH0gfSk7CiAgY29uc3Qgb3BlbiA9IGFzeW5jIChwZywgY2IpID0+IHsKICAgIGF3YWl0IHBnLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAxMjgwLCBoZWlnaHQ6IDkwMCB9KTsKICAgIGF3YWl0IGZha2UuaW5zdGFsbChwZyk7CiAgICBhd2FpdCBwZy5nb3RvKG9yaWdpbiArICcvP2NiPScgKyBjYiwgeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJywgdGltZW91dDogNjAwMDAgfSk7CiAgICBhd2FpdCBwZy53YWl0Rm9yVGltZW91dCgxNDAwKTsKICAgIGF3YWl0IHBnLmV2YWx1YXRlKChpZCkgPT4geyBjb25zdCBiID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI3F1ZXVlTGlzdCBsaS5saWItaXRlbVtkYXRhLXZpZD0iJyArIGlkICsgJyJdIC5saWItb3BlbicpOyBpZiAoYikgYi5jbGljaygpOyB9LCBBKTsKICAgIGF3YWl0IHBnLndhaXRGb3JUaW1lb3V0KDE0MDApOwogIH07CgogIGF3YWl0IHAuZ290byhvcmlnaW4gKyAnLz9jYj10dDEnLCB7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnLCB0aW1lb3V0OiA2MDAwMCB9KTsKICBhd2FpdCBwLmV2YWx1YXRlKChzKSA9PiB7IGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkocykpOyBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtc3RhdHMudjEnLCBKU09OLnN0cmluZ2lmeSh7IHRvdGFsOiAxIH0pKTsgbG9jYWxTdG9yYWdlLnJlbW92ZUl0ZW0oJ3ZwLXJlc3VtZS52MScpOyB9LCBsaWIpOwogIGF3YWl0IG9wZW4ocCwgJ3R0MicpOwoKICAvLyB0YWIgQTogcGxheXMgdG8gMzAgcyBhbmQgc2F2ZXMgaXQKICBhd2FpdCBmYWtlLnNldFRpbWUocCwgMzApOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNTYwMCk7CiAgY29uc3QgYSA9IGF3YWl0IHJlYyhwKTsKICBhc3NlcnQub2soYSAmJiBhLnQgPj0gMzAsICd0YWIgQSBzYXZlZCBpdHMgMzAgcyBwb3NpdGlvbjogJyArIEpTT04uc3RyaW5naWZ5KGEpKTsKCiAgLy8gdGFiIEI6IHRoZSBzYW1lIHZpZGVvLCBidXQgaXQgb25seSBldmVyIGdvdCB0byAxMCBzLCBhbmQgaXQgc2F2ZXMgYWZ0ZXIgQSBkaWQKICBjb25zdCBwMiA9IGF3YWl0IGN0eC5uZXdQYWdlKCk7CiAgYXdhaXQgb3BlbihwMiwgJ3R0MycpOwogIGF3YWl0IGZha2Uuc2V0VGltZShwMiwgMTApOwogIGF3YWl0IHAyLmJyaW5nVG9Gcm9udCgpOwogIGF3YWl0IHAyLndhaXRGb3JUaW1lb3V0KDU2MDApOwogIGNvbnN0IGFmdGVyQiA9IGF3YWl0IHJlYyhwMik7CiAgYXNzZXJ0Lm9rKGFmdGVyQiAmJiBhZnRlckIudCA+PSAzMCwgJ3RhYiBCIGRpZCBub3QgbW92ZSB0aGUgcmVzdW1lIHNwb3QgYmFjayB0byBpdHMgMTAgczogJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyQikpOwoKICAvLyB0YWIgQSBtb3ZlcyBvbiB0byA0NSBzOiBhIGdlbnVpbmVseSBuZXdlciBwb3NpdGlvbiBzdGlsbCB3cml0ZXMKICBhd2FpdCBwLmJyaW5nVG9Gcm9udCgpOwogIGF3YWl0IGZha2Uuc2V0VGltZShwLCA0NSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg1NjAwKTsKICBjb25zdCBmdXJ0aGVyID0gYXdhaXQgcmVjKHApOwogIGFzc2VydC5vayhmdXJ0aGVyICYmIGZ1cnRoZXIudCA+PSA0NSwgJ2EgZnVydGhlciBwb3NpdGlvbiBmcm9tIHRoZSB0YWIgdGhhdCB3YXRjaGVkIG9uIHN0aWxsIHdyaXRlczogJyArIEpTT04uc3RyaW5naWZ5KGZ1cnRoZXIpKTsKCiAgLy8gYW5kIHRoZSBzYW1lIHRhYiBjYW4gc3RpbGwgcmV3aW5kIGl0c2VsZjogdGhlIHJ1bGUgb25seSBrZWVwcyBhbm90aGVyIHRhYiBmcm9tIG1vdmluZyBpdCBiYWNrCiAgYXdhaXQgZmFrZS5zZXRUaW1lKHAsIDIwKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDU2MDApOwogIGNvbnN0IHJld291bmQgPSBhd2FpdCByZWMocCk7CiAgYXNzZXJ0Lm9rKHJld291bmQgJiYgcmV3b3VuZC50ID49IDE1ICYmIHJld291bmQudCA8PSAyNSwgJ3RoZSBzYW1lIHRhYiBzdGlsbCBtb3ZlcyBpdHMgb3duIHNwb3QgYmFjazogJyArIEpTT04uc3RyaW5naWZ5KHJld291bmQpKTsKCiAgLy8gYSByZWNvcmQgb2xkZXIgdGhhbiBoYWxmIGFuIGhvdXIgZG9lcyBub3QgYmxvY2sgYW5vdGhlciBwYWdlIGZvciBldmVyOiBhIHN0YWxlIGZhciBwb3NpdGlvbiBsb3NlcwogIGF3YWl0IHAuZXZhbHVhdGUoKGlkKSA9PiB7CiAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcmVzdW1lLnYxJywgSlNPTi5zdHJpbmdpZnkoeyBpZDogaWQsIHQ6IDUwLCB0aWQ6ICdhbm90aGVycGFnZScsIHRpdGxlOiAnVHdvIHRhYnMnLCB0czogRGF0ZS5ub3coKSAtIDMxICogNjAwMDAgfSkpOwogIH0sIEEpOwogIGF3YWl0IGZha2Uuc2V0VGltZShwLCAxMCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg1NjAwKTsKICBjb25zdCBzdGFsZSA9IGF3YWl0IHJlYyhwKTsKICBhc3NlcnQub2soc3RhbGUgJiYgc3RhbGUudCA8IDUwICYmIHN0YWxlLnRpZCAhPT0gJ2Fub3RoZXJwYWdlJywgJ2EgcmVjb3JkIG9sZGVyIHRoYW4gaGFsZiBhbiBob3VyIGRvZXMgbm90IGJsb2NrIGEgbmV3ZXIgcGFnZTogJyArIEpTT04uc3RyaW5naWZ5KHN0YWxlKSk7CgogIGF3YWl0IHAyLmNsb3NlKCk7CiAgY29uc29sZS5sb2coJ29rIC0gdHdvIHRhYnMga2VlcCB0aGUgZnVydGhlciBzcG90OiAnICsgSlNPTi5zdHJpbmdpZnkoeyBhOiBhLnQsIGFmdGVyQjogYWZ0ZXJCLnQsIGZ1cnRoZXI6IGZ1cnRoZXIudCwgcmV3b3VuZDogcmV3b3VuZC50LCBzdGFsZVJlY29yZDogc3RhbGUudCB9KSk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14758-a-second-tab-does-not-move-the-resume-spot-backwards.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14758-a-second-tab-does-not-move-the-resume-spot-backwards.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
<script src="app-1.26f7e5f870.js"></script>
app-1.26f7e5f870.js 26f7e5f870
| [w4.md](lane-notes/w4.md) | 70 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
"""
