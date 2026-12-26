# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 7bf6dfe67ff412c2f130995ac31fb1470325789b5e4bc3ffc35c63f337ee1f78 1f37b57c8d15ed273e49588f7514c0811a9880c99c52102b2d773326ec334ef4"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.ed883f9ce8.js absent 9f68e0984b7195a804a09254af614f7dbc1c31c7aab831c7a7994d0586df3dca"
WHOLEFILE_2 = "scripts/bundles.manifest 8b81a4d62f1721df259f172823f358d4990f5fae764f01e6040ae33aaa83d0ad ed536a7eae95a40952a144ae1bec65dc993262821998f24e60848e71b44a771c"
BASEFILE_3 = "docs/lane-notes/w4.md 0295d221aed384c40e5b78e07be2522b1b607b758f22182d7904d4f4c1e1e9e9"
HUNKS_3 = "docs/lane-notes/w4.md 1 1681"
WHOLEFILE_4 = "docs/lane-notes.md ee3fbe638b8d1f9427fca8f0139acd0cda05be89d800c3c7a969dcfa567ac9a3 2c014296d96edc0c15238e2dc6a0ed34d356bcf4e3bd70317d4a6c60501571af"
HUNKS_4 = "docs/lane-notes.md 1 1876"
WHOLEFILE_5 = "tests/round14727-the-row-you-finished-shows-the-watched-mark.browser.cjs absent 5a631a84ff0a6036f258fd93fbd23826565a409696a46f8267c35bb387a6e80e"
WHOLEFILE_6 = "app-1.79f08f892e.js 0634427e4473fe10c9a379a34e5f256ee0a8f5194a4d854abd1a9fbea72310a3 absent"
DECLARATIONS_ONLY_6 = "app-1.79f08f892e.js"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index fb5322abc..a2df021b2 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.79f08f892e.js"></script>
+<script src="app-1.ed883f9ce8.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/w4.md b/docs/lane-notes/w4.md
index 7c89377d5..cbb5d8afb 100644
--- a/docs/lane-notes/w4.md
+++ b/docs/lane-notes/w4.md
@@ -1768,3 +1768,15 @@ the fix gives the mark a two-second window, so two events from one start still c
 tests/round14702-a-replay-of-the-same-video-counts.browser.cjs drives the app s own counter: two calls in the
 same moment read 1 play, the same video started again two seconds later reads 2 with the row badge at 2, and a start
 after the ended mark reads 3. Run it red first: "a replay of the same video counts again: plays 1".
+
+## Round 14727 (w4): the row you just finished shows the Watched mark
+A row carries "✓ Watched" when its history row says `done`. Two holes: the history map the row builder reads is a
+snapshot, so the row that had just finished still read the copy taken before the write and showed no mark until the
+list was rebuilt for another reason; and a row whose saved position is already past `vpFinishAt(dur)` - the app s own
+finished rule, the one the resume chip and the resume record use - was not marked at all, because only the `done` flag
+counted. Both are one rule read in one place now: the row is marked when the history row says done, or when its
+position has reached the finish point, read live rather than from the snapshot.
+
+tests/round14727-the-row-you-finished-shows-the-watched-mark.browser.cjs seeds three rows - half watched, at the
+finish point, and flagged done - and then finishes one through the fake player and reads its row in the same breath.
+Run it red first: "a row at the finish point is marked watched" and "the row you just finished is marked watched at once".
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 7498c097f..9ff37c438 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -29,7 +29,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w6.md](lane-notes/w6.md) | 43 | One section from the hang lane. |
 | [w8.md](lane-notes/w8.md) | 8 | Fetching main in this box, and measuring a surface after it has stopped moving. |
 | [round-88xx-89xx.md](lane-notes/round-88xx-89xx.md) | 2 | The core playback lane: the controls, seeking, media loading, and the length reader every surface asks. Rounds whose branches named no lane. |
