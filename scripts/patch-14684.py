# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 164170d7677b7e4113c9f20c55cd9a7289d49e25203fbfc2d571a3d311c4061a 8af2a2520e12321f59a02d59700a55b519f541d9d83b988e265b19ccb248a500"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.7fc40445d2.js absent 8e5cc0c7503de1c5283358296fef1b0ceeb06236703fb236cc900431d1e5cbf5"
WHOLEFILE_2 = "scripts/bundles.manifest 7d2958785ac70e2b9f1f90dbd5125c0567decbebb5ba0d2f6ff9afa9fd2be471 68ee5230d9ef727e8826654c9a5a558ae42c8c327eecba0652fa788609cc0f7b"
WHOLEFILE_3 = "tests/round14684-a-recovered-copy-can-be-put-back.browser.cjs absent 4761c4e81dd9b2ff561d9693fba7131fdeeee9891460a591a0b0d13f7f66e802"
BASEFILE_4 = "docs/lane-notes/w16.md d7f32c10e9431dbe309c266bad8cbab5b78b3f4e7860e3bce134ac15e927092b"
HUNKS_4 = "docs/lane-notes/w16.md 1 1952"
WHOLEFILE_5 = "docs/lane-notes.md 12a779e0f898c4b273076c4ef4f1dc8830e5ceece3c5c641f7200b0a09084c40 f4a622f86c50b3ebfd3fe6559d1dd60840b6171c82a0f4cf9bb5c65e92de801b"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md 3861d1ae9ffc212d72454c7267a63e8d407c5a2a0b129a037ee0549f2c006697"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 566f6eafe..94a964af2 100644
--- a/index.html
+++ b/index.html
@@ -5258,7 +5258,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.74ec800be0.js"></script>
+<script src="app-1.7fc40445d2.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 13461b983..b7624167a 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -2040,3 +2040,21 @@ corrupt-store registry.
 The guard names all three stores: for each one the exact bytes are copied, the rest of the device storage is untouched
 and the app starts from a map of its own. It also holds that an array is damage, that a healthy store is still read with
 no copy and no notice, and that the notice is not repeated on the next load.
