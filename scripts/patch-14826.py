# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 9572fa48f9754b1d6a5bb0b9e68b012677bb3f9188fa202b6de6f1d71a0eeed7 dee8f990de9990458774b1a8d573bd23d016e7c56c6855c5a1f9acc60c05bb17"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.ef9913ca5c.js absent 8208b92d90e673d4ce1cd37b16922268a2d28ffb97c13fee99a2dc2762be28b2"
WHOLEFILE_2 = "scripts/bundles.manifest 901441d00f9cdea812076d7764f6a8bc16b452c1faba61752127215c3e234f26 bd867d3d594539f6c16739a6b2981043e81e99c0c95cc6aa398ec71b1a7a3c8a"
WHOLEFILE_3 = "tests/round14826-a-valid-backup-with-no-rows-says-so.browser.cjs absent 72778f30858e4a409dbf0bd4f390d8e806d098906491c1ab148082f2e3ecb11e"
BASEFILE_4 = "docs/lane-notes/w16.md f59685afafb4628729f1dc797587d53b81e7bb1ba026979c186a1d5f2fd670d3"
HUNKS_4 = "docs/lane-notes/w16.md 1 1428"
WHOLEFILE_5 = "docs/lane-notes.md d8dfb046d2a490555d9a79dda66b4b0d6fc1e18be3f579c26fa54c8fa15b764e fa84b150dde966a2993f36ced4f0d0ca107bb5c9b925ed3658d49a26e7be8fec"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md 6a0a7c5f5fbbf6c9d6de651dbf41db4e97f3d7b0ce7eb9781f14b391b154ce26"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index bc84d6aeb..3cb068515 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.d8e3e667b9.js"></script>
+<script src="app-1.ef9913ca5c.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 7512aae21..59cb174ab 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -2135,3 +2135,17 @@ card's own words. A file with tabs goes down the old path untouched, so a real t
 
 The guard holds four files: a plain text file, a backup JSON and an empty file, plus a real .tsv (header and one row,
 "Ready to add 2."). The three that are not tables get the new sentence and leave Add disabled; the real table does not.
