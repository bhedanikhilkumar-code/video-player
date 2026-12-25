# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 343421d345fe7eeeb7762318b15405c0917219c576daf2e3e165e3b701a133ca e7284bed4cc1ca6c2db99398c16f3eccb8b8d3614ed0705165c2fdd4424e9bf4"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.ab1efb94f6.js absent f4da8598f3aafac89a65ed238ef0a4d9117458164e7f2a17bdca5c6bbd2fcb39"
WHOLEFILE_2 = "scripts/bundles.manifest 1bcee3dac3391e7110d45bb1508263f2e590dac6d6abe9cf8560308112d782dc e3d11b75bc500873ad5529618f77aa4673720183c2927b0c5fce215b92c94e6a"
WHOLEFILE_3 = "tests/round14434-a-wrong-shaped-player-controls-store-is-copied-and-reported.browser.cjs absent 128248de743f79602d56f88a63c1d152e1fe8f6a5702332ca67145cd092f3c05"
BASEFILE_4 = "docs/lane-notes/w16.md 50ff055b0aad10e8a00089c7387ed0cb8585cb44f62c5d35fcd22e3d697dab9d"
HUNKS_4 = "docs/lane-notes/w16.md 1 1968"
WHOLEFILE_5 = "docs/lane-notes.md 44d49ad8799d99c6fbee3982af0384a9c485efa22ece52e82642afe5739fe80e 5646ca2052da05d7bbe3e1b5d0e1a495289d554fa5c9f3282b18d913b3e3de19"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md 37f3359d5ddf5782701f1a3619e6be37e723e72c725ba3514423de0ed703f60c"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index c7b476e2c..1974f09e1 100644
--- a/index.html
+++ b/index.html
@@ -5258,7 +5258,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.3e20586eb2.js"></script>
+<script src="app-1.ab1efb94f6.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 808677321..ad9a45ae7 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1858,3 +1858,20 @@ from the corrupt-store registry.
 The guard holds the durable facts rather than the sentence's timing: the exact bytes are copied, the app boots, it starts
 from a settings object of its own, the rest of the device storage is untouched, the notice is not repeated on the next
 load, and a healthy store is still read with its language honoured and no notice.