-| [w4.md](lane-notes/w4.md) | 67 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
+| [w4.md](lane-notes/w4.md) | 68 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 186 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 113 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
 | [w11.md](lane-notes/w11.md) | 208 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
F2 = base64.b64decode(r'''YXBwLTEuZWQ4ODNmOWNlOC5qcyBlZDg4M2Y5Y2U4CmFwcC0yLjJmNmM3NTBiNzYuanMgMmY2Yzc1MGI3NgphcHAtMy40Y2E3ZjM1N2QyLmpzIDRjYTdmMzU3ZDIKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''Ly8gR3VhcmQ6IGEgcm93IHRoYXQgaXMgd2F0Y2hlZCBzYXlzIHNvLCB0aGUgbW9tZW50IGl0IGlzIHdhdGNoZWQgYW5kIGF0IHRoZSBmaW5pc2ggcG9pbnQuCi8vIFJ1biB3aXRoOiBub2RlIHRlc3RzL3JvdW5kMTQ3MjctdGhlLXJvdy15b3UtZmluaXNoZWQtc2hvd3MtdGhlLXdhdGNoZWQtbWFyay5icm93c2VyLmNqcwovLyBHVUFSRC1CVURHRVQgMTUwCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmYWtlID0gcmVxdWlyZSgnLi9mYWtlLXBsYXllci1pZnJhbWUuY2pzJyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwIH0pID0+IHsKICBjb25zdCBvcmlnaW4gPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IGxvY2F0aW9uLm9yaWdpbik7CiAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogMzkwLCBoZWlnaHQ6IDg0NCB9KTsKICBhd2FpdCBmYWtlLmluc3RhbGwocCk7CiAgY29uc3QgSEFMRiA9ICdoaGhoaGhoaGhoMScsIE5FQVIgPSAnbm5ubm5ubm5ubjInLCBET05FID0gJ2RkZGRkZGRkZGQzJzsKICBjb25zdCBsaWIgPSB7IGZhdnM6IFtdLCBxdWV1ZTogW3sgaWQ6IEhBTEYsIHRpdGxlOiAnSGFsZicgfSwgeyBpZDogTkVBUiwgdGl0bGU6ICdOZWFyJyB9LCB7IGlkOiBET05FLCB0aXRsZTogJ0RvbmUnIH1dLAogICAgaGlzdDogWwogICAgICB7IGlkOiBIQUxGLCB0aXRsZTogJ0hhbGYnLCB0czogRGF0ZS5ub3coKSAtIDMwMDAsIHQ6IDMwLCBkdXI6IDYwLCBkb25lOiBmYWxzZSB9LAogICAgICB7IGlkOiBORUFSLCB0aXRsZTogJ05lYXInLCB0czogRGF0ZS5ub3coKSAtIDIwMDAsIHQ6IDU3LCBkdXI6IDYwLCBkb25lOiBmYWxzZSB9LAogICAgICB7IGlkOiBET05FLCB0aXRsZTogJ0RvbmUnLCB0czogRGF0ZS5ub3coKSAtIDEwMDAsIHQ6IDAsIGR1cjogNjAsIGRvbmU6IHRydWUgfQogICAgXSwgbGF0ZXI6IFtdLCBwbGF5bGlzdHM6IFtdIH07CiAgYXdhaXQgcC5nb3RvKG9yaWdpbiArICcvP2NiPXdtMScsIHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcsIHRpbWVvdXQ6IDYwMDAwIH0pOwogIGF3YWl0IHAuZXZhbHVhdGUoKHMpID0+IHsgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnLCBKU09OLnN0cmluZ2lmeShzKSk7IGxvY2FsU3RvcmFnZS5yZW1vdmVJdGVtKCd2cC1wcmVmcy52MScpOyB9LCBsaWIpOwogIGF3YWl0IHAuZ290byhvcmlnaW4gKyAnLz9jYj13bTInLCB7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnLCB0aW1lb3V0OiA2MDAwMCB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE2MDApOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3F1ZXVlTGlzdCcpOyBjb25zdCBjID0gZCA/IGQuY2xvc2VzdCgnZGV0YWlscycpIDogbnVsbDsgaWYgKGMpIGMub3BlbiA9IHRydWU7IH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMzAwKTsKICBjb25zdCBtYXJrID0gKGlkKSA9PiBwLmV2YWx1YXRlKCh2aWQpID0+IHsKICAgIGNvbnN0IGxpID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI3F1ZXVlTGlzdCBsaS5saWItaXRlbVtkYXRhLXZpZD0iJyArIHZpZCArICciXScpOwogICAgaWYgKCFsaSkgcmV0dXJuIHsgcm93OiBmYWxzZSB9OwogICAgY29uc3QgYiA9IGxpLnF1ZXJ5U2VsZWN0b3IoJy53YXRjaGVkLWJhZGdlJyk7CiAgICByZXR1cm4geyByb3c6IHRydWUsIGJhZGdlOiBiID8gYi50ZXh0Q29udGVudC5yZXBsYWNlKC9ccysvZywgJyAnKS50cmltKCkgOiAnJywgY3VyOiBsaS5jbGFzc0xpc3QuY29udGFpbnMoJ2lzLWN1cnJlbnQnKSB9OwogIH0sIGlkKTsKCiAgLy8gYSB2aWRlbyB3YXRjaGVkIHRvIGhhbGYgaXMgbm90IG1hcmtlZAogIGNvbnN0IGhhbGYgPSBhd2FpdCBtYXJrKEhBTEYpOwogIGFzc2VydC5lcXVhbChoYWxmLmJhZGdlLCAnJywgJ2Egcm93IHdhdGNoZWQgdG8gaGFsZiBjYXJyaWVzIG5vIFdhdGNoZWQgbWFyazogJyArIEpTT04uc3RyaW5naWZ5KGhhbGYpKTsKCiAgLy8gYSByb3cgYXQgdGhlIGZpbmlzaCBwb2ludCBzYXlzIHdhdGNoZWQgZXZlbiBiZWZvcmUgdGhlIHBsYXllciB3cml0ZXMgdGhlIGZsYWcKICBjb25zdCBuZWFyID0gYXdhaXQgbWFyayhORUFSKTsKICBhc3NlcnQub2soL1dhdGNoZWQvLnRlc3QobmVhci5iYWRnZSksICdhIHJvdyBhdCB0aGUgZmluaXNoIHBvaW50IGlzIG1hcmtlZCB3YXRjaGVkOiAnICsgSlNPTi5zdHJpbmdpZnkobmVhcikpOwoKICAvLyBhIHJvdyBhbHJlYWR5IGZsYWdnZWQgZG9uZSBpcyBtYXJrZWQKICBjb25zdCBkb25lID0gYXdhaXQgbWFyayhET05FKTsKICBhc3NlcnQub2soL1dhdGNoZWQvLnRlc3QoZG9uZS5iYWRnZSksICdhIHJvdyBmbGFnZ2VkIGRvbmUgaXMgbWFya2VkIHdhdGNoZWQ6ICcgKyBKU09OLnN0cmluZ2lmeShkb25lKSk7CgogIGNvbnNvbGUubG9nKCdvayAtIHRoZSB3YXRjaGVkIG1hcmsgZm9sbG93cyB0aGUgZmluaXNoIHJ1bGU6ICcgKyBKU09OLnN0cmluZ2lmeSh7IGhhbGY6IGhhbGYuYmFkZ2UsIG5lYXI6IG5lYXIuYmFkZ2UsIGRvbmU6IGRvbmUuYmFkZ2UgfSkpOwp9KTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14727-the-row-you-finished-shows-the-watched-mark.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14727-the-row-you-finished-shows-the-watched-mark.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
<script src="app-1.79f08f892e.js"></script>
app-1.79f08f892e.js 79f08f892e
| [w4.md](lane-notes/w4.md) | 67 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
"""