+
+## A valid backup with no rows says the backup carries no rows
+
+Importing a valid backup from this app whose lists are all empty answered "Nothing new to import - use a backup file
+made by this app.": the sentence sends the person to a backup from this app, and the file is exactly that. Round 14739
+gave the already-held case its own true sentence ("this library already held every row in that file"); this is the case
+left behind it, a backup that carries nothing at all.
+
+It now says "Nothing new to import - this backup carries no rows." in English, Hindi and Gujarati. The already-held
+sentence and the unreadable sentence are untouched.
+
+The guard holds three files: a valid backup with no rows (the new sentence, and never "made by this app"), a backup whose
+only row the library already holds (round 14739's sentence, not the new one), and a file that is not a backup (the
+unreadable sentence, unchanged).
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 0f9090401..5963882e1 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -43,7 +43,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 64 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 116 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 117 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 32 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuZWY5OTEzY2E1Yy5qcyBlZjk5MTNjYTVjCmFwcC0yLjJmNmM3NTBiNzYuanMgMmY2Yzc1MGI3NgphcHAtMy45M2E5ZTE2YzlmLmpzIDkzYTllMTZjOWYKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gQSB2YWxpZCBiYWNrdXAgZnJvbSB0aGlzIGFwcCB0aGF0IGNhcnJpZXMgbm8gcm93cyBhdCBhbGwgZmVsbCB0aHJvdWdoIHRvIHRoZSB0YWlsIHNlbnRlbmNlICJOb3RoaW5nIG5ldyB0byBpbXBvcnQgLQovLyB1c2UgYSBiYWNrdXAgZmlsZSBtYWRlIGJ5IHRoaXMgYXBwLiI6IGFuIGluc3RydWN0aW9uIHRvIHVzZSBhIGJhY2t1cCBmcm9tIHRoaXMgYXBwLCBoYW5kZWQgdG8gYSBmaWxlIHRoYXQgaXMgZXhhY3RseQovLyB0aGF0LiBSb3VuZCAxNDczOSBhbHJlYWR5IGdhdmUgdGhlIGFscmVhZHktaGVsZCBjYXNlIGl0cyBvd24gdHJ1ZSBzZW50ZW5jZTsgdGhpcyBvbmUgbm93IHNheXMgdGhlIGJhY2t1cCBjYXJyaWVzIG5vCi8vIHJvd3MsIGFuZCBhIGZpbGUgdGhhdCBpcyBub3QgYSBiYWNrdXAga2VlcHMgaXRzIG93biBhbnN3ZXIuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogMzkwLCBoZWlnaHQ6IDg0NCB9KTsKICBhd2FpdCBib290KCk7CgogIGNvbnN0IGZlZWQgPSAobmFtZSwgdGV4dCkgPT4gcC5ldmFsdWF0ZShhc3luYyAoW25tLCB0eF0pID0+IHsKICAgIGNvbnN0IGlucCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsaWJJbXBvcnRGaWxlJyk7CiAgICBjb25zdCBtc2cgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGliQmFja3VwTXNnJyk7CiAgICBpZiAoIWlucCB8fCAhbXNnKSByZXR1cm4geyBlcnI6ICd0aGUgYmFja3VwIGNhcmQgaXMgbm90IG9uIHRoZSBwYWdlJyB9OwogICAgY29uc3QgYmVmb3JlID0gbXNnLnRleHRDb250ZW50OwogICAgY29uc3QgZHQgPSBuZXcgRGF0YVRyYW5zZmVyKCk7CiAgICBkdC5pdGVtcy5hZGQobmV3IEZpbGUoW3R4XSwgbm0sIHsgdHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nIH0pKTsKICAgIGlucC5maWxlcyA9IGR0LmZpbGVzOwogICAgaW5wLmRpc3BhdGNoRXZlbnQobmV3IEV2ZW50KCdjaGFuZ2UnLCB7IGJ1YmJsZXM6IHRydWUgfSkpOwogICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxMDA7IGkrKykgewogICAgICBpZiAobXNnLnRleHRDb250ZW50ICE9PSBiZWZvcmUpIGJyZWFrOwogICAgICBhd2FpdCBuZXcgUHJvbWlzZSgocikgPT4gc2V0VGltZW91dChyLCAxMDApKTsKICAgIH0KICAgIHJldHVybiB7IHRleHQ6IFN0cmluZyhtc2cudGV4dENvbnRlbnQgfHwgJycpLnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKSB9OwogIH0sIFtuYW1lLCB0ZXh0XSk7CgogIGNvbnN0IEVNUFRZID0gSlNPTi5zdHJpbmdpZnkoeyBhcHA6ICdoZC12aWRlby1wbGF5ZXInLCBleHBvcnRlZEF0OiAxNzY2ODc1MjAwMDAwLCBxdWV1ZTogW10sIGZhdm91cml0ZXM6IFtdLCBsYXRlcjogW10sIHBsYXlsaXN0czogW10gfSk7CgogIC8vIDEuIEEgdmFsaWQgYmFja3VwIHdpdGggbm8gcm93czogdGhlIHNlbnRlbmNlIHNheXMgdGhhdCwgYW5kIGRvZXMgbm90IHNlbmQgdGhlIHBlcnNvbiB0byBhIGJhY2t1cCBtYWRlIGJ5IHRoaXMgYXBwLgogIGNvbnN0IGVtcHR5ID0gYXdhaXQgZmVlZCgndmlkZW8tcGxheWVyLWJhY2t1cC1lbXB0eS5qc29uJywgRU1QVFkpOwogIGFzc2VydC5vayghZW1wdHkuZXJyLCBlbXB0eS5lcnIgfHwgJycpOwogIGFzc2VydC5vaygvY2FycmllcyBubyByb3dzL2kudGVzdChlbXB0eS50ZXh0KSwgJ2EgdmFsaWQgYmFja3VwIHdpdGggbm8gcm93cyBzYXlzIHNvLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGVtcHR5LnRleHQpKTsKICBhc3NlcnQub2soIS9tYWRlIGJ5IHRoaXMgYXBwL2kudGVzdChlbXB0eS50ZXh0KSwgJ2l0IGRvZXMgbm90IHRlbGwgdGhlIHBlcnNvbiB0byB1c2UgYSBiYWNrdXAgbWFkZSBieSB0aGlzIGFwcCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShlbXB0eS50ZXh0KSk7CgogIC8vIDIuIEEgYmFja3VwIHdob3NlIG9ubHkgcm93IHRoZSBsaWJyYXJ5IGFscmVhZHkgaG9sZHMga2VlcHMgcm91bmQgMTQ3MzkncyBzZW50ZW5jZSwgbm90IHRoZSBuZXcgb25lLgogIGNvbnN0IFNBTUUgPSBKU09OLnN0cmluZ2lmeSh7IGFwcDogJ2hkLXZpZGVvLXBsYXllcicsIGV4cG9ydGVkQXQ6IDE3NjY4NzUyMDAwMDAsIHF1ZXVlOiBbXSwgZmF2b3VyaXRlczogW3sgaWQ6ICdBQUFBQUFBQUFBQScsIHRpdGxlOiAnQiBvbmUnLCB1cmw6ICdodHRwczovL2V4YW1wbGUudGVzdC9iMScgfV0sIGxhdGVyOiBbXSwgcGxheWxpc3RzOiBbXSB9KTsKICBjb25zdCBmaXJzdCA9IGF3YWl0IGZlZWQoJ3ZpZGVvLXBsYXllci1iYWNrdXAtc2FtZS5qc29uJywgU0FNRSk7CiAgYXNzZXJ0Lm9rKGZpcnN0LnRleHQubGVuZ3RoID4gMCwgJ3RoZSBmaXJzdCBpbXBvcnQgb2YgYSBvbmUtcm93IGJhY2t1cCBzYXlzIHNvbWV0aGluZywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShmaXJzdC50ZXh0KSk7CiAgY29uc3QgY29uZmlybWVkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBiID0gWy4uLmRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2J1dHRvbicpXS5maW5kKCh4KSA9PiAvXkltcG9ydCQvaS50ZXN0KFN0cmluZyh4LnRleHRDb250ZW50IHx8ICcnKS50cmltKCkpICYmIHguZ2V0Q2xpZW50UmVjdHMoKS5sZW5ndGgpOwogICAgaWYgKCFiKSByZXR1cm4gZmFsc2U7CiAgICBiLmNsaWNrKCk7IHJldHVybiB0cnVlOwogIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTUwMCk7CiAgY29uc3QgaGVsZCA9IGF3YWl0IGZlZWQoJ3ZpZGVvLXBsYXllci1iYWNrdXAtc2FtZS5qc29uJywgU0FNRSk7CiAgYXNzZXJ0Lm9rKC9hbHJlYWR5IGhlbGQgZXZlcnkgcm93L2kudGVzdChoZWxkLnRleHQpLCAnYSBiYWNrdXAgdGhlIGxpYnJhcnkgYWxyZWFkeSBob2xkcyBrZWVwcyBpdHMgb3duIHNlbnRlbmNlIChjb25maXJtIHByZXNzZWQ6ICcgKyBjb25maXJtZWQgKyAnKSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShoZWxkLnRleHQpKTsKICBhc3NlcnQub2soIS9jYXJyaWVzIG5vIHJvd3MvaS50ZXN0KGhlbGQudGV4dCksICdhbmQgaXMgbm90IHRvbGQgaXQgY2FycmllZCBubyByb3dzLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGhlbGQudGV4dCkpOwoKICAvLyAzLiBBIGZpbGUgdGhhdCBpcyBub3QgYSBiYWNrdXAga2VlcHMgaXRzIG93biBhbnN3ZXIuCiAgY29uc3QganVuayA9IGF3YWl0IGZlZWQoJ25vdGVzLnR4dCcsICd0aGVzZSBhcmUgbXkgbm90ZXMnKTsKICBhc3NlcnQub2soL2NvdWxkIG5vdCBiZSByZWFkL2kudGVzdChqdW5rLnRleHQpLCAnYSBmaWxlIHRoYXQgaXMgbm90IGEgYmFja3VwIGlzIHVucmVhZGFibGUgYXMgYmVmb3JlLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGp1bmsudGV4dCkpOwogIGFzc2VydC5vayghL2NhcnJpZXMgbm8gcm93cy9pLnRlc3QoanVuay50ZXh0KSwgJ2FuZCBpcyBub3QgdG9sZCBpdCBjYXJyaWVkIG5vIHJvd3MsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoanVuay50ZXh0KSk7CgogIGNvbnNvbGUubG9nKCdQQVNTIGEgdmFsaWQgYmFja3VwIHdpdGggbm8gcm93cyBzYXlzIHRoZSBiYWNrdXAgY2FycmllcyBubyByb3dzLCB3aGlsZSBhbiBhbHJlYWR5LWhlbGQgYmFja3VwIGFuZCBhIG5vbi1iYWNrdXAga2VlcCB0aGVpciBvd24gc2VudGVuY2VzJyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14826-a-valid-backup-with-no-rows-says-so.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14826-a-valid-backup-with-no-rows-says-so.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.d8e3e667b9.js"></script>
app-1.d8e3e667b9.js d8e3e667b9
| [w16.md](lane-notes/w16.md) | 116 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.d8e3e667b9.js 098badc7b4c051e2a85d2e7631957161dc8dca22eef2a82042d73ff063975089 absent"
