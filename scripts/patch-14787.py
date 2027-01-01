# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 380be1a9f50f2ad360779da86b5a71abf39008ec859124464d8658134a93ea07 a0044ab68065ac96244a1a99096b78954ed2cfe5669f079a30a3951b681546ec"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.6ff3e76697.js absent d857f122562d8cc3032fa16e523bf911d6a4124b0e72ece819166dd0904264d1"
WHOLEFILE_2 = "scripts/bundles.manifest 12bdb4e750e8b0d7b9c37e6794743df34e59a59ec879bfeeb3c8068888e5d9b6 c60e8621fda9bcdbe0f4cc2593ab07783013feccdd47f32f8826ed1a9ef4e674"
WHOLEFILE_3 = "tests/round14787-an-exported-m3u-is-named-as-a-playlist-by-the-backup-chips.browser.cjs absent 62bb2356c56c244d8a6c784f16b12d58131e1dc8356931a286ff42da8ec86b07"
BASEFILE_4 = "docs/lane-notes/w16.md 270f0a5d4b118a0d2427692bdc97a1f3f7ac6767635f1b4ea388cf3fd42ff864"
HUNKS_4 = "docs/lane-notes/w16.md 1 1647"
WHOLEFILE_5 = "docs/lane-notes.md 18fbfbc667de1d84f5d3c68b9d5413d3f948d6d706b4abb642905773ebb342f8 20d1e8efed118deb96dccd3eff437b49ed619ea56e999d715488531381a07d9d"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md 343df39c8e75cc2a06437f987522bc8b47cd3dc92283e6b6e8d91c7cf8e32878"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index fe815d40d..e824da4c1 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.7584b2268f.js"></script>
+<script src="app-1.6ff3e76697.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index a9d272519..11bdc0e40 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -2106,3 +2106,18 @@ because the copy path and the card call that summary directly.
 The guard holds three things: a backup-shaped file over 10 MB gets the size sentence and no positive summary; a small
 valid backup still gets its normal summary, unchanged; and after a good file, a bad one replaces the summary rather than
 leaving the old line on screen - the oversized file and a wrong-extension file both.
