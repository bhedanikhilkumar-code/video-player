# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "app-1.60d1e0c6e6.js absent 50415b234256687592611d201462c8da5b7d9b9ef534fca2ca8ff2fa2d72dbc0"
WHOLEFILE_1 = "app-1.1bbc9d8d42.js 2931181252582d253076ba7e44a35ecad363d49b6145352292a28fe38d624420 absent"
WHOLEFILE_2 = "index.html 2286ed20c1647b4dcbc3abea5fc8d4b2fe2d5e378fed77694a06f004184a9e06 ad6818220fad27d6eb95a9aa1ddb7c233a594dd0939f3900d730bea4fdd42ac7"
HUNKS_2 = "index.html 1 677"
WHOLEFILE_3 = "scripts/bundles.manifest 6374d2dbc7f7a5bab2ab97972b7c63bcb8c8827bd1f343c46741474665938105 de0c36d8baee80fa30f54f438cbdeac40a1743db35b5776c4b5c3f601b3dffe0"
WHOLEFILE_4 = "sw.js df4be9a08b7985ec10642427a47a91c2364a97d2c5f4f9fbca2b4e1584f74979 8327d48fb54ca17e577b67133301ae8c85421fdc854040109537ed34e4e826a1"
HUNKS_4 = "sw.js 1 602"
WHOLEFILE_5 = "tests/round14845-the-unwatched-filter-counts-a-row-the-way-its-heading-does.browser.cjs absent 589f13bd1b0ec4426a426c70a1203f5f0e1db8c36674b3446ac5afc6caa5a0f5"
BASEFILE_6 = "docs/lane-notes/queue.md 3872938ecd172fd63fb4004e04dd32f6d7082db98035f87aff7132a883b27575"
HUNKS_6 = "docs/lane-notes/queue.md 1 1979"
WHOLEFILE_7 = "docs/lane-notes.md c708e1a99c08c207165540366fb21e8315e032ad86b4b9fd704d8d2b41af23ec 0bb6f52bc70e7449c19f12afe32b42eb65335b1659bd9de228098536d766dadb"
HUNKS_7 = "docs/lane-notes.md 1 1963"
BASEFILE_8 = "rounds/NUMBERS.md a22ce7e9a36b0275d98bdfd81a9dcb15536c0193e7c8b099d4a2b8d8bfc7d9bd"
HUNK_2 = r"""
diff --git a/index.html b/index.html
index 6ef00ba8e..93698f54d 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.1bbc9d8d42.js"></script>
+<script src="app-1.60d1e0c6e6.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/sw.js b/sw.js
index 223d4d8e8..ad9eeba0c 100644
--- a/sw.js
+++ b/sw.js
@@ -1,5 +1,5 @@
 // Offline app shell is saved during install, before the first lost connection.
-var CACHE = "vp-shell-v35";
+var CACHE = "vp-shell-v36";
 // Round 13185 (worker 14): when this device took the copy it is running. The moment lives in the shell cache itself, beside
 // the copy, so it survives the worker being restarted by the browser; only a NEW build rewrites it, and every navigation
 // hands the current value to the open pages so a page that was loaded before the record existed learns it too.
"""
HUNK_6 = r"""
diff --git a/docs/lane-notes/queue.md b/docs/lane-notes/queue.md
index b8f35cf22..277065274 100644
--- a/docs/lane-notes/queue.md
+++ b/docs/lane-notes/queue.md
@@ -662,3 +662,11 @@ Measured on the tip (2026-12-27, scripts/prepush-check.sh): the phase log existe
 The key now carries the commit, and the static suite and the card-toast check record themselves in the log and answer from it on a repeat run, saying so in their own line. Nothing else changed: a run without `--phase-log` still does the full check, and a failure is never recorded.
 
 The guard runs the gate twice on one tree (the first must do the static checks, the second must answer from the log and say so), then changes the tree and checks the static checks run again, then plants a bundle the page does not name and checks the gate still refuses it with the log present - a cached ok can never stand in for a check that never ran.
+
+## round14845 - Watch later's Only unwatched filter ignored a row's own watched mark
+
+Measured on the tip (2026-12-27, app-1.app-1.1bbc9d8d42.js): four rows in Watch later, two of them marked watched through the row's own flag, no history entries. The heading read "Watch later2 unwatched ... (4)", and turning Only unwatched on left all four rows on screen. The heading counts a row's own watched mark; the filter looked only for a watched entry in history, so the two numbers on one card disagreed and the filter kept showing videos the card itself called watched.
+
+Favourites has counted both since round 219 ("its own flag or the history's"), and the Queue unwatched chip's own note says it uses "the same rule the Only unwatched filter uses" - so the rule was written down and Watch later's filter was the one place that did not follow it. It reads both now.
+
+The guard seeds four rows with two marked watched, turns the card's own chip on, and compares the rows it shows with the number its heading states. Red on the base (four rows against a heading of two).
"""
HUNK_7 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index c5deae4db..ac5e40825 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -37,7 +37,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 110 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
 | [w18.md](lane-notes/w18.md) | 30 | Multi-tab and data integrity: two tabs writing the same store, stale state in one tab, the backup round trip, and the storage card that did not follow another tab. |