+
+## A recovered copy can be put back
+
+Twenty-four stores now go down the corrupt-store path: the bytes are copied under `vp-corrupt-<store>`, the key is
+dropped and one sentence says so. Measured what that copy is worth: the sentence ended "Import a backup to bring it
+back.", and no backup carries a recovered copy - the backup screen says so itself - and nothing in the bundle ever read a
+`vp-corrupt-` key back into its store. The only way to the bytes was the storage card's "Save a copy" download. So the app
+kept the copy and told the person to take a route that could not return it.
+
+The downloaded file now starts with `# video-player-recovered <store>`, and the recovered row carries "Put it back": it
+reads that file, refuses one that does not say which store it came from or whose bytes are not a plain object without
+touching anything, keeps whatever the store holds now under the same `vp-corrupt-` key, writes the copy back and reloads
+so every reader starts from it. When the store was empty - the case the corrupt path leaves behind - the row goes away
+with the copy it consumed.
+
+The guard boots from a damaged store, takes the copy's bytes, feeds them back through the same input, and asserts the
+store holds the original bytes again and the recovered row is gone; it also feeds a file with no header and a file whose
+bytes are not a store, and asserts both are refused with the store untouched.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index b52e96cfd..31523ccdc 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -43,7 +43,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 64 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 110 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 111 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 20 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuN2ZjNDA0NDVkMi5qcyA3ZmM0MDQ0NWQyCmFwcC0yLjM5OTgyOGJkN2UuanMgMzk5ODI4YmQ3ZQphcHAtMy43M2NiNzFjNmQxLmpzIDczY2I3MWM2ZDEKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gUm91bmQgMTQ2ODQgKHcxNik6ICJBIGNvcHkgd2FzIGtlcHQiIGlzIG9ubHkgdHJ1ZSBpZiB0aGUgY29weSBjYW4gY29tZSBiYWNrLiBUaGUgYXBwIGtlcHQgZXZlcnkgZGFtYWdlZCBzdG9yZSBhcwovLyB2cC1jb3JydXB0LTxzdG9yZT4sIHRoZSBub3RpY2Ugc2FpZCAiSW1wb3J0IGEgYmFja3VwIHRvIGJyaW5nIGl0IGJhY2suIiwgbm8gYmFja3VwIGNhcnJpZXMgdGhhdCBjb3B5LCBhbmQgbm90aGluZyByZWFkCi8vIGEgdnAtY29ycnVwdC0ga2V5IGJhY2sgaW50byBpdHMgc3RvcmUuIFRoZSBkb3dubG9hZGVkIGZpbGUgbm93IHNheXMgd2hpY2ggc3RvcmUgaXQgaXMsIGFuZCB0aGUgc3RvcmFnZSBjYXJkJ3MKLy8gcmVjb3ZlcmVkIHJvdyBoYXMgIlB1dCBpdCBiYWNrIi4gVGhlIGd1YXJkIGhvbGRzIHRoZSBkdXJhYmxlIGZhY3RzOiB0aGUgb3JpZ2luYWwgYnl0ZXMgY29tZSBiYWNrLCB0aGUgY29uc3VtZWQgY29weQovLyBnb2VzLCBhbmQgYSBmaWxlIHRoYXQgZG9lcyBub3Qgc2F5IHdoaWNoIHN0b3JlIGl0IGlzLCBvciBkb2VzIG5vdCBob2xkIGEgc3RvcmUsIGNoYW5nZXMgbm90aGluZy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBhd2FpdCBwLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAzOTAsIGhlaWdodDogODQ0IH0pOwogIGNvbnN0IEtFWSA9ICd2cC10YWdzLnYxJywgQ09QWSA9ICd2cC1jb3JydXB0LXZwLXRhZ3MudjEnLCBSQVcgPSAnImp1c3QgYSBzdHJpbmciJzsKICBjb25zdCBvcGVuQ2FyZCA9IGFzeW5jICgpID0+IHsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgICBjb25zdCBjID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0b3JhZ2VDYXJkMjk4Jyk7CiAgICAgIGlmIChjKSB7IGMub3BlbiA9IHRydWU7IGMuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ3RvZ2dsZScpKTsgfQogICAgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDYwMCk7CiAgfTsKICBjb25zdCBwdXRCYWNrID0gYXN5bmMgKHRleHQsIG5hbWUpID0+IHsKICAgIGF3YWl0IG9wZW5DYXJkKCk7CiAgICBjb25zdCBjbGlja2VkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgIGNvbnN0IHJvd3MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RvcmFnZVJvd3MyOTgnKTsKICAgICAgaWYgKCFyb3dzKSByZXR1cm4gZmFsc2U7CiAgICAgIGNvbnN0IGIgPSBBcnJheS5mcm9tKHJvd3MucXVlcnlTZWxlY3RvckFsbCgnYnV0dG9uJykpLmZpbmQoKHgpID0+IC9QdXQgdGhlIHJlY292ZXJlZCBjb3B5Ly50ZXN0KHguZ2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJykgfHwgJycpKTsKICAgICAgaWYgKCFiKSByZXR1cm4gZmFsc2U7CiAgICAgIGIuY2xpY2soKTsKICAgICAgcmV0dXJuIHRydWU7CiAgICB9KTsKICAgIGFzc2VydC5vayhjbGlja2VkLCAndGhlIHJlY292ZXJlZCByb3cgb2ZmZXJzIGEgd2F5IGJhY2snKTsKICAgIGNvbnN0IGlucHV0ID0gYXdhaXQgcC4kKCdpbnB1dFtkYXRhLXZwLXJlY292ZXJlZC1mb3JdJyk7CiAgICBhc3NlcnQub2soaW5wdXQsICd0aGUgd2F5IGJhY2sgYXNrcyBmb3IgYSBmaWxlIG9mIGl0cyBvd24nKTsKICAgIGF3YWl0IGlucHV0LnNldElucHV0RmlsZXMoeyBuYW1lLCBtaW1lVHlwZTogJ3RleHQvcGxhaW4nLCBidWZmZXI6IEJ1ZmZlci5mcm9tKHRleHQsICd1dGY4JykgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDEyMDApOwogICAgcmV0dXJuIHAuZXZhbHVhdGUoKFtrLCBjXSkgPT4gKHsKICAgICAgc3RvcmU6IGxvY2FsU3RvcmFnZS5nZXRJdGVtKGspLAogICAgICBjb3B5OiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbShjKSwKICAgICAgdG9hc3Q6IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpIHx8IHt9KS50ZXh0Q29udGVudCA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykudGV4dENvbnRlbnQucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpLnNsaWNlKDAsIDEyMCkgOiAnJywKICAgIH0pLCBbS0VZLCBDT1BZXSk7CiAgfTsKCiAgYXdhaXQgcC5ldmFsdWF0ZSgoW2ssIHZdKSA9PiB7IGxvY2FsU3RvcmFnZS5jbGVhcigpOyBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShrLCB2KTsgfSwgW0tFWSwgUkFXXSk7CiAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiAyMDAwMCB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE4MDApOwogIGNvbnN0IGtlcHQgPSBhd2FpdCBwLmV2YWx1YXRlKChjKSA9PiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbShjKSwgQ09QWSk7CiAgYXNzZXJ0LmVxdWFsKGtlcHQsIFJBVywgJ3RoZSBkYW1hZ2VkIHN0b3JlIHdhcyBrZXB0IGFzIGEgcmVjb3ZlcmVkIGNvcHksIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoa2VwdCkpOwoKICAvLyAxLiBBIGZpbGUgdGhhdCBkb2VzIG5vdCBzYXkgd2hpY2ggc3RvcmUgaXQgaXMgY2hhbmdlcyBub3RoaW5nLgogIGNvbnN0IG5vSGVhZCA9IGF3YWl0IHB1dEJhY2soUkFXICsgJ1xuJywgJ3BsYWluLnR4dCcpOwogIGFzc2VydC5lcXVhbChub0hlYWQuc3RvcmUsIG51bGwsICdhIGZpbGUgd2l0aCBubyBoZWFkZXIgbGVhdmVzIHRoZSBzdG9yZSBhbG9uZSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShub0hlYWQuc3RvcmUpKTsKICBhc3NlcnQuZXF1YWwobm9IZWFkLmNvcHksIFJBVywgJ2FuZCBsZWF2ZXMgdGhlIHJlY292ZXJlZCBjb3B5IGluIHBsYWNlLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KG5vSGVhZC5jb3B5KSk7CiAgYXNzZXJ0Lm9rKC9kb2VzIG5vdCBzYXkgd2hpY2ggc3RvcmUvaS50ZXN0KG5vSGVhZC50b2FzdCksICdhbmQgc2F5cyB3aHksIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkobm9IZWFkLnRvYXN0KSk7CgogIC8vIDIuIEEgZmlsZSB0aGF0IHNheXMgd2hpY2ggc3RvcmUgaXQgaXMgYnV0IGNhcnJpZXMgbm8gYnl0ZXMgY2hhbmdlcyBub3RoaW5nLgogIGNvbnN0IGVtcHR5ID0gYXdhaXQgcHV0QmFjaygnIyB2aWRlby1wbGF5ZXItcmVjb3ZlcmVkICcgKyBLRVkgKyAnXG4nLCAnZW1wdHkudHh0Jyk7CiAgYXNzZXJ0LmVxdWFsKGVtcHR5LnN0b3JlLCBudWxsLCAnYW4gZW1wdHkgY29weSBsZWF2ZXMgdGhlIHN0b3JlIGFsb25lLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGVtcHR5LnN0b3JlKSk7CiAgYXNzZXJ0LmVxdWFsKGVtcHR5LmNvcHksIFJBVywgJ2FuZCBsZWF2ZXMgdGhlIHJlY292ZXJlZCBjb3B5IGluIHBsYWNlLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGVtcHR5LmNvcHkpKTsKCiAgLy8gMy4gQSBmaWxlIHRoYXQgaG9sZHMgYSByZWFkYWJsZSBzdG9yZSBwdXRzIGl0IGJhY2ssIGFuZCB0aGUgcm93IGl0IGNvbnN1bWVkIGdvZXMuCiAgY29uc3QgR09PRCA9IEpTT04uc3RyaW5naWZ5KHsgJ3Byb2JlLm1wNCc6IFsnb25lJ10gfSk7CiAgY29uc3QgZ29vZCA9IGF3YWl0IHB1dEJhY2soJyMgdmlkZW8tcGxheWVyLXJlY292ZXJlZCAnICsgS0VZICsgJ1xuJyArIEdPT0QsICdyZWNvdmVyZWQudHh0Jyk7CiAgYXNzZXJ0LmVxdWFsKGdvb2Quc3RvcmUsIEdPT0QsICd0aGUgcmVjb3ZlcmVkIGNvcHkgaXMgd3JpdHRlbiBiYWNrIHVuZGVyIGl0cyBvd24ga2V5LCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGdvb2Quc3RvcmUpKTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiAyMDAwMCB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE1MDApOwogIGNvbnN0IGFmdGVyID0gYXdhaXQgcC5ldmFsdWF0ZSgoW2ssIGNdKSA9PiAoeyBzdG9yZTogbG9jYWxTdG9yYWdlLmdldEl0ZW0oayksIGNvcHk6IGxvY2FsU3RvcmFnZS5nZXRJdGVtKGMpIH0pLCBbS0VZLCBDT1BZXSk7CiAgYXNzZXJ0LmVxdWFsKGFmdGVyLnN0b3JlLCBHT09ELCAndGhlIHN0b3JlIHN0aWxsIGhvbGRzIHRoZSBjb3B5IGFmdGVyIHRoZSByZWxvYWQsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIuc3RvcmUpKTsKICBhc3NlcnQuZXF1YWwoYWZ0ZXIuY29weSwgbnVsbCwgJ2FuZCB0aGUgY29weSBpdCBjb25zdW1lZCBpcyBnb25lLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyLmNvcHkpKTsKCiAgY29uc29sZS5sb2coJ1BBU1MgYSByZWNvdmVyZWQgY29weSBjYW4gYmUgcHV0IGJhY2ssIGFuZCBhIGZpbGUgdGhhdCBpcyBub3Qgb25lIGNoYW5nZXMgbm90aGluZycpOwp9KTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14684-a-recovered-copy-can-be-put-back.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14684-a-recovered-copy-can-be-put-back.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.74ec800be0.js"></script>
app-1.74ec800be0.js 74ec800be0
| [w16.md](lane-notes/w16.md) | 110 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.74ec800be0.js 61f13a415d1fe25874db12b4e9575a9d1eea0acfaf967407ecf90eca6c16fe40 absent"
