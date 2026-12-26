# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 0add47b7cdaafafee332b81cc3a6603867b35f2687dda7d085593e9a5a6cf87e 4f26b9e84be55de85c0d20af5f1c150e8b0bb4705922b1db5ad1c5a830c06d4b"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.925a86ff1c.js absent 470ddf6e7add0f229deb7e5ef0471d80f38564c5810ec4c16daadb97b69aa825"
WHOLEFILE_2 = "scripts/bundles.manifest c22308fb92b4a88e6989d58640a799a8164b0ff86db9a0bba08347ffa59684c1 6f2cd10fc84a63d87ade994c15ab152922c164edcf7eb566c778d0f11fd673b0"
WHOLEFILE_3 = "tests/round14576-a-wrong-shaped-plan-review-and-today-store-is-copied-and-reported.browser.cjs absent 799adcda1ef04bde8003a7335018ad47a0a9da042d7b0049ce2884baca673078"
BASEFILE_4 = "docs/lane-notes/w16.md 5008516ef528f520d5297aebf910350b67acf8914afd74a8e66a97767c577fa3"
HUNKS_4 = "docs/lane-notes/w16.md 1 2003"
WHOLEFILE_5 = "docs/lane-notes.md 70d4131b8aa9eed2a8a23b707534ec7910342e845e69478be0aa5f84b2068913 b46e8e5a18c7718f78bf20224a22e3d15e24b8b2e0dff02b55980ccab7f6e483"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md baaf9067583de92d2d4a4682b43333b69cbe2be01b712456466e43ee52b56814"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index de03b738f..721d5e747 100644
--- a/index.html
+++ b/index.html
@@ -5258,7 +5258,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.525878b8c2.js"></script>
+<script src="app-1.925a86ff1c.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 7b799d54d..282d1f2f3 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1910,3 +1910,21 @@ corrupt-store registry.
 The guard names all three stores: for each one the exact bytes are copied, the rest of the device storage is untouched
 and the app starts from a map of its own. It also holds that an array is damage, that a healthy store is still read with
 no copy and no notice, and that the notice is not repeated on the next load.
