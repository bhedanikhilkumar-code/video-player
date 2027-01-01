# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "app-1.7c7e275c0b.js absent a72208ab65c1d1b03f3ac586ecdbc882200ab4a84c169a480ad80136d92c34bc"
WHOLEFILE_1 = "app-1.7884f32611.js 4491ae33bdcdde4b9f713fa010ffb57ab50c1395bcdbe138f6cd25edb75045db absent"
WHOLEFILE_2 = "index.html 2db60d7ff2942334aa4d074e598b49f50dac3e7b638af2d8b8c1e5d8cee0ee23 3ba049d7825d112afee2e3090bae88ac4203b4f6c540885f0b30d17ec2da5300"
HUNKS_2 = "index.html 1 677"
WHOLEFILE_3 = "scripts/bundles.manifest 43e9372613634d31e02e2a2bf552eac9b10947209641f8b4b24e4912ae67d966 a0af09acd8dc2855e28147fef921849eb762678e8c310a9f3d7705c331d49697"
WHOLEFILE_4 = "sw.js ddbe5d9da98f0a2d7d5429d27aafd07e5e07a989a7dd4835a01ceb208a30d47e c43ca7e02306b7be1bd22531f3ff1cdcdd057c05fdf824c407a614d8bb21d2e7"
HUNKS_4 = "sw.js 1 602"
WHOLEFILE_5 = "tests/round14753-the-remembered-line-follows-a-live-change.browser.cjs absent 3a931eccfe833d352ee1061488a5c60037a8a699912c3f8f0bdaf8b47461462f"
BASEFILE_6 = "docs/lane-notes/queue.md 3840b36ed4ba9638ee75b576826002d8a45d102309044c21c65f3b55a5462240"
HUNKS_6 = "docs/lane-notes/queue.md 1 2023"
WHOLEFILE_7 = "docs/lane-notes.md b77a1db92e6bd62487ec4b1869ac4e9646fa6a4f14c480c1930b645f5ea52c13 5be3b0eac82a9337ab1fce65484b27f9063a392eff46202d60ef3223f1e29030"
HUNKS_7 = "docs/lane-notes.md 1 1963"
BASEFILE_8 = "rounds/NUMBERS.md 3ad248a623f139479616ba4a757f12e8f1f3b88a3c29efadc84e36b4bed9941d"
HUNK_2 = r"""
diff --git a/index.html b/index.html
index 93382b550..8ce82e8ab 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.7884f32611.js"></script>
+<script src="app-1.7c7e275c0b.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/sw.js b/sw.js
index 32c633be3..5d0ad8273 100644
--- a/sw.js
+++ b/sw.js
@@ -1,5 +1,5 @@
 // Offline app shell is saved during install, before the first lost connection.
-var CACHE = "vp-shell-v32";
+var CACHE = "vp-shell-v33";
 // Round 13185 (worker 14): when this device took the copy it is running. The moment lives in the shell cache itself, beside
 // the copy, so it survives the worker being restarted by the browser; only a NEW build rewrites it, and every navigation
 // hands the current value to the open pages so a page that was loaded before the record existed learns it too.
"""
HUNK_6 = r"""
diff --git a/docs/lane-notes/queue.md b/docs/lane-notes/queue.md
index c327920e1..6a254b3ab 100644
--- a/docs/lane-notes/queue.md
+++ b/docs/lane-notes/queue.md
@@ -630,3 +630,11 @@ Measured on the tip (2026-12-27, app-1.335972c26a.js): one half-watched row at 0
 The fix is in saveLib, not in one handler: the pair a note carries is now "the store before the first write since the last note, and after the latest one" - the before is kept until a note consumes it, the after is always the latest write. That covers every handler whose mutation is followed by another save, which is the shape that produced this.
 
 The guard takes two notes through a real reload - Start over (the case with a second save behind it) and Clear all - and after each reloaded Undo the places are back with "Position restored", and a further reload offers no chip because there is nothing left to undo.
+
+## round14753 - the "Remembered for this video" line did not follow a live change
+
+Measured on the tip (2026-12-27, app-1.app-1.7884f32611.js): one video open, per-video volume on. Dragging the volume to 40% wrote the video's own memory (vp-vmem.v1 held vol 40) and the line under the player stayed hidden. With the line already saying "vol 40%", dragging to 20% and turning CC on left it saying "vol 40%" while the store held vol 20 and cc on. The app's own redraw of that line says "CC on - vol 20%", so the words were right and the line was stale: only a video load or a language switch redrew it.
+
+The fix is in the one writer, not in the handlers: every remembered value for a video goes through vmemRec (speed, CC, volume, quality, intro and outro), and it now redraws the line after it saves. The quality path already redrew by hand; the volume, CC and speed paths did not.
+
+The guard changes the remembered values through the app's own controls (the volume slider twice, the CC chip on and off), reads the line each time, and reloads to check the line still names what the store holds. Red on the base at the first change.
"""
HUNK_7 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 47a986655..6617b3da7 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -37,7 +37,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 109 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
 | [w18.md](lane-notes/w18.md) | 30 | Multi-tab and data integrity: two tabs writing the same store, stale state in one tab, the backup round trip, and the storage card that did not follow another tab. |
