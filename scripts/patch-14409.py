# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 80161999a03028efa96f4caf2002d878d67e1b06ec70394a4a27e6d11bf9bfaa 343421d345fe7eeeb7762318b15405c0917219c576daf2e3e165e3b701a133ca"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.3e20586eb2.js absent 6b9e59ea672b00a08db3b492bbfcb9800f577051ee4b9ba250f58051ce94f763"
WHOLEFILE_2 = "scripts/bundles.manifest 65786488be6452f516a06106833459c0b9d2409a1879263e78b6a9df5f2f42ed 1bcee3dac3391e7110d45bb1508263f2e590dac6d6abe9cf8560308112d782dc"
WHOLEFILE_3 = "tests/round14409-a-wrong-shaped-settings-store-is-copied-and-reported.browser.cjs absent 453a9fad3f95c712dab8cf13bc09c78668c1df21cf1574096be1806865a2301e"
BASEFILE_4 = "docs/lane-notes/w16.md e4c49d5f919fc004603e26bd426886e65d300dea929ee30db53a62958cf5e51f"
HUNKS_4 = "docs/lane-notes/w16.md 1 1920"
WHOLEFILE_5 = "docs/lane-notes.md dd213ecfe165b70afda5d007d120e32249fbfd52d7e3e6a155d3c3f19f34bf49 bf61b05a4431a863ac42e91784e3b467af1ce6649f44fe48e28cd74d5ec7d7b6"
HUNKS_5 = "docs/lane-notes.md 1 1575"
BASEFILE_6 = "rounds/NUMBERS.md ab44196fa2e435e32fce557ea575af09bc8c2df5ade902a2ecb2c7079bcc763f"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 2da1d6765..c7b476e2c 100644
--- a/index.html
+++ b/index.html
@@ -5258,7 +5258,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.fcf169fe1b.js"></script>
+<script src="app-1.3e20586eb2.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 28df7cff0..808677321 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1841,3 +1841,20 @@ The other stores were checked too: a store that does not parse gives its own not
 the wrong shape is silent for those keys as well, which is the same gap in each store's own reader - this round fixes the
 library, where the bytes are worth the most, and the rest are follow-ups rather than one shared helper, because each store
 validates its own shape.