+
+## An .m3u this app exported is named as a playlist by both backup chips
+
+This app exports a playlist as an .m3u (round 282) for VLC, Kodi and YouTube Music importers, and reads one back through
+Import playlist (round 284). Dropping that same file on Import backup, or on Check a backup beside it, answered "That
+file could not be read. Use a backup file made by this app." - a sentence about a file this app made, telling the person
+it did not come from here. Round 8246 already taught Import backup to name the playlist chip for a JSON playlist, but an
+.m3u never reached that check because it is not JSON.
+
+Both chips now name the playlist chip for an .m3u too, with the sentence that is already in the app in all three
+languages, and the file is recognised before it is parsed as a backup. A JSON playlist keeps round 8246's answer, and a
+real backup still reads as a backup.
+
+The guard holds all four: an .m3u on Import backup and on Check a backup names the playlist chip and does not blame the
+file; a JSON playlist still names it; a real backup never does.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index e40a31dc8..a02f3391a 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -43,7 +43,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 64 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 114 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 115 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 28 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuNmZmM2U3NjY5Ny5qcyA2ZmYzZTc2Njk3CmFwcC0yLjJmNmM3NTBiNzYuanMgMmY2Yzc1MGI3NgphcHAtMy4wODYwYjQyMGI3LmpzIDA4NjBiNDIwYjcKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhpcyBhcHAgZXhwb3J0cyBhIHBsYXlsaXN0IGFzIGFuIC5tM3UgKHJvdW5kIDI4MikgYW5kIHJlYWRzIG9uZSBiYWNrIHRocm91Z2ggSW1wb3J0IHBsYXlsaXN0IChyb3VuZCAyODQpLCBidXQgdGhlIHR3bwovLyBiYWNrdXAgY2hpcHMgYmVzaWRlIGl0IGFuc3dlcmVkIHRoZSBzYW1lIGZpbGUgd2l0aCAiVGhhdCBmaWxlIGNvdWxkIG5vdCBiZSByZWFkLiBVc2UgYSBiYWNrdXAgZmlsZSBtYWRlIGJ5IHRoaXMgYXBwLiIgLQovLyBhIGZpbGUgdGhpcyBhcHAgbWFkZSwgcmVmdXNlZCB3aXRoIGEgc2VudGVuY2UgdGhhdCBzYXlzIGl0IGRpZCBub3QgY29tZSBmcm9tIGhlcmUuIFJvdW5kIDgyNDYgdGF1Z2h0IEltcG9ydCBiYWNrdXAgdG8KLy8gbmFtZSB0aGUgcGxheWxpc3QgY2hpcCBmb3IgYSBKU09OIHBsYXlsaXN0OyBhbiAubTN1IG5ldmVyIHJlYWNoZWQgdGhhdCBjaGVjayBiZWNhdXNlIGl0IGlzIG5vdCBKU09OLiBCb3RoIGNoaXBzIG5vdwovLyBuYW1lIHRoZSBwbGF5bGlzdCBjaGlwIGZvciBhbiAubTN1IHRvbywgd2l0aCB0aGUgc2VudGVuY2UgdGhhdCBpcyBhbHJlYWR5IHRoZXJlLCBhbmQgdGhlIEpTT04gcGxheWxpc3QgYW5kIGEgcmVhbAovLyBiYWNrdXAga2VlcCB0aGVpciBvd24gYW5zd2Vycy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBhd2FpdCBwLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAzOTAsIGhlaWdodDogODQ0IH0pOwogIGF3YWl0IGJvb3QoKTsKCiAgY29uc3QgZmVlZCA9IChpbnB1dElkLCBuYW1lLCB0ZXh0LCBtc2dJZCkgPT4gcC5ldmFsdWF0ZShhc3luYyAoW2lkLCBubSwgdHgsIG1pZF0pID0+IHsKICAgIGNvbnN0IGlucCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKTsKICAgIGNvbnN0IG1zZyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKG1pZCk7CiAgICBpZiAoIWlucCB8fCAhbXNnKSByZXR1cm4geyBlcnI6ICdtaXNzaW5nICMnICsgaWQgKyAnIG9yICMnICsgbWlkIH07CiAgICBjb25zdCBiZWZvcmUgPSBtc2cudGV4dENvbnRlbnQ7CiAgICBjb25zdCBkdCA9IG5ldyBEYXRhVHJhbnNmZXIoKTsKICAgIGR0Lml0ZW1zLmFkZChuZXcgRmlsZShbdHhdLCBubSwgeyB0eXBlOiAndGV4dC9wbGFpbicgfSkpOwogICAgaW5wLmZpbGVzID0gZHQuZmlsZXM7CiAgICBpbnAuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ2NoYW5nZScsIHsgYnViYmxlczogdHJ1ZSB9KSk7CiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDEyMDsgaSsrKSB7CiAgICAgIGlmIChtc2cudGV4dENvbnRlbnQgIT09IGJlZm9yZSkgYnJlYWs7CiAgICAgIGF3YWl0IG5ldyBQcm9taXNlKChyKSA9PiBzZXRUaW1lb3V0KHIsIDEwMCkpOwogICAgfQogICAgcmV0dXJuIHsgdGV4dDogU3RyaW5nKG1zZy50ZXh0Q29udGVudCB8fCAnJykucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpIH07CiAgfSwgW2lucHV0SWQsIG5hbWUsIHRleHQsIG1zZ0lkXSk7CgogIGNvbnN0IE0zVSA9ICcjRVhUTTNVXG4jUExBWUxJU1Q6TW9ybmluZ1xuI0VYVElORjoyMTAsRmlyc3Qgc29uZ1xuaHR0cHM6Ly93d3cueW91dHViZS5jb20vd2F0Y2g/dj1hYWFhYWFhYWFhYVxuI0VYVElORjoxODAsU2Vjb25kIHNvbmdcbmh0dHBzOi8veW91dHUuYmUvYmJiYmJiYmJiYmJcbic7CiAgY29uc3QgUExKU09OID0gSlNPTi5zdHJpbmdpZnkoeyB0eXBlOiAncGxheWxpc3QnLCBhcHA6ICdoZC12aWRlby1wbGF5ZXInLCBuYW1lOiAnTW9ybmluZycsIGl0ZW1zOiBbeyBpZDogJ2ExJywgdGl0bGU6ICdBIG9uZScsIHVybDogJ2h0dHBzOi8vZXhhbXBsZS50ZXN0L2ExJyB9XSB9KTsKICBjb25zdCBCQUNLVVAgPSBKU09OLnN0cmluZ2lmeSh7IGFwcDogJ2hkLXZpZGVvLXBsYXllcicsIGV4cG9ydGVkQXQ6IDE3NjY4NzUyMDAwMDAsIHF1ZXVlOiBbXSwgZmF2b3VyaXRlczogW10sIGxhdGVyOiBbXSwgcGxheWxpc3RzOiBbXSB9KTsKCiAgLy8gMS4gQW4gLm0zdSBmcm9tIHRoaXMgYXBwLCBkcm9wcGVkIG9uIEltcG9ydCBiYWNrdXA6IGl0IG5hbWVzIHRoZSBwbGF5bGlzdCBjaGlwLCBub3QgIm5vdCBmcm9tIHRoaXMgYXBwIi4KICBjb25zdCBtM3VJbXBvcnQgPSBhd2FpdCBmZWVkKCdsaWJJbXBvcnRGaWxlJywgJ21vcm5pbmcubTN1JywgTTNVLCAnbGliQmFja3VwTXNnJyk7CiAgYXNzZXJ0Lm9rKCFtM3VJbXBvcnQuZXJyLCBtM3VJbXBvcnQuZXJyIHx8ICcnKTsKICBhc3NlcnQub2soL0ltcG9ydCBwbGF5bGlzdC9pLnRlc3QobTN1SW1wb3J0LnRleHQpLCAnSW1wb3J0IGJhY2t1cCBuYW1lcyB0aGUgcGxheWxpc3QgY2hpcCBmb3IgYW4gLm0zdSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShtM3VJbXBvcnQudGV4dCkpOwogIGFzc2VydC5vayghL1VzZSBhIGJhY2t1cCBmaWxlIG1hZGUgYnkgdGhpcyBhcHAvaS50ZXN0KG0zdUltcG9ydC50ZXh0KSwgJ0ltcG9ydCBiYWNrdXAgZG9lcyBub3Qgc2F5IGFuIC5tM3UgZGlkIG5vdCBjb21lIGZyb20gdGhpcyBhcHAsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkobTN1SW1wb3J0LnRleHQpKTsKCiAgLy8gMi4gVGhlIHNhbWUgZmlsZSBvbiBDaGVjayBhIGJhY2t1cCBzYXlzIHRoZSBzYW1lIHRoaW5nLgogIGNvbnN0IG0zdUNoZWNrID0gYXdhaXQgZmVlZCgnbGliQ2hlY2tGaWxlJywgJ21vcm5pbmcubTN1JywgTTNVLCAnbGliQmFja3VwTXNnJyk7CiAgYXNzZXJ0Lm9rKC9JbXBvcnQgcGxheWxpc3QvaS50ZXN0KG0zdUNoZWNrLnRleHQpLCAnQ2hlY2sgYSBiYWNrdXAgbmFtZXMgdGhlIHBsYXlsaXN0IGNoaXAgZm9yIGFuIC5tM3UsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkobTN1Q2hlY2sudGV4dCkpOwogIGFzc2VydC5vayghL1VzZSBhIGJhY2t1cCBmaWxlIG1hZGUgYnkgdGhpcyBhcHAvaS50ZXN0KG0zdUNoZWNrLnRleHQpLCAnQ2hlY2sgYSBiYWNrdXAgZG9lcyBub3QgYmxhbWUgdGhlIGZpbGUsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkobTN1Q2hlY2sudGV4dCkpOwoKICAvLyAzLiBBIEpTT04gcGxheWxpc3Qga2VlcHMgcm91bmQgODI0NidzIGFuc3dlci4KICBjb25zdCBwbEpzb24gPSBhd2FpdCBmZWVkKCdsaWJJbXBvcnRGaWxlJywgJ21vcm5pbmcuanNvbicsIFBMSlNPTiwgJ2xpYkJhY2t1cE1zZycpOwogIGFzc2VydC5vaygvSW1wb3J0IHBsYXlsaXN0L2kudGVzdChwbEpzb24udGV4dCksICdhIEpTT04gcGxheWxpc3Qgc3RpbGwgbmFtZXMgdGhlIHBsYXlsaXN0IGNoaXAsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkocGxKc29uLnRleHQpKTsKCiAgLy8gNC4gQSByZWFsIGJhY2t1cCBpcyBzdGlsbCBhIGJhY2t1cDogbm8gcGxheWxpc3Qgc2VudGVuY2UuCiAgY29uc3QgcmVhbCA9IGF3YWl0IGZlZWQoJ2xpYkltcG9ydEZpbGUnLCAndmlkZW8tcGxheWVyLWJhY2t1cC5qc29uJywgQkFDS1VQLCAnbGliQmFja3VwTXNnJyk7CiAgYXNzZXJ0Lm9rKCEvSW1wb3J0IHBsYXlsaXN0L2kudGVzdChyZWFsLnRleHQpLCAnYSByZWFsIGJhY2t1cCBpcyBub3Qgc2VudCB0byB0aGUgcGxheWxpc3QgY2hpcCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShyZWFsLnRleHQpKTsKCiAgY29uc29sZS5sb2coJ1BBU1MgYW4gLm0zdSB0aGlzIGFwcCBleHBvcnRlZCBpcyBuYW1lZCBhcyBhIHBsYXlsaXN0IGJ5IGJvdGggYmFja3VwIGNoaXBzLCB3aGlsZSBhIEpTT04gcGxheWxpc3QgYW5kIGEgcmVhbCBiYWNrdXAga2VlcCB0aGVpciBvd24gYW5zd2VycycpOwp9KTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14787-an-exported-m3u-is-named-as-a-playlist-by-the-backup-chips.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14787-an-exported-m3u-is-named-as-a-playlist-by-the-backup-chips.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.7584b2268f.js"></script>
app-1.7584b2268f.js 7584b2268f
| [w16.md](lane-notes/w16.md) | 114 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.7584b2268f.js 19ec4aab32efd64312677bfa49094ae1c8aaf617db90c74799d01ac78b0a64c1 absent"
