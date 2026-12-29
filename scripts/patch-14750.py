# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html ec2ea6d669d839238514914417322b5cf5a9d0eef143514d8d497c2b81ec26a6 e63d7df43d55aaa67b012be0c2e4f9bc9bb7aeb55a7fa1502d7ab4971dadebdd"
HUNKS_0 = "index.html 1 679"
WHOLEFILE_1 = "app-1.0661d62c71.js absent afc61f4b6da35bf2149d979a16eb2845055c7d7443d179eef2fa8a8a15d24b83"
WHOLEFILE_2 = "scripts/bundles.manifest 1242832601b16537a8f46262ddcbfa0e3c0dd1400f7b9aef61d3d07ef6b5a306 17c74211c8e36f1607323f8591b2b94ece4bc275f85d9110f0489302a74c542a"
BASEFILE_3 = "docs/lane-notes/w4.md 9ffd72d9b00988aeb71167b6bf9c6cd3b789e3a856837c9f47072ff237518fa4"
HUNKS_3 = "docs/lane-notes/w4.md 1 2980"
WHOLEFILE_4 = "docs/lane-notes.md e384b6e0208a3afa4b720723eab294215823d6f5df9bff7782a6962be65d469c 9db5876bd1f94338846694532650672b0f6b9d7b6bc928a000d655c9bab0be97"
HUNKS_4 = "docs/lane-notes.md 1 1878"
WHOLEFILE_5 = "tests/round14750-the-row-marks-watched-the-moment-it-ends.browser.cjs absent 1e7c1c808a45609ff14b2a7ffca1ee0f611ee1edd882f02220e1fadbdab5147d"
WHOLEFILE_6 = "app-1.411c31cd0a.js 5222f01c123198e7b2a435e689f2b2e4090d7c35cb885bd8a746d898a29b313e absent"
DECLARATIONS_ONLY_6 = "app-1.411c31cd0a.js"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 058e4db773..71a2546b3e 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.411c31cd0a.js"></script>
+<script src="app-1.0661d62c71.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/w4.md b/docs/lane-notes/w4.md
index cbb5d8afb1..9cf1d51753 100644
--- a/docs/lane-notes/w4.md
+++ b/docs/lane-notes/w4.md
@@ -1780,3 +1780,31 @@ position has reached the finish point, read live rather than from the snapshot.
 tests/round14727-the-row-you-finished-shows-the-watched-mark.browser.cjs seeds three rows - half watched, at the
 finish point, and flagged done - and then finishes one through the fake player and reads its row in the same breath.
 Run it red first: "a row at the finish point is marked watched" and "the row you just finished is marked watched at once".
+
+## Round 14750 (w4): the row marks itself watched the moment the video ends
+A finished video was written `done` by the resume save, and that save runs on the five second tick - so the row that
+says "✓ Watched" on a reload said nothing for up to five seconds after the video ended, on a row the person is looking
+at. Measured on the fake player: at the end, +1 s and +3 s the history row still read `t:34, dur:60` with no mark, and
+only by +6 s did it read `t:0, dur:60, done:true` with the badge on both rows.
+
+The ended event now marks the row itself: where the player reports the end and the app is not about to loop, repeat,
+play an A-B section again or pause on the sleep timer, it saves the finished row at that moment. The row parks its
+position at 0 and the resume record is cleared, exactly as the tick did before - the same write, one tick earlier.
+
+tests/round14750-the-row-marks-watched-the-moment-it-ends.browser.cjs plays a video to the middle, ends it through the
+fake player, and reads the store and both rows one second later, then again after the tick at six seconds. Run it red
+first: "the row is written done one second after the end" is what the old code fails.
+
+## The position seam, measured (reference)
+Five questions about where a position is kept, all answered on the fake player at 390px:
+
+- Save cadence: every 5 s. `saveResume()` returns early while `now - lastResumeSave < 5000` unless it is forced, and
+  nothing is written below `curTime >= 5`. Measured: stored t went 30 -> 35 on the first tick after the position moved.
+- Seek: honoured. A keyboard seek moved the stored position 35 -> 40 on the next save, the same path as playback.
+- Two tabs: last writer wins on a shared store. Both tabs read 49 for the same video; a paused background tab can
+  overwrite a fresher position, and nothing merges the two.
+- No 99% cap. The position is `Math.floor(curTime)`. The only percent clamps in the app are in the watch map and the
+  clip recorder, which are different features.
+- The resume chip is history-only by design: the queue row never shows it. The cutoff is the app s finished rule,
+  `vpFinishAt(dur)` (55 for a 60 s video, 595 for 600 s), not a percentage: a row at 54/60 still reads "· Resume 0:54",
+  a row at 59/60 drops the chip, flips to "✓ Watched", and its resume record is cleared on load.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 8450bf33b6..8392cc50a1 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -29,7 +29,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w6.md](lane-notes/w6.md) | 43 | One section from the hang lane. |
 | [w8.md](lane-notes/w8.md) | 8 | Fetching main in this box, and measuring a surface after it has stopped moving. |
 | [round-88xx-89xx.md](lane-notes/round-88xx-89xx.md) | 2 | The core playback lane: the controls, seeking, media loading, and the length reader every surface asks. Rounds whose branches named no lane. |