+
+## A settings store of the wrong shape is copied and reported at boot
+
+The library got this rule in round 14370; the settings store had the same gap. Measured with the page at 390x844: with
+`vp-prefs.v1` set to `"just a string"` - or to `[1,2,3]` - the app booted on its defaults, wrote no console error, and said
+nothing. The bytes stayed in the store, but the person's language, theme and switches were silently not read, and nothing
+told them. A store that does not parse at all behaves better: copy under `vp-corrupt-<key>`, one sentence, fresh start.
+
+The boot scan that walks every `vp-` store treated only JSON that fails to parse as damage, so a value that parses to a
+string or an array sailed through and was read as "no settings yet". It now treats a `vp-prefs.v1` that is not a plain
+object as damage too, and sends it down the path that already exists: copy the raw bytes under
+`vp-corrupt-vp-prefs.v1`, drop the key, carry on with the app's own defaults, and let `announce9388` build the one sentence
+from the corrupt-store registry.
+
+The guard holds the durable facts rather than the sentence's timing: the exact bytes are copied, the app boots, it starts
+from a settings object of its own, the rest of the device storage is untouched, the notice is not repeated on the next
+load, and a healthy store is still read with its language honoured and no notice.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index d99211361..28a404f90 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 60 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 99 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 100 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 14 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuM2UyMDU4NmViMi5qcyAzZTIwNTg2ZWIyCmFwcC0yLjQwNzcyZTIzMWUuanMgNDA3NzJlMjMxZQphcHAtMy5hMzU2MDFlZDE5LmpzIGEzNTYwMWVkMTkKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhlIHNhbWUgZ2FwIHRoZSBsaWJyYXJ5IGhhZCwgb25lIHN0b3JlIG92ZXI6IGEgdnAtcHJlZnMudjEgdGhhdCBwYXJzZXMgYXMgSlNPTiBidXQgaXMgbm90IGFuIG9iamVjdCB3YXMgcmVhZCBhcyAibm8KLy8gc2V0dGluZ3MgeWV0IiAtIHRoZSBhcHAgb3BlbmVkIG9uIGRlZmF1bHRzIHdpdGggbm8gd29yZCAtIHdoaWxlIGEgc3RvcmUgdGhhdCBkb2VzIG5vdCBwYXJzZSBhdCBhbGwga2VwdCBhIGNvcHkgYW5kIHNhaWQKLy8gc28uIFRoZSBib290IHNjYW4gdGhhdCB3YWxrcyBldmVyeSB2cC0gc3RvcmUgbm93IHRyZWF0cyBhIHByZWZzIHZhbHVlIHRoYXQgaXMgbm90IGEgcGxhaW4gb2JqZWN0IGFzIGRhbWFnZSB0b286IGJ5dGVzCi8vIGNvcGllZCB1bmRlciB2cC1jb3JydXB0LXZwLXByZWZzLnYxLCBrZXkgZHJvcHBlZCwgZGVmYXVsdHMgaW4gaXRzIHBsYWNlLCBhbmQgdGhlIG9uZSBzZW50ZW5jZSBmcm9tIHRoZSBjb3JydXB0LXN0b3JlCi8vIHJlZ2lzdHJ5LiBUaGlzIGd1YXJkIGhvbGRzIHRoZSBkdXJhYmxlIGZhY3RzLCBub3QgdGhlIHNlbnRlbmNlJ3MgdGltaW5nLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgY29uc3QgYm9vdFdpdGggPSBhc3luYyAocHJlZnNSYXcsIHNlZWQpID0+IHsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKFt2LCBzXSkgPT4gewogICAgICBsb2NhbFN0b3JhZ2UuY2xlYXIoKTsKICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXByb2JlLXNlbnRpbmVsJywgJ2tlZXAnKTsKICAgICAgaWYgKHMpIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgcyk7CiAgICAgIGlmICh2ICE9PSBudWxsKSBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJlZnMudjEnLCB2KTsKICAgIH0sIFtwcmVmc1Jhdywgc2VlZCB8fCBudWxsXSk7CiAgICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDIwMDApOwogICAgcmV0dXJuIHAuZXZhbHVhdGUoKCkgPT4gKHsKICAgICAgY29weTogbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWNvcnJ1cHQtdnAtcHJlZnMudjEnKSwKICAgICAgcHJlZnM6IGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1wcmVmcy52MScpLAogICAgICBzZW50aW5lbDogbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLXByb2JlLXNlbnRpbmVsJyksCiAgICAgIGxhbmc6IGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5nZXRBdHRyaWJ1dGUoJ2xhbmcnKSB8fCAnJywKICAgICAgdG9hc3Q6IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpIHx8IHt9KS50ZXh0Q29udGVudCA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykudGV4dENvbnRlbnQucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpLnNsaWNlKDAsIDcwKSA6ICcnLAogICAgfSkpOwogIH07CgogIGF3YWl0IGJvb3QoKTsKCiAgLy8gMS4gQSBzdHJpbmcgd2hlcmUgdGhlIHNldHRpbmdzIG9iamVjdCBzaG91bGQgYmUuCiAgY29uc3QgYXNTdHJpbmcgPSBhd2FpdCBib290V2l0aCgnImp1c3QgYSBzdHJpbmciJyk7CiAgYXNzZXJ0LmVxdWFsKGFzU3RyaW5nLmNvcHksICcianVzdCBhIHN0cmluZyInLCAndGhlIHVucmVhZGFibGUgc2V0dGluZ3MgYnl0ZXMgYXJlIGtlcHQgdW5kZXIgdnAtY29ycnVwdC12cC1wcmVmcy52MSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhc1N0cmluZy5jb3B5KSk7CiAgYXNzZXJ0LmVxdWFsKGFzU3RyaW5nLnNlbnRpbmVsLCAna2VlcCcsICd0aGUgcmVzdCBvZiB0aGUgZGV2aWNlIHN0b3JhZ2UgaXMgdW50b3VjaGVkJyk7CiAgY29uc3QgZGVmYXVsdHMgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgdHJ5IHsgY29uc3QgdiA9IEpTT04ucGFyc2UobG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLXByZWZzLnYxJykgfHwgJ251bGwnKTsgcmV0dXJuICEhdiAmJiB0eXBlb2YgdiA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkodik7IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIGZhbHNlOyB9IH0pOwogIGFzc2VydC5vayhkZWZhdWx0cywgJ3RoZSBhcHAgc3RhcnRzIGZyb20gYSBzZXR0aW5ncyBvYmplY3Qgb2YgaXRzIG93biByYXRoZXIgdGhhbiB0aGUgdW5yZWFkYWJsZSB2YWx1ZScpOwoKICAvLyAyLiBBbiBhcnJheSBpcyBub3QgYSBzZXR0aW5ncyBvYmplY3QgZWl0aGVyLgogIGNvbnN0IGFzQXJyYXkgPSBhd2FpdCBib290V2l0aCgnWzEsMiwzXScpOwogIGFzc2VydC5lcXVhbChhc0FycmF5LmNvcHksICdbMSwyLDNdJywgJ2FuIGFycmF5IG9mIHNldHRpbmdzIGlzIGtlcHQgYXMgZGFtYWdlIHRvbywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhc0FycmF5LmNvcHkpKTsKCiAgLy8gMy4gQSBoZWFsdGh5IHNldHRpbmdzIHN0b3JlIGlzIHN0aWxsIHJlYWQsIHdpdGhvdXQgYSB3b3JkLCBhbmQgaXRzIGxhbmd1YWdlIGlzIGhvbm91cmVkLgogIGNvbnN0IGhlYWx0aHkgPSBhd2FpdCBib290V2l0aChKU09OLnN0cmluZ2lmeSh7IGxhbmc6ICdoaScsIHRoZW1lOiAnYXV0bycgfSkpOwogIGFzc2VydC5lcXVhbChoZWFsdGh5LmNvcHksIG51bGwsICdhIHJlYWRhYmxlIHNldHRpbmdzIHN0b3JlIGlzIG5vdCBjb3BpZWQsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoaGVhbHRoeS5jb3B5KSk7CiAgYXNzZXJ0Lm9rKCEvcHJlZnN8c2V0dGluZ3MvaS50ZXN0KGhlYWx0aHkudG9hc3QpLCAnYW5kIHJhaXNlcyBubyBub3RpY2UsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoaGVhbHRoeS50b2FzdCkpOwogIGNvbnN0IGhpbmRpID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiAvW1x1MDkwMC1cdTA5N0ZdLy50ZXN0KGRvY3VtZW50LmJvZHkuaW5uZXJUZXh0IHx8ICcnKSk7CiAgYXNzZXJ0Lm9rKGhpbmRpLCAndGhlIHNhdmVkIGxhbmd1YWdlIGlzIHN0aWxsIGhvbm91cmVkIG9uIGEgaGVhbHRoeSBzdG9yZScpOwoKICAvLyA0LiBUaGUgbm90aWNlIGlzIGEgb25lLW9mZiwgbm90IGEgbGluZSBvbiBldmVyeSBsb2FkLgogIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgyMjAwKTsKICBjb25zdCBhZ2FpbiA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykgfHwge30pLnRleHRDb250ZW50IHx8ICcnKTsKICBhc3NlcnQub2soIS9wcmVmc3xzZXR0aW5ncy9pLnRlc3QoYWdhaW4pLCAndGhlIG5vdGljZSBpcyBzYWlkIG9uY2UsIG5vdCBvbiBldmVyeSBsb2FkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFnYWluLnNsaWNlKDAsIDYwKSkpOwogIGNvbnNvbGUubG9nKCdQQVNTIGEgd3Jvbmctc2hhcGVkIHNldHRpbmdzIHN0b3JlIGlzIGNvcGllZCBhbmQgZHJvcHBlZDsgYSBoZWFsdGh5IG9uZSBpcyByZWFkIGFuZCBpdHMgbGFuZ3VhZ2UgaG9ub3VyZWQnKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14409-a-wrong-shaped-settings-store-is-copied-and-reported.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14409-a-wrong-shaped-settings-store-is-copied-and-reported.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.fcf169fe1b.js"></script>
app-1.fcf169fe1b.js fcf169fe1b
| [w16.md](lane-notes/w16.md) | 99 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.fcf169fe1b.js 2be06b2aa4885ad355a3d5fca207e5c9a85a9de65a8a8003e3189676112fb3ce absent"

BASEFILE_10 = "package.json 7e529f87b46fab5f4d9c75f54509a9af8af0c56e8ba6a1c59c5150b4178f33f1"
WHOLEFILE_10 = "package.json 7e529f87b46fab5f4d9c75f54509a9af8af0c56e8ba6a1c59c5150b4178f33f1 03b2b0996f943a0497a38004b5b02279d064080095f93cecd8e5abfac608ebee"

REMOVED_BY_LANDING = r"""
  "version": "92.5.0",
"""