-| [queue.md](lane-notes/queue.md) | 29 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
+| [queue.md](lane-notes/queue.md) | 30 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
 | [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 130 | The moment list and the markers a person adds, the notes text, and the lyric lines: what each surface promises, the instrument notes for driving these cards, and the clear that claimed a clear over words the store still held. The note's 600 limit and the three instrument lessons that cost rounds before they landed. |
 
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
"""
F3 = base64.b64decode(r'''YXBwLTEuN2M3ZTI3NWMwYi5qcyA3YzdlMjc1YzBiCmFwcC0yLjJmNmM3NTBiNzYuanMgMmY2Yzc1MGI3NgphcHAtMy40Y2E3ZjM1N2QyLmpzIDRjYTdmMzU3ZDIKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F3)
F5 = base64.b64decode(r'''Ly8gR1VBUkQtQlVER0VUOiA5MCBzIC0gdHdvIHBhZ2UgbG9hZHMgYW5kIG9uZSByZWxvYWQgb24gdGhpcyBib3ggaW4gdGhlIGxhbmUncyBvd24gcnVucyBhdCAyMDI2LTEyLTI3IDAyOjN4LgovLyBSb3VuZCAxNDc1MyAobGFuZSBxdWV1ZSk6IHRoZSAiUmVtZW1iZXJlZCBmb3IgdGhpcyB2aWRlbyIgbGluZSBmb2xsb3dzIGEgbGl2ZSBjaGFuZ2UuCi8vCi8vIE1lYXN1cmVkIG9uIHRoZSB0aXAgKDIwMjYtMTItMjcsIGFwcC0xLmFwcC0xLjc4ODRmMzI2MTEuanMpOiB3aXRoIGEgdmlkZW8gb3BlbiBhbmQgcGVyLXZpZGVvIHZvbHVtZSBvbiwgZHJhZ2dpbmcgdGhlIHZvbHVtZSB0bwovLyA0MCUgd3JvdGUgdGhlIHZpZGVvJ3Mgb3duIG1lbW9yeSAodnAtdm1lbS52MSBoZWxkIHZvbCA0MCkgYW5kIHRoZSBsaW5lIHN0YXllZCBoaWRkZW47IHdpdGggdGhlIGxpbmUgYWxyZWFkeSBzYXlpbmcKLy8gInZvbCA0MCUiLCBkcmFnZ2luZyB0byAyMCUgYW5kIHR1cm5pbmcgQ0Mgb24gbGVmdCBpdCBzYXlpbmcgInZvbCA0MCUiIHdoaWxlIHRoZSBzdG9yZSBoZWxkIHZvbCAyMCBhbmQgY2Mgb24uIFRoZQovLyBhcHAncyBvd24gcmVkcmF3IG9mIHRoZSBzYW1lIGxpbmUgc2F5cyAiQ0Mgb24gLSB2b2wgMjAlIiwgc28gdGhlIHdvcmRzIHdlcmUgcmlnaHQgYW5kIHRoZSBsaW5lIHdhcyBzdGFsZTogbm90aGluZwovLyByZWRyZXcgaXQgd2hlbiB0aGUgbWVtb3J5IGNoYW5nZWQsIG9ubHkgYSB2aWRlbyBsb2FkIG9yIGEgbGFuZ3VhZ2Ugc3dpdGNoIGRpZC4KLy8KLy8gVGhlIGd1YXJkIGNoYW5nZXMgdGhlIHJlbWVtYmVyZWQgdmFsdWVzIHRocm91Z2ggdGhlIGFwcCdzIG93biBjb250cm9scyAodGhlIHZvbHVtZSBzbGlkZXIsIHRoZSBDQyBjaGlwKSBhbmQgcmVhZHMKLy8gdGhlIGxpbmUgZWFjaCB0aW1lLCB0aGVuIHJlbG9hZHMgYW5kIGNoZWNrcyB0aGUgbGluZSBzdGlsbCBuYW1lcyB3aGF0IHRoZSBzdG9yZSBob2xkcy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IGh0dHAgPSByZXF1aXJlKCdub2RlOmh0dHAnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKY29uc3QgeyBjaHJvbWl1bSB9ID0gKCgpID0+IHsKICBjb25zdCB0cmllcyA9IFtwcm9jZXNzLmVudi5WUF9QTEFZV1JJR0hULCAncGxheXdyaWdodCcsICcvdG1wL2dhdGVkZXBzL25vZGVfbW9kdWxlcy9wbGF5d3JpZ2h0JywgJy90bXAvdmJyLWZhc3Qvbm9kZV9tb2R1bGVzL3BsYXl3cmlnaHQnXS5maWx0ZXIoQm9vbGVhbik7CiAgZm9yIChjb25zdCB0IG9mIHRyaWVzKSB7IHRyeSB7IHJldHVybiByZXF1aXJlKHQpOyB9IGNhdGNoIChlKSB7fSB9CiAgdGhyb3cgbmV3IEVycm9yKCdwbGF5d3JpZ2h0IG5vdCBmb3VuZCAtIHNldCBWUF9QTEFZV1JJR0hUIHRvIHRoZSBwbGF5d3JpZ2h0IHBhY2thZ2UgdGhpcyBib3ggaGFzJyk7Cn0pKCk7CmNvbnN0IHJvb3QgPSBwcm9jZXNzLmVudi5WUF9ST09UIHx8IHBhdGgucmVzb2x2ZShfX2Rpcm5hbWUsICcuLicpOwpjb25zdCBWSUQgPSAnZFF3NHc5V2dYY1EnOwoKKGFzeW5jICgpID0+IHsKICBjb25zdCBzcnYgPSBodHRwLmNyZWF0ZVNlcnZlcigocSwgcikgPT4gewogICAgdHJ5IHsKICAgICAgY29uc3QgZiA9IHBhdGguam9pbihyb290LCBuZXcgVVJMKHEudXJsLCAnaHR0cDovL2xvY2FsJykucGF0aG5hbWUucmVwbGFjZSgvXlwvLywgJycpIHx8ICdpbmRleC5odG1sJyk7CiAgICAgIHIuc2V0SGVhZGVyKCdDb250ZW50LVR5cGUnLCBmLmVuZHNXaXRoKCcuaHRtbCcpID8gJ3RleHQvaHRtbCcgOiBmLmVuZHNXaXRoKCcuanMnKSA/ICdhcHBsaWNhdGlvbi9qYXZhc2NyaXB0JyA6ICdhcHBsaWNhdGlvbi9vY3RldC1zdHJlYW0nKTsKICAgICAgci5lbmQoZnMucmVhZEZpbGVTeW5jKGYpKTsKICAgIH0gY2F0Y2ggKGUpIHsgci53cml0ZUhlYWQoNDA0KTsgci5lbmQoKTsgfQogIH0pOwogIGNvbnN0IG9yaWdpbiA9IGF3YWl0IG5ldyBQcm9taXNlKChyZXMsIHJlaikgPT4geyBzcnYub25jZSgnZXJyb3InLCByZWopOyBzcnYubGlzdGVuKDAsICcxMjcuMC4wLjEnLCAoKSA9PiByZXMoJ2h0dHA6Ly8xMjcuMC4wLjE6JyArIHNydi5hZGRyZXNzKCkucG9ydCkpOyB9KTsKICBjb25zdCBiciA9IGF3YWl0IGNocm9taXVtLmxhdW5jaCh7IGV4ZWN1dGFibGVQYXRoOiAnL3Vzci9iaW4vZ29vZ2xlLWNocm9tZScsIGhlYWRsZXNzOiB0cnVlLCBhcmdzOiBbJy0tbm8tc2FuZGJveCcsICctLWRpc2FibGUtZ3B1JywgJy0tZGlzYWJsZS1kZXYtc2htLXVzYWdlJ10gfSk7CiAgdHJ5IHsKICAgIGNvbnN0IGN0eCA9IGF3YWl0IGJyLm5ld0NvbnRleHQoeyB2aWV3cG9ydDogeyB3aWR0aDogMTI4MCwgaGVpZ2h0OiAxNDAwIH0sIHNlcnZpY2VXb3JrZXJzOiAnYmxvY2snIH0pOwogICAgYXdhaXQgY3R4LnJvdXRlKCcqKi8qJywgKHIpID0+IHIucmVxdWVzdCgpLnVybCgpLnN0YXJ0c1dpdGgob3JpZ2luKSA/IHIuY29udGludWUoKSA6IHIuYWJvcnQoKSk7CiAgICBjb25zdCBwID0gYXdhaXQgY3R4Lm5ld1BhZ2UoKTsgcC5zZXREZWZhdWx0VGltZW91dCgzMDAwMCk7CgogICAgY29uc3Qgb3BlbiA9IGFzeW5jICgpID0+IHsKICAgICAgYXdhaXQgcC5nb3RvKG9yaWdpbiArICcvJywgeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICAgICAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7IHNlc3Npb25TdG9yYWdlLmNsZWFyKCk7IGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJlZnMudjEnLCBKU09OLnN0cmluZ2lmeSh7IHZvbHVtZTogODAsIHB2Vm9sOiB0cnVlLCBjYzogZmFsc2UgfSkpOwogICAgICB9KTsKICAgICAgYXdhaXQgcC5nb3RvKG9yaWdpbiArICcvP3Y9JyArICdkUXc0dzlXZ1hjUScgKyAnJmc9JyArIERhdGUubm93KCksIHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDkwMDAwIH0pOwogICAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDEyMDApOwogICAgfTsKICAgIGNvbnN0IGxpbmUgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IHsKICAgICAgY29uc3QgZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2bWVtTm90ZScpOwogICAgICByZXR1cm4gZSA/IHsgaGlkZGVuOiBlLmhpZGRlbiwgdGV4dDogKGUudGV4dENvbnRlbnQgfHwgJycpLnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKSB9IDogbnVsbDsKICAgIH0pOwogICAgY29uc3Qgd2FpdExpbmUgPSAocmUpID0+IHAud2FpdEZvckZ1bmN0aW9uKChzcmMpID0+IHsKICAgICAgY29uc3QgZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2bWVtTm90ZScpOwogICAgICByZXR1cm4gISFlICYmICFlLmhpZGRlbiAmJiBuZXcgUmVnRXhwKHNyYykudGVzdCgoZS50ZXh0Q29udGVudCB8fCAnJykucmVwbGFjZSgvXHMrL2csICcgJykpOwogICAgfSwgcmUuc291cmNlLCB7IHRpbWVvdXQ6IDkwMDAgfSkudGhlbigoKSA9PiB0cnVlKS5jYXRjaCgoKSA9PiBmYWxzZSk7CiAgICBjb25zdCBkcmFnID0gYXN5bmMgKHYpID0+IHsKICAgICAgYXdhaXQgcC5ldmFsdWF0ZSgodikgPT4geyBjb25zdCBzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZvbCcpOyBzLnZhbHVlID0gU3RyaW5nKHYpOyBzLmRpc3BhdGNoRXZlbnQobmV3IEV2ZW50KCdpbnB1dCcsIHsgYnViYmxlczogdHJ1ZSB9KSk7IH0sIHYpOwogICAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDUwMCk7CiAgICB9OwogICAgY29uc3Qgc3RvcmUgPSAoKSA9PiBwLmV2YWx1YXRlKChpZCkgPT4gewogICAgICBjb25zdCBtID0gSlNPTi5wYXJzZShsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtdm1lbS52MScpIHx8ICd7fScpOwogICAgICByZXR1cm4gbVtpZF0gfHwgbnVsbDsKICAgIH0sIFZJRCk7CgogICAgYXdhaXQgb3BlbigpOwogICAgYXNzZXJ0LmRlZXBFcXVhbChhd2FpdCBsaW5lKCksIHsgaGlkZGVuOiB0cnVlLCB0ZXh0OiAnJyB9LCAnbm90aGluZyBpcyByZW1lbWJlcmVkIHlldCwgc28gdGhlIGxpbmUgaXMgc2lsZW50Jyk7CgogICAgLy8gMS4gdGhlIHZvbHVtZSB0aGUgcGVyc29uIHBpY2tzIGlzIHJlbWVtYmVyZWQgZm9yIHRoaXMgdmlkZW8sIGFuZCB0aGUgbGluZSBzYXlzIHNvIGF0IG9uY2UKICAgIGF3YWl0IGRyYWcoNDApOwogICAgYXNzZXJ0LmVxdWFsKChhd2FpdCBzdG9yZSgpIHx8IHt9KS52b2wsIDQwLCAndGhlIHZvbHVtZSBpcyB3cml0dGVuIHRvIHRoZSB2aWRlb1wncyBtZW1vcnknKTsKICAgIGFzc2VydC5vayhhd2FpdCB3YWl0TGluZSgvdm9sIDQwJS8pLCAndGhlIGxpbmUgbmFtZXMgdGhlIHJlbWVtYmVyZWQgdm9sdW1lOiAnICsgSlNPTi5zdHJpbmdpZnkoYXdhaXQgbGluZSgpKSk7CgogICAgLy8gMi4gYSBzZWNvbmQgY2hhbmdlIG9uIGEgbGluZSB0aGF0IGlzIGFscmVhZHkgc2hvd2luZyBhIHZhbHVlCiAgICBhd2FpdCBkcmFnKDIwKTsKICAgIGFzc2VydC5lcXVhbCgoYXdhaXQgc3RvcmUoKSB8fCB7fSkudm9sLCAyMCwgJ3RoZSBzZWNvbmQgdm9sdW1lIGlzIHdyaXR0ZW4nKTsKICAgIGFzc2VydC5vayhhd2FpdCB3YWl0TGluZSgvdm9sIDIwJS8pLCAndGhlIGxpbmUgZm9sbG93cyB0aGUgc2Vjb25kIGNoYW5nZTogJyArIEpTT04uc3RyaW5naWZ5KGF3YWl0IGxpbmUoKSkpOwoKICAgIC8vIDMuIENDIGpvaW5zIHRoZSBzYW1lIGxpbmUsIG9uIGFuZCBvZmYKICAgIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NjQnRuJykuY2xpY2soKSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDUwMCk7CiAgICBhc3NlcnQuZXF1YWwoKGF3YWl0IHN0b3JlKCkgfHwge30pLmNjLCB0cnVlLCAnQ0MgaXMgcmVtZW1iZXJlZCBmb3IgdGhpcyB2aWRlbycpOwogICAgYXNzZXJ0Lm9rKGF3YWl0IHdhaXRMaW5lKC9DQyBvbi8pLCAndGhlIGxpbmUgc2F5cyBDQyBvbjogJyArIEpTT04uc3RyaW5naWZ5KGF3YWl0IGxpbmUoKSkpOwogICAgYXNzZXJ0Lm1hdGNoKChhd2FpdCBsaW5lKCkpLnRleHQsIC92b2wgMjAlLywgJ2FuZCBrZWVwcyB0aGUgdm9sdW1lIGl0IGFscmVhZHkgbmFtZWQnKTsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NjQnRuJykuY2xpY2soKSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDUwMCk7CiAgICBhc3NlcnQuZXF1YWwoKGF3YWl0IHN0b3JlKCkgfHwge30pLmNjLCBmYWxzZSwgJ0NDIG9mZiBpcyByZW1lbWJlcmVkIHRvbycpOwogICAgY29uc3Qgb2ZmID0gYXdhaXQgbGluZSgpOwogICAgYXNzZXJ0Lm9rKCEvQ0Mgb24vLnRlc3Qob2ZmLnRleHQpICYmIC92b2wgMjAlLy50ZXN0KG9mZi50ZXh0KSwgJ0NDIG9mZiBsZWF2ZXMgdGhlIGxpbmUgbmFtaW5nIG9ubHkgdGhlIHZvbHVtZTogJyArIEpTT04uc3RyaW5naWZ5KG9mZikpOwoKICAgIC8vIDQuIGFmdGVyIGEgcmVsb2FkIHRoZSBsaW5lIHN0aWxsIG5hbWVzIHdoYXQgdGhlIHN0b3JlIGhvbGRzCiAgICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogOTAwMDAgfSk7CiAgICBhc3NlcnQub2soYXdhaXQgd2FpdExpbmUoL3ZvbCAyMCUvKSwgJ2FmdGVyIHRoZSByZWxvYWQgdGhlIGxpbmUgbmFtZXMgdGhlIHJlbWVtYmVyZWQgdm9sdW1lOiAnICsgSlNPTi5zdHJpbmdpZnkoYXdhaXQgbGluZSgpKSk7CiAgICBjb25zdCBhZnRlciA9IGF3YWl0IGxpbmUoKTsKICAgIGFzc2VydC5vayghL0NDIG9uLy50ZXN0KGFmdGVyLnRleHQpLCAnYW5kIG5vdCB0aGUgQ0MgaXQgbm8gbG9uZ2VyIGhvbGRzOiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIpKTsKICAgIGNvbnNvbGUubG9nKCdvayAtIGxpbmUgJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyLnRleHQpKTsKICB9IGZpbmFsbHkgeyBhd2FpdCBici5jbG9zZSgpOyBzcnYuY2xvc2UoKTsgfQp9KSgpLmNhdGNoKChlKSA9PiB7IGNvbnNvbGUuZXJyb3IoJ0ZBSUwgJyArIGUubWVzc2FnZSk7IHByb2Nlc3MuZXhpdCgxKTsgfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14753-the-remembered-line-follows-a-live-change.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14753-the-remembered-line-follows-a-live-change.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
<script src="app-1.7884f32611.js"></script>
app-1.7884f32611.js 7884f32611
var CACHE = "vp-shell-v32";
| [queue.md](lane-notes/queue.md) | 29 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
"""