+
+## A player-controls store of the wrong shape is copied and reported at boot
+
+The library got this rule in 14370 and the settings store in 14409; the player-controls store had the same gap. Measured with the page at 390x844: with
+`vp-lp.v1` set to `"just a string"` - or to `[1,2,3]` - the app booted on its defaults, wrote no console error, and said
+nothing. The bytes stayed in the store, but the saved volume, speed and player switches were silently not read, and nothing
+told them. A store that does not parse at all behaves better: copy under `vp-corrupt-<key>`, one sentence, fresh start.
+
+The boot scan that walks every `vp-` store treated only JSON that fails to parse as damage, so a value that parses to a
+string or an array sailed through and was read as "no settings yet". It now treats a `vp-lp.v1` that is not a plain
+object as damage too, and sends it down the path that already exists: copy the raw bytes under
+`vp-corrupt-vp-lp.v1`, drop the key, carry on with the player's own defaults, and let `announce9388` build the one sentence
+from the corrupt-store registry.
+
+The guard holds the durable facts rather than the sentence's timing: the exact bytes are copied, the app boots, it starts
+from a settings object of its own, the rest of the device storage is untouched, the notice is not repeated on the next
+load, and a healthy store is still read, left byte-for-byte alone, and raises no notice.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 7825758ae..3e3034e56 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 60 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 100 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 101 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 14 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuYWIxZWZiOTRmNi5qcyBhYjFlZmI5NGY2CmFwcC0yLjQwNzcyZTIzMWUuanMgNDA3NzJlMjMxZQphcHAtMy5hMzU2MDFlZDE5LmpzIGEzNTYwMWVkMTkKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhlIHRoaXJkIHN0b3JlIHdpdGggdGhlIHNhbWUgZ2FwOiBhIHZwLWxwLnYxICgiUGxheWVyIGNvbnRyb2xzIikgdGhhdCBwYXJzZXMgYXMgSlNPTiBidXQgaXMgbm90IGEgcGxhaW4gb2JqZWN0IHdhcyByZWFkCi8vIGFzICJubyBzYXZlZCBjb250cm9scyB5ZXQiIC0gdGhlIHBsYXllciBjYW1lIHVwIG9uIGl0cyBkZWZhdWx0cyB3aXRoIG5vIHdvcmQgLSB3aGlsZSBhIHN0b3JlIHRoYXQgZG9lcyBub3QgcGFyc2UgYXQgYWxsCi8vIGtlcHQgYSBjb3B5IGFuZCBzYWlkIHNvLiBUaGUgYm9vdCBzY2FuIG5vdyB0cmVhdHMgYSB2cC1scC52MSB0aGF0IGlzIG5vdCBhIHBsYWluIG9iamVjdCBhcyBkYW1hZ2UgdG9vOiBieXRlcyBjb3BpZWQgdW5kZXIKLy8gdnAtY29ycnVwdC12cC1scC52MSwga2V5IGRyb3BwZWQsIGRlZmF1bHRzIGluIGl0cyBwbGFjZSwgYW5kIHRoZSBvbmUgc2VudGVuY2UgZnJvbSB0aGUgY29ycnVwdC1zdG9yZSByZWdpc3RyeS4gVGhlIGd1YXJkCi8vIGhvbGRzIHRoZSBkdXJhYmxlIGZhY3RzLCBub3QgdGhlIHNlbnRlbmNlJ3MgdGltaW5nLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgY29uc3QgYm9vdFdpdGggPSBhc3luYyAobHBSYXcpID0+IHsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKHYpID0+IHsKICAgICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcm9iZS1zZW50aW5lbCcsICdrZWVwJyk7CiAgICAgIGlmICh2ICE9PSBudWxsKSBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbHAudjEnLCB2KTsKICAgIH0sIGxwUmF3KTsKICAgIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiAyMDAwMCB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMjAwMCk7CiAgICByZXR1cm4gcC5ldmFsdWF0ZSgoKSA9PiAoewogICAgICBjb3B5OiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtY29ycnVwdC12cC1scC52MScpLAogICAgICBscDogbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWxwLnYxJyksCiAgICAgIHNlbnRpbmVsOiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtcHJvYmUtc2VudGluZWwnKSwKICAgICAgdG9hc3Q6IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpIHx8IHt9KS50ZXh0Q29udGVudCA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykudGV4dENvbnRlbnQucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpLnNsaWNlKDAsIDcwKSA6ICcnLAogICAgfSkpOwogIH07CgogIGF3YWl0IGJvb3QoKTsKCiAgLy8gMS4gQSBzdHJpbmcgd2hlcmUgdGhlIHBsYXllci1jb250cm9scyBvYmplY3Qgc2hvdWxkIGJlLgogIGNvbnN0IGFzU3RyaW5nID0gYXdhaXQgYm9vdFdpdGgoJyJqdXN0IGEgc3RyaW5nIicpOwogIGFzc2VydC5lcXVhbChhc1N0cmluZy5jb3B5LCAnImp1c3QgYSBzdHJpbmciJywgJ3RoZSB1bnJlYWRhYmxlIHBsYXllci1jb250cm9scyBieXRlcyBhcmUga2VwdCB1bmRlciB2cC1jb3JydXB0LXZwLWxwLnYxLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFzU3RyaW5nLmNvcHkpKTsKICBhc3NlcnQuZXF1YWwoYXNTdHJpbmcuc2VudGluZWwsICdrZWVwJywgJ3RoZSByZXN0IG9mIHRoZSBkZXZpY2Ugc3RvcmFnZSBpcyB1bnRvdWNoZWQnKTsKICBjb25zdCBkZWZhdWx0cyA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyB0cnkgeyBjb25zdCB2ID0gSlNPTi5wYXJzZShsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtbHAudjEnKSB8fCAnbnVsbCcpOyByZXR1cm4gISF2ICYmIHR5cGVvZiB2ID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheSh2KTsgfSBjYXRjaCAoZSkgeyByZXR1cm4gZmFsc2U7IH0gfSk7CiAgYXNzZXJ0Lm9rKGRlZmF1bHRzLCAndGhlIHBsYXllciBzdGFydHMgZnJvbSBhIGNvbnRyb2xzIG9iamVjdCBvZiBpdHMgb3duIHJhdGhlciB0aGFuIHRoZSB1bnJlYWRhYmxlIHZhbHVlJyk7CgogIC8vIDIuIEFuIGFycmF5IGlzIG5vdCBhIGNvbnRyb2xzIG9iamVjdCBlaXRoZXIuCiAgY29uc3QgYXNBcnJheSA9IGF3YWl0IGJvb3RXaXRoKCdbMSwyLDNdJyk7CiAgYXNzZXJ0LmVxdWFsKGFzQXJyYXkuY29weSwgJ1sxLDIsM10nLCAnYW4gYXJyYXkgb2YgcGxheWVyIGNvbnRyb2xzIGlzIGtlcHQgYXMgZGFtYWdlIHRvbywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhc0FycmF5LmNvcHkpKTsKCiAgLy8gMy4gQSBoZWFsdGh5IHN0b3JlIGlzIHN0aWxsIHJlYWQsIHdpdGhvdXQgYSB3b3JkLCBhbmQgaXRzIGJ5dGVzIGFyZSBsZWZ0IGFsb25lLgogIGNvbnN0IGdvb2QgPSBKU09OLnN0cmluZ2lmeSh7IHJhdGU6IDEuMjUgfSk7CiAgY29uc3QgaGVhbHRoeSA9IGF3YWl0IGJvb3RXaXRoKGdvb2QpOwogIGFzc2VydC5lcXVhbChoZWFsdGh5LmNvcHksIG51bGwsICdhIHJlYWRhYmxlIHBsYXllci1jb250cm9scyBzdG9yZSBpcyBub3QgY29waWVkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGhlYWx0aHkuY29weSkpOwogIGFzc2VydC5vayghL3BsYXllciBjb250cm9sc3xzYXZlZC9pLnRlc3QoaGVhbHRoeS50b2FzdCksICdhbmQgcmFpc2VzIG5vIG5vdGljZSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShoZWFsdGh5LnRvYXN0KSk7CiAgY29uc3Qga2VwdCA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyB0cnkgeyBjb25zdCB2ID0gSlNPTi5wYXJzZShsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtbHAudjEnKSB8fCAnbnVsbCcpOyByZXR1cm4gdiAmJiB0eXBlb2YgdiA9PT0gJ29iamVjdCcgPyB2IDogbnVsbDsgfSBjYXRjaCAoZSkgeyByZXR1cm4gbnVsbDsgfSB9KTsKICBhc3NlcnQub2soa2VwdCAmJiBrZXB0LnJhdGUgPT09IDEuMjUsICd0aGUgaGVhbHRoeSBzdG9yZSBrZWVwcyB0aGUgdmFsdWUgaXQgY2FycmllZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShrZXB0KSk7CgogIC8vIDQuIFRoZSBub3RpY2UgaXMgYSBvbmUtb2ZmLCBub3QgYSBsaW5lIG9uIGV2ZXJ5IGxvYWQuCiAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiAyMDAwMCB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDIyMDApOwogIGNvbnN0IGFnYWluID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwVG9hc3QnKSB8fCB7fSkudGV4dENvbnRlbnQgfHwgJycpOwogIGFzc2VydC5vayghL3BsYXllciBjb250cm9scy9pLnRlc3QoYWdhaW4pLCAndGhlIG5vdGljZSBpcyBzYWlkIG9uY2UsIG5vdCBvbiBldmVyeSBsb2FkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFnYWluLnNsaWNlKDAsIDYwKSkpOwogIGNvbnNvbGUubG9nKCdQQVNTIGEgd3Jvbmctc2hhcGVkIHBsYXllci1jb250cm9scyBzdG9yZSBpcyBjb3BpZWQgYW5kIGRyb3BwZWQ7IGEgaGVhbHRoeSBvbmUgaXMgbGVmdCBhbG9uZScpOwp9KTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14434-a-wrong-shaped-player-controls-store-is-copied-and-reported.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14434-a-wrong-shaped-player-controls-store-is-copied-and-reported.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.3e20586eb2.js"></script>
app-1.3e20586eb2.js 3e20586eb2
| [w16.md](lane-notes/w16.md) | 100 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.3e20586eb2.js 6b9e59ea672b00a08db3b492bbfcb9800f577051ee4b9ba250f58051ce94f763 absent"

BASEFILE_10 = "package.json 03b2b0996f943a0497a38004b5b02279d064080095f93cecd8e5abfac608ebee"
WHOLEFILE_10 = "package.json 03b2b0996f943a0497a38004b5b02279d064080095f93cecd8e5abfac608ebee 1ca1449e1991db8a05441ca2ff868d25decfe4cc9996fe8117998b93ad8c4e48"

REMOVED_BY_LANDING = r"""
  "version": "92.6.0",
"""
