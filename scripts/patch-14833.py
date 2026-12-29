# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html e88d37c54551cd5cdfe082c557b0ea91e9da80259c5d81440eea085931656db0 bc986e59b7932716a5744c7b369c591d37db5c65ca7f5300c064fb227e87de87"
HUNKS_0 = "index.html 1 679"
WHOLEFILE_1 = "app-1.5c27c22e4d.js absent 7648218252d8f407a1adbf887ac34d41df68cc17ff4d96bd7f9f2837b0dacd91"
WHOLEFILE_2 = "scripts/bundles.manifest ca2de828d408a32b0018636de7fc422db0db5a61edc8d5aa0fd8057fe51b8eed 5e3ee5ee4f1498e8a943d03abd6e8080ed8c78e5b32117a61613d8bd78d04115"
BASEFILE_3 = "docs/lane-notes/w4.md fc05a2896d2b024bfeeb3ed8520551aad73143502109d91856850e934c8c2987"
HUNKS_3 = "docs/lane-notes/w4.md 1 1329"
WHOLEFILE_4 = "docs/lane-notes.md 3b92074c0313b67286b6a891890cdd932f07edd43a14a7e5c00f62331da7d947 42f1ef104e0b5357004cabf86a2736df91ce86da1fcdaa3e6fb5a02c90ed33f1"
HUNKS_4 = "docs/lane-notes.md 1 1878"
WHOLEFILE_5 = "tests/round14833-the-queue-row-leaves-no-chip-alone.browser.cjs absent 2bc27d31a00d2fd12d60fa1d3607ef348e651ad33b5ad2bb9337f742db5591fe"
WHOLEFILE_6 = "app-1.64b543b34a.js 74bbcb37f8d256eb769463a22e24df34431222b60f1776b945039e42d929bae1 absent"
DECLARATIONS_ONLY_6 = "app-1.64b543b34a.js"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 7954d6ee2f..5d09fb15a9 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.64b543b34a.js"></script>
+<script src="app-1.5c27c22e4d.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/w4.md b/docs/lane-notes/w4.md
index 4dad149a45..5935150802 100644
--- a/docs/lane-notes/w4.md
+++ b/docs/lane-notes/w4.md
@@ -1837,3 +1837,15 @@ version was never paid.**
 tests/round14807-the-lane-note-says-which-version-14750-carries.test.cjs and the rewritten
 tests/round14802-the-ledger-says-which-version-14750-carries.test.cjs both read this note. Run them red first on a tree
 without this section.
+
+## Round 14833 (w4): the queue row leaves no chip alone on the narrowest phones
+Measured at 320 and 360 wide, the queue row put its five control chips on two lines as four and one: a single 44px chip
+sat on a line of its own above the drag and move pair, which read as a gap in the row rather than a control. At 390 and
+above all five fit on one line, so only the narrowest phones showed it.
+
+The drag-and-move group now takes only the width its three chips need and keeps to the right of the row, so at 320 and
+360 the fifth chip shares its line with it instead of standing alone. Nothing changes at 390 and wider, where the five
+chips still share one line.
+
+tests/round14833-the-queue-row-leaves-no-chip-alone.browser.cjs measures the row at 320, 360, 390 and 1280 and asks that
+no control line holds a single chip. Run it red first: at 320 the base shows ["chip"], ["q-move"].
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index e85517e67a..fabadc922e 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -29,7 +29,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w6.md](lane-notes/w6.md) | 43 | One section from the hang lane. |
 | [w8.md](lane-notes/w8.md) | 8 | Fetching main in this box, and measuring a surface after it has stopped moving. |
 | [round-88xx-89xx.md](lane-notes/round-88xx-89xx.md) | 2 | The core playback lane: the controls, seeking, media loading, and the length reader every surface asks. Rounds whose branches named no lane. |