+
+## The plan, the review queue and today's list of the wrong shape are copied and reported at boot
+
+The library got this rule in 14370, the settings store in 14409, the player controls in 14434, the chapters store in
+14477 and the tags, search-history and saved-search stores in 14510; these three had the same gap. Measured with the page
+at 390x844: with `vp-plan.v1`, `vp-review.v1` or `vp-today.v1` set to `"just a string"` - or to `[1,2,3]` - the app booted
+with the saved plan, review queue and day gone, wrote no console error, and said nothing. A store that does not parse at
+all behaves better: copy under `vp-corrupt-<key>`, one sentence, an empty map.
+
+The boot scan that walks every `vp-` store treated only JSON that fails to parse as damage, so a value that parses to a
+string or an array sailed through and was read as "nothing saved yet". It now treats those three stores as damage when
+they are not a plain object, and sends them down the path that already exists: copy the raw bytes under
+`vp-corrupt-<key>`, drop the key, carry on with an empty map, and let `announce9388` build the one sentence from the
+corrupt-store registry.
+
+The guard names all three stores: for each one the exact bytes are copied, the rest of the device storage is untouched
+and the app starts from a map of its own. It also holds that an array is damage, that a healthy store is still read with
+no copy and no notice, and that the notice is not repeated on the next load.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 182926cc8..807dbe7c5 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -43,7 +43,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 64 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 103 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 104 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 14 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuOTI1YTg2ZmYxYy5qcyA5MjVhODZmZjFjCmFwcC0yLjZmYzQ1YzU1MWUuanMgNmZjNDVjNTUxZQphcHAtMy4yZTBhNGJhOTM2LmpzIDJlMGE0YmE5MzYKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhlIHNhbWUgZ2FwIGluIHRocmVlIG1vcmUgc3RvcmVzOiB2cC1wbGFuLnYxICh0aGUgc3R1ZHkgcGxhbiksIHZwLXJldmlldy52MSAodGhlIHJldmlldyBxdWV1ZSkgYW5kCi8vIHZwLXRvZGF5LnYxICh0b2RheSdzIGxpc3QpIGVhY2ggcGFyc2UgYXMgSlNPTiBidXQgYXJlIHJlYWQgYXMgIm5vdGhpbmcgc2F2ZWQgeWV0IiB3aGVuIHRoZXkgaG9sZCBhbnl0aGluZyBidXQKLy8gYSBwbGFpbiBvYmplY3QgLSB0aGUgc2F2ZWQgcGxhbiwgcXVldWUgYW5kIGRheSB2YW5pc2hlZCBmcm9tIHRoZSBhcHAgd2l0aCBubyB3b3JkIC0gd2hpbGUgYSBzdG9yZSB0aGF0IGRvZXMKLy8gbm90IHBhcnNlIGF0IGFsbCBrZXB0IGEgY29weSBhbmQgc2FpZCBzby4gVGhlIGJvb3Qgc2NhbiBub3cgdHJlYXRzIHRob3NlIHRocmVlIGFzIGRhbWFnZSB0b286IGJ5dGVzIGNvcGllZAovLyB1bmRlciB2cC1jb3JydXB0LTxrZXk+LCBrZXkgZHJvcHBlZCwgYW4gZW1wdHkgbWFwIGluIGl0cyBwbGFjZSwgYW5kIHRoZSBvbmUgc2VudGVuY2UgZnJvbSB0aGUgY29ycnVwdC1zdG9yZQovLyByZWdpc3RyeS4gVGhlIGd1YXJkIGhvbGRzIHRoZSBkdXJhYmxlIGZhY3RzLCBub3QgdGhlIHNlbnRlbmNlJ3MgdGltaW5nLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgY29uc3QgS0VZUyA9IFsndnAtcGxhbi52MScsICd2cC1yZXZpZXcudjEnLCAndnAtdG9kYXkudjEnXTsKICBjb25zdCBib290V2l0aCA9IGFzeW5jIChrZXksIHJhdykgPT4gewogICAgYXdhaXQgcC5ldmFsdWF0ZSgoW2ssIHZdKSA9PiB7CiAgICAgIGxvY2FsU3RvcmFnZS5jbGVhcigpOwogICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJvYmUtc2VudGluZWwnLCAna2VlcCcpOwogICAgICBpZiAodiAhPT0gbnVsbCkgbG9jYWxTdG9yYWdlLnNldEl0ZW0oaywgdik7CiAgICB9LCBba2V5LCByYXddKTsKICAgIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiAyMDAwMCB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTUwMCk7CiAgICByZXR1cm4gcC5ldmFsdWF0ZSgoaykgPT4gKHsKICAgICAgY29weTogbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWNvcnJ1cHQtJyArIGspLAogICAgICBzZW50aW5lbDogbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLXByb2JlLXNlbnRpbmVsJyksCiAgICAgIHRvYXN0OiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwVG9hc3QnKSB8fCB7fSkudGV4dENvbnRlbnQgPyBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpLnRleHRDb250ZW50LnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKS5zbGljZSgwLCA5MCkgOiAnJywKICAgIH0pLCBrZXkpOwogIH07CiAgY29uc3Qgc2hhcGVPayA9IChrKSA9PiBwLmV2YWx1YXRlKChrZXkpID0+IHsKICAgIGNvbnN0IHJhdyA9IGxvY2FsU3RvcmFnZS5nZXRJdGVtKGtleSk7CiAgICBpZiAocmF3ID09PSBudWxsKSByZXR1cm4gdHJ1ZTsKICAgIHRyeSB7IGNvbnN0IHYgPSBKU09OLnBhcnNlKHJhdyk7IHJldHVybiAhIXYgJiYgdHlwZW9mIHYgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KHYpOyB9IGNhdGNoIChlKSB7IHJldHVybiBmYWxzZTsgfQogIH0sIGspOwoKICBhd2FpdCBib290KCk7CgogIC8vIDEuIEEgc3RyaW5nIHdoZXJlIGVhY2ggb2YgdGhlIHRocmVlIG1hcHMgc2hvdWxkIGJlLgogIGZvciAoY29uc3QgayBvZiBLRVlTKSB7CiAgICBjb25zdCByID0gYXdhaXQgYm9vdFdpdGgoaywgJyJqdXN0IGEgc3RyaW5nIicpOwogICAgYXNzZXJ0LmVxdWFsKHIuY29weSwgJyJqdXN0IGEgc3RyaW5nIicsICd0aGUgdW5yZWFkYWJsZSBieXRlcyBvZiAnICsgayArICcgYXJlIGtlcHQgdW5kZXIgdnAtY29ycnVwdC0nICsgayArICcsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoci5jb3B5KSk7CiAgICBhc3NlcnQuZXF1YWwoci5zZW50aW5lbCwgJ2tlZXAnLCAndGhlIHJlc3Qgb2YgdGhlIGRldmljZSBzdG9yYWdlIGlzIHVudG91Y2hlZCBmb3IgJyArIGspOwogICAgYXNzZXJ0Lm9rKGF3YWl0IHNoYXBlT2soayksICd0aGUgYXBwIHN0YXJ0cyBmcm9tIGEgbWFwIG9mIGl0cyBvd24gZm9yICcgKyBrICsgJyByYXRoZXIgdGhhbiB0aGUgdW5yZWFkYWJsZSB2YWx1ZScpOwogIH0KCiAgLy8gMi4gQW4gYXJyYXkgaXMgbm90IGEgbWFwIGVpdGhlciAtIG9uZSBvZiB0aGUgdGhyZWUsIHRvIGhvbGQgdGhlIHJ1bGUgcmF0aGVyIHRoYW4gdGhlIGNvdW50LgogIGNvbnN0IGFzQXJyYXkgPSBhd2FpdCBib290V2l0aCgndnAtcGxhbi52MScsICdbMSwyLDNdJyk7CiAgYXNzZXJ0LmVxdWFsKGFzQXJyYXkuY29weSwgJ1sxLDIsM10nLCAnYW4gYXJyYXkgb2YgcGxhbiByb3dzIGlzIGtlcHQgYXMgZGFtYWdlIHRvbywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhc0FycmF5LmNvcHkpKTsKCiAgLy8gMy4gQSBoZWFsdGh5IHN0b3JlIGlzIHN0aWxsIHJlYWQsIGlzIG5vdCBjb3BpZWQsIGFuZCByYWlzZXMgbm8gbm90aWNlLgogIGNvbnN0IGdvb2QgPSBhd2FpdCBib290V2l0aCgndnAtcGxhbi52MScsIEpTT04uc3RyaW5naWZ5KHsgJ3Byb2JlLm1wNCc6IHsgcm93czogWydvbmUnXSB9IH0pKTsKICBhc3NlcnQuZXF1YWwoZ29vZC5jb3B5LCBudWxsLCAnYSByZWFkYWJsZSBzdG9yZSBpcyBub3QgY29waWVkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGdvb2QuY29weSkpOwogIGFzc2VydC5vayghL3JlY292ZXJlZC9pLnRlc3QoZ29vZC50b2FzdCksICdhbmQgcmFpc2VzIG5vIG5vdGljZSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShnb29kLnRvYXN0KSk7CgogIC8vIDQuIFRoZSBub3RpY2UgaXMgYSBvbmUtb2ZmLCBub3QgYSBsaW5lIG9uIGV2ZXJ5IGxvYWQuCiAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiAyMDAwMCB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE1MDApOwogIGNvbnN0IGFnYWluID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwVG9hc3QnKSB8fCB7fSkudGV4dENvbnRlbnQgfHwgJycpOwogIGFzc2VydC5vayghL3JlY292ZXJlZC9pLnRlc3QoYWdhaW4pLCAndGhlIG5vdGljZSBpcyBzYWlkIG9uY2UsIG5vdCBvbiBldmVyeSBsb2FkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFnYWluLnNsaWNlKDAsIDYwKSkpOwoKICBjb25zb2xlLmxvZygnUEFTUyBhIHdyb25nLXNoYXBlZCBwbGFuLCByZXZpZXcgb3IgdG9kYXkgc3RvcmUgaXMgY29waWVkIGFuZCBkcm9wcGVkOyBhIGhlYWx0aHkgb25lIGlzIGxlZnQgYWxvbmUnKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14576-a-wrong-shaped-plan-review-and-today-store-is-copied-and-reported.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14576-a-wrong-shaped-plan-review-and-today-store-is-copied-and-reported.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.525878b8c2.js"></script>
app-1.525878b8c2.js 525878b8c2
| [w16.md](lane-notes/w16.md) | 103 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.525878b8c2.js 9a4442f10995c6b7eeea7738dfd0e96015c90ba9fbf9112f1b7975d71ed7ddb9 absent"