-| [queue.md](lane-notes/queue.md) | 33 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
+| [queue.md](lane-notes/queue.md) | 34 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
 | [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 132 | The moment list and the markers a person adds, the notes text, and the lyric lines: what each surface promises, the instrument notes for driving these cards, and the clear that claimed a clear over words the store still held. The note's 600 limit and the three instrument lessons that cost rounds before they landed. |
 
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
"""
F3 = base64.b64decode(r'''YXBwLTEuNjBkMWUwYzZlNi5qcyA2MGQxZTBjNmU2CmFwcC0yLjE3ZDRiZGI5ZTIuanMgMTdkNGJkYjllMgphcHAtMy45M2E5ZTE2YzlmLmpzIDkzYTllMTZjOWYKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F3)
F5 = base64.b64decode(r'''Ly8gR1VBUkQtQlVER0VUOiA5MCBzIC0gb25lIGJvb3QgYW5kIG9uZSBjaGlwIHByZXNzIG9uIHRoaXMgYm94IGF0IDIwMjYtMTItMjcgMDQ6NHguCi8vIFJvdW5kIDE0ODQ1IChsYW5lIHF1ZXVlKTogV2F0Y2ggbGF0ZXIncyBPbmx5IHVud2F0Y2hlZCBmaWx0ZXIgY291bnRzIGEgcm93IHRoZSBzYW1lIHdheSBpdHMgaGVhZGluZyBkb2VzLgovLwovLyBNZWFzdXJlZCBvbiB0aGUgdGlwICgyMDI2LTEyLTI3LCBhcHAtMS5CVU5ETEUpOiBmb3VyIHJvd3MgaW4gV2F0Y2ggbGF0ZXIsIHR3byBvZiB0aGVtIG1hcmtlZCB3YXRjaGVkICh0aGUgcm93J3Mgb3duCi8vIGRvbmUgZmxhZyksIG5vIGhpc3RvcnkgZW50cmllcy4gVGhlIGhlYWRpbmcgcmVhZCAiV2F0Y2ggbGF0ZXIyIHVud2F0Y2hlZCAuLi4gKDQpIiwgYW5kIHR1cm5pbmcgT25seSB1bndhdGNoZWQgb24gbGVmdAovLyBhbGwgZm91ciByb3dzIG9uIHNjcmVlbjogdGhlIGhlYWRpbmcgY291bnRzIGEgcm93J3Mgb3duIHdhdGNoZWQgbWFyaywgdGhlIGZpbHRlciBvbmx5IGxvb2tlZCBmb3IgYSB3YXRjaGVkIGhpc3RvcnkKLy8gZW50cnkgKGZpbmRJbihsaWIuaGlzdCwgci5pZCkpLCBhbmQgRmF2b3VyaXRlcycgZmlsdGVyIGhhcyBjb3VudGVkIGJvdGggc2luY2Ugcm91bmQgMjE5IC0gc28gdGhlIHR3byBudW1iZXJzIG9uIG9uZQovLyBjYXJkIGRpc2FncmVlIGFuZCB0aGUgZmlsdGVyIGtlZXBzIHNob3dpbmcgdmlkZW9zIHRoZSBjYXJkIGl0c2VsZiBzYXlzIGFyZSB3YXRjaGVkLgovLwovLyBUaGUgZ3VhcmQgdHVybnMgdGhlIGNhcmQncyBvd24gY2hpcCBvbiBhbmQgY29tcGFyZXMgdGhlIHJvd3MgaXQgc2hvd3Mgd2l0aCB0aGUgbnVtYmVyIGl0cyBoZWFkaW5nIHN0YXRlcy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IGh0dHAgPSByZXF1aXJlKCdub2RlOmh0dHAnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKY29uc3QgeyBjaHJvbWl1bSB9ID0gKCgpID0+IHsKICBjb25zdCB0cmllcyA9IFtwcm9jZXNzLmVudi5WUF9QTEFZV1JJR0hULCAncGxheXdyaWdodCcsICcvdG1wL2dhdGVkZXBzL25vZGVfbW9kdWxlcy9wbGF5d3JpZ2h0JywgJy90bXAvdmJyLWZhc3Qvbm9kZV9tb2R1bGVzL3BsYXl3cmlnaHQnXS5maWx0ZXIoQm9vbGVhbik7CiAgZm9yIChjb25zdCB0IG9mIHRyaWVzKSB7IHRyeSB7IHJldHVybiByZXF1aXJlKHQpOyB9IGNhdGNoIChlKSB7fSB9CiAgdGhyb3cgbmV3IEVycm9yKCdwbGF5d3JpZ2h0IG5vdCBmb3VuZCAtIHNldCBWUF9QTEFZV1JJR0hUIHRvIHRoZSBwbGF5d3JpZ2h0IHBhY2thZ2UgdGhpcyBib3ggaGFzJyk7Cn0pKCk7CmNvbnN0IHJvb3QgPSBwcm9jZXNzLmVudi5WUF9ST09UIHx8IHBhdGgucmVzb2x2ZShfX2Rpcm5hbWUsICcuLicpOwoKKGFzeW5jICgpID0+IHsKICBjb25zdCBzcnYgPSBodHRwLmNyZWF0ZVNlcnZlcigocSwgcikgPT4gewogICAgdHJ5IHsKICAgICAgY29uc3QgZiA9IHBhdGguam9pbihyb290LCBuZXcgVVJMKHEudXJsLCAnaHR0cDovL2xvY2FsJykucGF0aG5hbWUucmVwbGFjZSgvXlwvLywgJycpIHx8ICdpbmRleC5odG1sJyk7CiAgICAgIHIuc2V0SGVhZGVyKCdDb250ZW50LVR5cGUnLCBmLmVuZHNXaXRoKCcuaHRtbCcpID8gJ3RleHQvaHRtbCcgOiBmLmVuZHNXaXRoKCcuanMnKSA/ICdhcHBsaWNhdGlvbi9qYXZhc2NyaXB0JyA6ICdhcHBsaWNhdGlvbi9vY3RldC1zdHJlYW0nKTsKICAgICAgci5lbmQoZnMucmVhZEZpbGVTeW5jKGYpKTsKICAgIH0gY2F0Y2ggKGUpIHsgci53cml0ZUhlYWQoNDA0KTsgci5lbmQoKTsgfQogIH0pOwogIGNvbnN0IG9yaWdpbiA9IGF3YWl0IG5ldyBQcm9taXNlKChyZXMsIHJlaikgPT4geyBzcnYub25jZSgnZXJyb3InLCByZWopOyBzcnYubGlzdGVuKDAsICcxMjcuMC4wLjEnLCAoKSA9PiByZXMoJ2h0dHA6Ly8xMjcuMC4wLjE6JyArIHNydi5hZGRyZXNzKCkucG9ydCkpOyB9KTsKICBjb25zdCBiciA9IGF3YWl0IGNocm9taXVtLmxhdW5jaCh7IGV4ZWN1dGFibGVQYXRoOiAnL3Vzci9iaW4vZ29vZ2xlLWNocm9tZScsIGhlYWRsZXNzOiB0cnVlLCBhcmdzOiBbJy0tbm8tc2FuZGJveCcsICctLWRpc2FibGUtZ3B1JywgJy0tZGlzYWJsZS1kZXYtc2htLXVzYWdlJ10gfSk7CiAgdHJ5IHsKICAgIGNvbnN0IHAgPSBhd2FpdCBici5uZXdQYWdlKHsgdmlld3BvcnQ6IHsgd2lkdGg6IDEyODAsIGhlaWdodDogMTQwMCB9IH0pOyBwLnNldERlZmF1bHRUaW1lb3V0KDMwMDAwKTsKICAgIGNvbnN0IHJvd3MgPSAobiwgZG9uZVVwVG8pID0+IEFycmF5LmZyb20oeyBsZW5ndGg6IG4gfSwgKF8sIGkpID0+ICh7IGlkOiAnYWFhYWFhYWFhMCcgKyBpLCB1cmw6ICdodHRwczovL2Uub3JnL3YnICsgaSArICcubXA0JywgdGl0bGU6ICdWJyArIGksIGR1cjogMzAsIHA6IDQwLCB0OiAxMiwgZDogMzAsIG46ICdWJyArIGksIGRvbmU6IGkgPCBkb25lVXBUbyB9KSk7CiAgICBjb25zdCBzdGF0ZSA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gewogICAgICBjb25zdCBsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xhdGVyTGlzdCcpOwogICAgICBsZXQgbiA9IGwgJiYgbC5wcmV2aW91c0VsZW1lbnRTaWJsaW5nLCBoZWFkID0gJyc7CiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNCAmJiBuOyBpKyspIHsgaWYgKC91bndhdGNoZWQvaS50ZXN0KG4udGV4dENvbnRlbnQgfHwgJycpKSB7IGhlYWQgPSAobi50ZXh0Q29udGVudCB8fCAnJykucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpOyBicmVhazsgfSBuID0gbi5wcmV2aW91c0VsZW1lbnRTaWJsaW5nOyB9CiAgICAgIGNvbnN0IG0gPSAvKFxkKykgdW53YXRjaGVkLy5leGVjKGhlYWQpOwogICAgICByZXR1cm4geyBoZWFkLCBzdGF0ZWQ6IG0gPyBOdW1iZXIobVsxXSkgOiBudWxsLCBzaG93bjogbCA/IGwucXVlcnlTZWxlY3RvckFsbCgnbGkubGliLWl0ZW0nKS5sZW5ndGggOiBudWxsIH07CiAgICB9KTsKCiAgICBhd2FpdCBwLmdvdG8ob3JpZ2luICsgJy8nLCB7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogICAgYXdhaXQgcC5ldmFsdWF0ZSgocm93cykgPT4gewogICAgICBsb2NhbFN0b3JhZ2UuY2xlYXIoKTsgc2Vzc2lvblN0b3JhZ2UuY2xlYXIoKTsgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXRvdXIudjEnLCAnMScpOwogICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbGlicmFyeS52MScsIEpTT04uc3RyaW5naWZ5KHsgcXVldWU6IFtdLCBmYXZzOiBbXSwgbGF0ZXI6IHJvd3MsIGhpc3Q6IFtdIH0pKTsKICAgIH0sIHJvd3MoNCwgMikpOwogICAgYXdhaXQgcC5nb3RvKG9yaWdpbiArICcvP2c9JyArIERhdGUubm93KCksIHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiA5MDAwMCB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTQwMCk7CgogICAgY29uc3QgYmVmb3JlID0gYXdhaXQgc3RhdGUoKTsKICAgIGFzc2VydC5lcXVhbChiZWZvcmUuc3RhdGVkLCAyLCAndGhlIGhlYWRpbmcgc3RhdGVzIHR3byB1bndhdGNoZWQgcm93czogJyArIEpTT04uc3RyaW5naWZ5KGJlZm9yZSkpOwogICAgYXNzZXJ0LmVxdWFsKGJlZm9yZS5zaG93biwgNCwgJ2FuZCB0aGUgY2FyZCBzaG93cyBhbGwgZm91ciB3aXRoIG5vIGZpbHRlcjogJyArIEpTT04uc3RyaW5naWZ5KGJlZm9yZSkpOwoKICAgIGNvbnN0IHByZXNzZWQgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsYXRlclVud0J0bicpOyBpZiAoIWIpIHJldHVybiBudWxsOyBiLmNsaWNrKCk7IHJldHVybiAoYi50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpOyB9KTsKICAgIGFzc2VydC5tYXRjaChTdHJpbmcocHJlc3NlZCksIC9Pbmx5IHVud2F0Y2hlZDogb24vLCAndGhlIGNoaXAgaXMgb246ICcgKyBwcmVzc2VkKTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoOTAwKTsKCiAgICBjb25zdCBhZnRlciA9IGF3YWl0IHN0YXRlKCk7CiAgICBhc3NlcnQuZXF1YWwoYWZ0ZXIuc2hvd24sIGFmdGVyLnN0YXRlZCwgJ3RoZSBmaWx0ZXIgc2hvd3MgZXhhY3RseSB0aGUgcm93cyB0aGUgaGVhZGluZyBjYWxscyB1bndhdGNoZWQ6ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwogICAgY29uc29sZS5sb2coJ29rIC0gaGVhZGluZyAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIuaGVhZCkgKyAnIHJvd3MgJyArIGFmdGVyLnNob3duKTsKICB9IGZpbmFsbHkgeyBhd2FpdCBici5jbG9zZSgpOyBzcnYuY2xvc2UoKTsgfQp9KSgpLmNhdGNoKChlKSA9PiB7IGNvbnNvbGUuZXJyb3IoJ0ZBSUwgJyArIGUubWVzc2FnZSk7IHByb2Nlc3MuZXhpdCgxKTsgfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14845-the-unwatched-filter-counts-a-row-the-way-its-heading-does.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14845-the-unwatched-filter-counts-a-row-the-way-its-heading-does.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
<script src="app-1.1bbc9d8d42.js"></script>
app-1.1bbc9d8d42.js 1bbc9d8d42
var CACHE = "vp-shell-v35";
| [queue.md](lane-notes/queue.md) | 33 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
"""

BASEFILE_9 = "package.json b4ecf0adacc34c3d3e371c9d429e25cc737b1933a6463c0dc961a33b046e7f62"
WHOLEFILE_9 = "package.json b4ecf0adacc34c3d3e371c9d429e25cc737b1933a6463c0dc961a33b046e7f62 df1c63fe77694ed9ffb01a1f437674d7eac62d22cf0749ff1fa27973359c3eaa"

REMOVED_BY_LANDING = r"""
  "version": "117.0.0",
"""