-| [w4.md](lane-notes/w4.md) | 68 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
+| [w4.md](lane-notes/w4.md) | 70 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 186 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 113 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
 | [w11.md](lane-notes/w11.md) | 208 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
F2 = base64.b64decode(r'''YXBwLTEuMDY2MWQ2MmM3MS5qcyAwNjYxZDYyYzcxCmFwcC0yLjJmNmM3NTBiNzYuanMgMmY2Yzc1MGI3NgphcHAtMy40Y2E3ZjM1N2QyLmpzIDRjYTdmMzU3ZDIKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''Ly8gR3VhcmQ6IGEgdmlkZW8gdGhhdCBqdXN0IGVuZGVkIG1hcmtzIGl0cyByb3cgd2F0Y2hlZCBhdCBvbmNlLCBhbmQgdGhlIG1hcmsgaXMgd3JpdHRlbiBvbmNlLgovLyBSdW4gd2l0aDogbm9kZSB0ZXN0cy9yb3VuZDE0NzUwLXRoZS1yb3ctbWFya3Mtd2F0Y2hlZC10aGUtbW9tZW50LWl0LWVuZHMuYnJvd3Nlci5janMKLy8gR1VBUkQtQlVER0VUIDE1MApjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgZmFrZSA9IHJlcXVpcmUoJy4vZmFrZS1wbGF5ZXItaWZyYW1lLmNqcycpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCB9KSA9PiB7CiAgY29uc3Qgb3JpZ2luID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiBsb2NhdGlvbi5vcmlnaW4pOwogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgYXdhaXQgZmFrZS5pbnN0YWxsKHApOwogIGNvbnN0IEEgPSAnZWVlZWVlZWVlZTEnOwogIGNvbnN0IGxpYiA9IHsgZmF2czogW10sIHF1ZXVlOiBbeyBpZDogQSwgdGl0bGU6ICdFbmRzJyB9XSwgaGlzdDogW10sIGxhdGVyOiBbXSwgcGxheWxpc3RzOiBbXSB9OwogIGNvbnN0IHN0YXRlID0gKCkgPT4gcC5ldmFsdWF0ZSgoaWQpID0+IHsKICAgIGxldCBsID0ge307IHRyeSB7IGwgPSBKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1saWJyYXJ5LnYxJykgfHwgJ3t9Jyk7IH0gY2F0Y2ggKGUpIHt9CiAgICBjb25zdCByb3dzID0gKGwuaGlzdCB8fCBbXSkuZmlsdGVyKCh4KSA9PiB4LmlkID09PSBpZCk7CiAgICBjb25zdCBoID0gcm93c1swXSB8fCBudWxsOwogICAgY29uc3QgcSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNxdWV1ZUxpc3QgbGkubGliLWl0ZW1bZGF0YS12aWQ9IicgKyBpZCArICciXScpOwogICAgY29uc3QgZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdoaXN0TGlzdCcpOwogICAgaWYgKGQgJiYgZC5jbG9zZXN0KCdkZXRhaWxzJykpIGQuY2xvc2VzdCgnZGV0YWlscycpLm9wZW4gPSB0cnVlOwogICAgY29uc3QgaHIgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjaGlzdExpc3QgbGkubGliLWl0ZW1bZGF0YS12aWQ9IicgKyBpZCArICciXScpOwogICAgY29uc3QgYmFkZ2UgPSAoZWwpID0+IHsgaWYgKCFlbCkgcmV0dXJuIG51bGw7IGNvbnN0IGIgPSBlbC5xdWVyeVNlbGVjdG9yKCcud2F0Y2hlZC1iYWRnZScpOyByZXR1cm4gYiA/IGIudGV4dENvbnRlbnQucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpIDogJyc7IH07CiAgICByZXR1cm4geyByb3dzOiByb3dzLmxlbmd0aCwgZG9uZTogaCA/IGguZG9uZSA9PT0gdHJ1ZSA6IGZhbHNlLCB0OiBoID8gaC50IDogbnVsbCwgZHVyOiBoID8gaC5kdXIgOiBudWxsLAogICAgICAgICAgICAgcXVldWVCYWRnZTogYmFkZ2UocSksIGhpc3RCYWRnZTogYmFkZ2UoaHIpLAogICAgICAgICAgICAgcmVzdW1lOiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtcmVzdW1lLnYxJykgfTsKICB9LCBBKTsKCiAgYXdhaXQgcC5nb3RvKG9yaWdpbiArICcvP2NiPWViMScsIHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcsIHRpbWVvdXQ6IDYwMDAwIH0pOwogIGF3YWl0IHAuZXZhbHVhdGUoKHMpID0+IHsgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnLCBKU09OLnN0cmluZ2lmeShzKSk7IGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1zdGF0cy52MScsIEpTT04uc3RyaW5naWZ5KHsgdG90YWw6IDEgfSkpOyBsb2NhbFN0b3JhZ2UucmVtb3ZlSXRlbSgndnAtcmVzdW1lLnYxJyk7IH0sIGxpYik7CiAgYXdhaXQgcC5nb3RvKG9yaWdpbiArICcvP2NiPWViMicsIHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcsIHRpbWVvdXQ6IDYwMDAwIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTUwMCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoaWQpID0+IHsgY29uc3QgYiA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNxdWV1ZUxpc3QgbGkubGliLWl0ZW1bZGF0YS12aWQ9IicgKyBpZCArICciXSAubGliLW9wZW4nKTsgaWYgKGIpIGIuY2xpY2soKTsgfSwgQSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICBhd2FpdCBmYWtlLnNldFRpbWUocCwgMzApOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNTAwMCk7CgogIC8vIGJlZm9yZSB0aGUgZW5kOiBub3RoaW5nIGlzIG1hcmtlZCwgdGhlIHJvdyBpcyBzdGlsbCBhIGhhbGYtd2F0Y2hlZCByb3cKICBjb25zdCBiZWZvcmUgPSBhd2FpdCBzdGF0ZSgpOwogIGFzc2VydC5lcXVhbChiZWZvcmUuZG9uZSwgZmFsc2UsICdhIGhhbGYtd2F0Y2hlZCByb3cgaXMgbm90IGRvbmU6ICcgKyBKU09OLnN0cmluZ2lmeShiZWZvcmUpKTsKICBhc3NlcnQuZXF1YWwoYmVmb3JlLnF1ZXVlQmFkZ2UsICcnLCAnYSBoYWxmLXdhdGNoZWQgcm93IGNhcnJpZXMgbm8gV2F0Y2hlZCBtYXJrOiAnICsgSlNPTi5zdHJpbmdpZnkoYmVmb3JlKSk7CgogIGNvbnN0IGYgPSBhd2FpdCBmYWtlLnBsYXllckZyYW1lKHApOwogIGF3YWl0IGYuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9fZmFrZUZpbmlzaCgpKTsKCiAgLy8gb25lIHNlY29uZCBhZnRlciB0aGUgZW5kIHRoZSByb3cgYWxyZWFkeSBzYXlzIHdhdGNoZWQgLSB0aGlzIGlzIHRoZSBhc3NlcnRpb24gdGhlIG9sZCBjb2RlIGZhaWxzCiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMDAwKTsKICBjb25zdCBhdDEgPSBhd2FpdCBzdGF0ZSgpOwogIGFzc2VydC5lcXVhbChhdDEuZG9uZSwgdHJ1ZSwgJ3RoZSByb3cgaXMgd3JpdHRlbiBkb25lIG9uZSBzZWNvbmQgYWZ0ZXIgdGhlIGVuZDogJyArIEpTT04uc3RyaW5naWZ5KGF0MSkpOwogIGFzc2VydC5vaygvV2F0Y2hlZC8udGVzdChhdDEucXVldWVCYWRnZSB8fCAnJyksICd0aGUgcXVldWUgcm93IHNheXMgV2F0Y2hlZCBvbmUgc2Vjb25kIGFmdGVyIHRoZSBlbmQ6ICcgKyBKU09OLnN0cmluZ2lmeShhdDEpKTsKICBhc3NlcnQub2soL1dhdGNoZWQvLnRlc3QoYXQxLmhpc3RCYWRnZSB8fCAnJyksICd0aGUgaGlzdG9yeSByb3cgc2F5cyBXYXRjaGVkIG9uZSBzZWNvbmQgYWZ0ZXIgdGhlIGVuZDogJyArIEpTT04uc3RyaW5naWZ5KGF0MSkpOwogIGFzc2VydC5lcXVhbChhdDEudCwgMCwgJ2EgZmluaXNoZWQgcm93IHBhcmtzIGl0cyBwb3NpdGlvbiBhdCAwOiAnICsgSlNPTi5zdHJpbmdpZnkoYXQxKSk7CiAgYXNzZXJ0LmVxdWFsKGF0MS5yb3dzLCAxLCAndGhlIGVuZCB3cml0ZXMgb25lIGhpc3Rvcnkgcm93LCBub3QgdHdvOiAnICsgSlNPTi5zdHJpbmdpZnkoYXQxKSk7CgogIC8vIHNpeCBzZWNvbmRzIGxhdGVyIHRoZSBuZXh0IHNhdmUgdGljayBoYXMgcnVuOiBzYW1lIHN0YXRlLCBzdGlsbCBvbmUgcm93LCBubyBzZWNvbmQgd3JpdGUKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDUwMDApOwogIGNvbnN0IGF0NiA9IGF3YWl0IHN0YXRlKCk7CiAgYXNzZXJ0LmRlZXBFcXVhbCh7IHJvd3M6IGF0Ni5yb3dzLCBkb25lOiBhdDYuZG9uZSwgdDogYXQ2LnQsIGR1cjogYXQ2LmR1ciwgcXVldWVCYWRnZTogYXQ2LnF1ZXVlQmFkZ2UsIGhpc3RCYWRnZTogYXQ2Lmhpc3RCYWRnZSB9LAogICAgeyByb3dzOiBhdDEucm93cywgZG9uZTogYXQxLmRvbmUsIHQ6IGF0MS50LCBkdXI6IGF0MS5kdXIsIHF1ZXVlQmFkZ2U6IGF0MS5xdWV1ZUJhZGdlLCBoaXN0QmFkZ2U6IGF0MS5oaXN0QmFkZ2UgfSwKICAgICd0aGUgc2F2ZSB0aWNrIGFmdGVyIHRoZSBlbmQgY2hhbmdlcyBub3RoaW5nOiAnICsgSlNPTi5zdHJpbmdpZnkoeyBhdDEsIGF0NiB9KSk7CgogIGNvbnNvbGUubG9nKCdvayAtIHRoZSByb3cgbWFya3Mgd2F0Y2hlZCBhdCB0aGUgZW5kIGFuZCBzdGF5cyB0aGF0IHdheTogJyArIEpTT04uc3RyaW5naWZ5KHsgYXQxOiBhdDEucXVldWVCYWRnZSwgYXQ2OiBhdDYucXVldWVCYWRnZSwgcm93czogYXQ2LnJvd3MsIHQ6IGF0Ni50IH0pKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14750-the-row-marks-watched-the-moment-it-ends.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14750-the-row-marks-watched-the-moment-it-ends.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
<script src="app-1.411c31cd0a.js"></script>
app-1.411c31cd0a.js 411c31cd0a
| [w4.md](lane-notes/w4.md) | 68 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
"""