-| [w4.md](lane-notes/w4.md) | 72 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
+| [w4.md](lane-notes/w4.md) | 73 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 189 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 113 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
 | [w11.md](lane-notes/w11.md) | 208 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
F2 = base64.b64decode(r'''YXBwLTEuNWMyN2MyMmU0ZC5qcyA1YzI3YzIyZTRkCmFwcC0yLjJmNmM3NTBiNzYuanMgMmY2Yzc1MGI3NgphcHAtMy45M2E5ZTE2YzlmLmpzIDkzYTllMTZjOWYKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''Ly8gR3VhcmQ6IG9uIHRoZSBuYXJyb3dlc3QgcGhvbmVzIHRoZSBxdWV1ZSByb3cncyBjb250cm9scyBmaWxsIHRoZSBsaW5lIGluc3RlYWQgb2YgbGVhdmluZyBvbmUgY2hpcCBhbG9uZS4KLy8gUnVuIHdpdGg6IG5vZGUgdGVzdHMvcm91bmQxNDgzMy10aGUtcXVldWUtcm93LWxlYXZlcy1uby1jaGlwLWFsb25lLmJyb3dzZXIuY2pzCi8vIEdVQVJELUJVREdFVCAxNTAKY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwIH0pID0+IHsKICBjb25zdCBvcmlnaW4gPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IGxvY2F0aW9uLm9yaWdpbik7CiAgY29uc3QgQSA9ICd3d3d3d3d3d3d3MSc7CiAgY29uc3QgbGliID0geyBmYXZzOiBbXSwgcXVldWU6IFt7IGlkOiBBLCB0aXRsZTogJ0EgcmF0aGVyIGxvbmcgdmlkZW8gdGl0bGUgdGhhdCBrZWVwcyBnb2luZyBmb3IgYSB3aGlsZScgfV0sIGhpc3Q6IFtdLCBsYXRlcjogW10sIHBsYXlsaXN0czogW10gfTsKICBjb25zdCBsaW5lcyA9IChpZCkgPT4gcC5ldmFsdWF0ZSgodmlkKSA9PiB7CiAgICBjb25zdCBsaSA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNxdWV1ZUxpc3QgbGkubGliLWl0ZW1bZGF0YS12aWQ9IicgKyB2aWQgKyAnIl0nKTsKICAgIGlmICghbGkpIHJldHVybiBudWxsOwogICAgY29uc3QgcGFydHMgPSBbLi4ubGkuY2hpbGRyZW5dLmZpbHRlcigoYykgPT4gYy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS5oZWlnaHQgPiAwKTsKICAgIGNvbnN0IGJ5VG9wID0ge307CiAgICBwYXJ0cy5mb3JFYWNoKChjKSA9PiB7CiAgICAgIGNvbnN0IHRvcCA9IE1hdGgucm91bmQoYy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKS50b3ApOwogICAgICBieVRvcFt0b3BdID0gYnlUb3BbdG9wXSB8fCBbXTsKICAgICAgYnlUb3BbdG9wXS5wdXNoKHsgY2xzOiAoYy5jbGFzc05hbWUgfHwgJycpLnRvU3RyaW5nKCkuc3BsaXQoJyAnKVswXSwgdzogTWF0aC5yb3VuZChjLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLndpZHRoKSB9KTsKICAgIH0pOwogICAgcmV0dXJuIE9iamVjdC5rZXlzKGJ5VG9wKS5tYXAoTnVtYmVyKS5zb3J0KChhLCBiKSA9PiBhIC0gYikubWFwKCh0KSA9PiBieVRvcFt0XSk7CiAgfSwgaWQpOwoKICBhd2FpdCBwLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAzOTAsIGhlaWdodDogOTAwIH0pOwogIGF3YWl0IHAuZ290byhvcmlnaW4gKyAnLz9jYj13dzEnLCB7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnLCB0aW1lb3V0OiA2MDAwMCB9KTsKICBhd2FpdCBwLmV2YWx1YXRlKChzKSA9PiB7IGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkocykpOyBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtc3RhdHMudjEnLCBKU09OLnN0cmluZ2lmeSh7IHRvdGFsOiAxIH0pKTsgbG9jYWxTdG9yYWdlLnJlbW92ZUl0ZW0oJ3ZwLXJlc3VtZS52MScpOyB9LCBsaWIpOwogIGF3YWl0IHAuZ290byhvcmlnaW4gKyAnLz9jYj13dzInLCB7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnLCB0aW1lb3V0OiA2MDAwMCB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE2MDApOwoKICBjb25zdCBzZWVuID0ge307CiAgZm9yIChjb25zdCB3IG9mIFszMjAsIDM2MCwgMzkwLCAxMjgwXSkgewogICAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogdywgaGVpZ2h0OiA5MDAgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDMwMCk7CiAgICBjb25zdCByb3dzID0gYXdhaXQgbGluZXMoQSk7CiAgICBhc3NlcnQub2socm93cywgJ3RoZSBxdWV1ZSByb3cgaXMgb24gdGhlIHBhZ2UgYXQgJyArIHcgKyAncHgnKTsKICAgIHNlZW5bd10gPSByb3dzLm1hcCgobCkgPT4gbC5tYXAoKGMpID0+IGMuY2xzKSk7CiAgICAvLyB0aGUgcm93J3Mgb3duIGhlYWRlciBhbmQgdGhlIHRyYWlsaW5nIGFnZSBsaW5lIGFyZSBub3QgdGhlIGNvbnRyb2wgbGluZXMKICAgIGNvbnN0IGNvbnRyb2wgPSByb3dzLnNsaWNlKDEsIHJvd3MubGVuZ3RoIC0gMSk7CiAgICBjb25zdCBsb25lbHkgPSBjb250cm9sLmZpbHRlcigobCkgPT4gbC5sZW5ndGggPT09IDEgJiYgbFswXS5jbHMgPT09ICdjaGlwJyk7CiAgICBhc3NlcnQuZXF1YWwobG9uZWx5Lmxlbmd0aCwgMCwgJ2F0ICcgKyB3ICsgJ3B4IG5vIGNvbnRyb2wgbGluZSBob2xkcyBhIHNpbmdsZSBjaGlwOiAnICsgSlNPTi5zdHJpbmdpZnkoc2Vlblt3XSkpOwogIH0KICAvLyBhbmQgdGhlIGZpdmUgY2hpcHMgc3RpbGwgc2hhcmUgb25lIGxpbmUgd2hlcmUgdGhleSBmaXQsIHNvIHRoZSBmaXggZGlkIG5vdCBwdXNoIHRoZW0gYXBhcnQKICBjb25zdCB3aWRlID0gc2VlblszOTBdLmZpbHRlcigobCkgPT4gbC5maWx0ZXIoKGMpID0+IGMgPT09ICdjaGlwJykubGVuZ3RoID49IDQpOwogIGFzc2VydC5lcXVhbCh3aWRlLmxlbmd0aCwgMSwgJ2F0IDM5MHB4IHRoZSBmaXZlIGNoaXBzIHN0aWxsIHNoYXJlIG9uZSBsaW5lOiAnICsgSlNPTi5zdHJpbmdpZnkoc2VlblszOTBdKSk7CgogIGNvbnNvbGUubG9nKCdvayAtIHRoZSByb3cgbGVhdmVzIG5vIGNoaXAgYWxvbmU6ICcgKyBKU09OLnN0cmluZ2lmeShzZWVuKSk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14833-the-queue-row-leaves-no-chip-alone.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14833-the-queue-row-leaves-no-chip-alone.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
<script src="app-1.64b543b34a.js"></script>
app-1.64b543b34a.js 64b543b34a
| [w4.md](lane-notes/w4.md) | 72 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
"""
