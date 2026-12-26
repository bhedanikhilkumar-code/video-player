# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 173b8dc9d2aaaaa732eab25c138449c55adccfb9ce2ac62a1a936d5ab1a53b90 ad9bac0020ec92a2c10b5b2d0c38720f922b43bebb3e9cff0f4ac97cfd0709d8"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.842cacd788.js absent c759de07b2e703e178d4ee4a97c5968799ca02087016a9bd7444fcc9f62baafe"
WHOLEFILE_2 = "scripts/bundles.manifest 9be88eb691bc734a26f8cf98e0402faef6239ecb3094b76818f7897e782070cd 498e26daf52b6975eefab330c0c24d5eac261bb213d182b19440c8ba58b6c841"
BASEFILE_3 = "docs/lane-notes/w16.md a717535bf45cd2a45aad9d75da5567f58db078c8cd273d52db1bc681f9d4b7ea"
HUNKS_3 = "docs/lane-notes/w16.md 1 1809"
WHOLEFILE_4 = "docs/lane-notes.md f01de5f973e093e6cc749f40a29a78ac6674da19e264aa693c67a8ee2b292716 03c2312dc97a4d8d51b4dd7a5167cea13b428c829117f990f9620bbf3cd3c61d"
HUNKS_4 = "docs/lane-notes.md 1 1572"
WHOLEFILE_5 = "tests/round14030-the-note-live-region-is-its-words.browser.cjs absent d460011b4ca43999d048bdfc1d3b19bd1a4f39ce5e940f5542cfb195627e0dcf"
WHOLEFILE_6 = "app-1.8e6caa3dc3.js 688fee1f0a6aab871786c03376d5f1f33861b444388c33e3b5607a263cee9b3a absent"
BASEFILE_6 = "rounds/NUMBERS.md d30a312d614f7043e6d3d5c3f603d38397b83b5e22c73d5b20a638cbbd62fd40"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 74828ac7d..5af67717d 100644
--- a/index.html
+++ b/index.html
@@ -5199,7 +5199,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.8e6caa3dc3.js"></script>
+<script src="app-1.842cacd788.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index b35f6b200..85f9806b9 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1510,3 +1510,23 @@ Reaching the panel is most of the work, and the route is the app's own:
 
 The two review panels are now both measured. Neither needed an app change: both were already named correctly, and what was
 missing was anything that would notice if they stopped being.
+
+## The note's live region is its words, not the whole note
+
+The toast is the app's one channel for "something happened". It was a `div#vpToast` carrying `role="status"`,
+`aria-live="polite"` and `aria-atomic="true"`, and the Undo and Dismiss buttons were built inside it. A live region's text
+is everything inside it, so the buttons' labels joined the sentence: clearing the queue read
+
+    Queue cleared · 1 videoUndo (Alt+Z)
+
+Round 9808 had already met this - its comment says a button's label is "announced as 'Undo (Alt+Z)' before the sentence" -
+and answered it with a zero-width space so the repeat would still be spoken. That fixed the repeat, not the sentence.
+
+The region is now a span holding the words, made once with the toast and never replaced, because a live region created and
+filled in the same tick is announced by nothing. The buttons stay in the host, outside the region. Measured through the
+accessibility tree: the region is `role=status` holding "Queue cleared · 1 video", and the Undo button is its own node named
+"Undo (Alt+Z): Queue cleared · 1 video". On the base the guard reads the note's own text as
+`"Queue cleared · 1 videoUndo (Alt+Z)"` and fails there.
+
+The guard raises the note through the app's own `vpToastUndo`, the same door the clear-queue action uses, so it measures the
+component rather than one caller.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index eda553780..a959cdd1d 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 33 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 7 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 46 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 82 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 83 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 4 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTIuNzMzNjhmMTA5OC5qcyA3MzM2OGYxMDk4CmFwcC0zLjQwYzMwM2VmYjIuanMgNDBjMzAzZWZiMgphcHAtNC5iMzk0M2QyZTBlLmpzIGIzOTQzZDJlMGUKYXBwLTUuNDIxMTE0NDlhZS5qcyA0MjExMTQ0OWFlCmFwcC0xLjg0MmNhY2Q3ODguanMgODQyY2FjZDc4OAo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''Ly8gVGhlIG5vdGUgKHRvYXN0KSBpcyBhIGxpdmUgcmVnaW9uOiBpdCB0ZWxscyBhIHNjcmVlbiByZWFkZXIgdGhhdCBzb21ldGhpbmcgaGFwcGVuZWQuIEl0cyBVbmRvIGFuZCBEaXNtaXNzIGJ1dHRvbnMgc2l0Ci8vIGluc2lkZSB0aGUgc2FtZSBib3gsIGFuZCB3aGVuIHRoZSByZWdpb24gd2FzIHRoZSB3aG9sZSBib3ggdGhlaXIgbGFiZWxzIGpvaW5lZCB0aGUgcmVnaW9uJ3MgdGV4dCAtIGNsZWFyaW5nIHRoZSBxdWV1ZQovLyB3YXMgYW5ub3VuY2VkIGFzICJRdWV1ZSBjbGVhcmVkLCAxIHZpZGVvVW5kbyAoQWx0K1opIiwgdGhlIGJ1dHRvbidzIGxhYmVsIGFycml2aW5nIGFzIHBhcnQgb2YgdGhlIGFuc3dlci4gVGhpcyBndWFyZAovLyBkcml2ZXMgdGhlIGFwcCdzIG93biBjbGVhci1xdWV1ZSBhY3Rpb24gYW5kIHJlYWRzIHRoZSBub3RlJ3MgbGl2ZSByZWdpb24gb3V0IG9mIHRoZSBhY2Nlc3NpYmlsaXR5IHRyZWU6IHRoZSB3b3Jkcywgbm90Ci8vIHRoZSBidXR0b25zLCBhbmQgdGhlIFVuZG8gYnV0dG9uIHN0aWxsIHRoZXJlIGFuZCBuYW1lZC4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBhd2FpdCBib290KCk7CiAgLy8gVGhlIG5vdGUgaXMgcmFpc2VkIHRocm91Z2ggdGhlIGFwcCdzIG93biB0b2FzdCBBUEkgd2l0aCB0aGUgc2hhcGUgdGhlIGNsZWFyLXF1ZXVlIGFjdGlvbiB1c2VzOiBhIHNlbnRlbmNlIGFuZCBhbgogIC8vIFVuZG8uIERyaXZpbmcgdGhlIGJ1dHRvbiBpbnN0ZWFkIHdvdWxkIGRlcGVuZCBvbiB3aGVyZSB0aGUgcXVldWUgaGFwcGVuZWQgdG8gYmU7IHRoaXMgaXMgdGhlIGNvbXBvbmVudCdzIG93biBkb29yLgogIGNvbnN0IHJhaXNlZCA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgaWYgKHR5cGVvZiB3aW5kb3cudnBUb2FzdFVuZG8gIT09ICdmdW5jdGlvbicpIHJldHVybiAnbm8gdnBUb2FzdFVuZG8nOwogICAgd2luZG93LnZwVG9hc3RVbmRvKCdRdWV1ZSBjbGVhcmVkIFx1MDBiNyAxIHZpZGVvJywgZnVuY3Rpb24gKCkge30pOwogICAgcmV0dXJuICdyYWlzZWQnOwogIH0pOwogIGFzc2VydC5lcXVhbChyYWlzZWQsICdyYWlzZWQnLCAndGhlIGFwcCByYWlzZXMgYW4gdW5kbyBub3RlIHRocm91Z2ggaXRzIG93biB0b2FzdCBBUEknKTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB7CiAgICBjb25zdCB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwVG9hc3QnKTsKICAgIHJldHVybiAhIXQgJiYgISF0LnF1ZXJ5U2VsZWN0b3IoJy52cC11bmRvJyk7CiAgfSwgbnVsbCwgeyB0aW1lb3V0OiAxNTAwMCB9KTsKCiAgY29uc3QgY2RwID0gYXdhaXQgcC5jb250ZXh0KCkubmV3Q0RQU2Vzc2lvbihwKTsKICBhd2FpdCBjZHAuc2VuZCgnQWNjZXNzaWJpbGl0eS5lbmFibGUnKTsKICBjb25zdCBheE9mID0gYXN5bmMgKHNlbGVjdG9yKSA9PiB7CiAgICBjb25zdCBkb2MgPSBhd2FpdCBjZHAuc2VuZCgnRE9NLmdldERvY3VtZW50JywgeyBkZXB0aDogLTEgfSk7CiAgICBjb25zdCBub2RlID0gYXdhaXQgY2RwLnNlbmQoJ0RPTS5xdWVyeVNlbGVjdG9yJywgeyBub2RlSWQ6IGRvYy5yb290Lm5vZGVJZCwgc2VsZWN0b3IgfSk7CiAgICBpZiAoIW5vZGUubm9kZUlkKSByZXR1cm4gbnVsbDsKICAgIGNvbnN0IHRyZWUgPSBhd2FpdCBjZHAuc2VuZCgnQWNjZXNzaWJpbGl0eS5nZXRQYXJ0aWFsQVhUcmVlJywgeyBub2RlSWQ6IG5vZGUubm9kZUlkLCBmZXRjaFJlbGF0aXZlczogZmFsc2UgfSk7CiAgICBjb25zdCBuID0gKHRyZWUubm9kZXMgfHwgW10pWzBdIHx8IHt9OwogICAgcmV0dXJuIHsgaWdub3JlZDogISFuLmlnbm9yZWQsIHJvbGU6IG4ucm9sZSAmJiBuLnJvbGUudmFsdWUsIG5hbWU6IG4ubmFtZSAmJiBuLm5hbWUudmFsdWUgfTsKICB9OwoKICBjb25zdCB0b2FzdCA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0Jyk7CiAgICBjb25zdCByZWdpb24gPSB0LnF1ZXJ5U2VsZWN0b3IoJ1tyb2xlPXN0YXR1c10sIFthcmlhLWxpdmVdJyk7CiAgICBjb25zdCB1bmRvID0gdC5xdWVyeVNlbGVjdG9yKCcudnAtdW5kbycpOwogICAgcmV0dXJuIHsKICAgICAgaG9zdFRleHQ6ICh0LnRleHRDb250ZW50IHx8ICcnKS50cmltKCksCiAgICAgIHJlZ2lvbklkOiByZWdpb24gPyAocmVnaW9uLmlkIHx8ICcobm8gaWQpJykgOiBudWxsLAogICAgICByZWdpb25Jc0hvc3Q6IHJlZ2lvbiA9PT0gdCwKICAgICAgcmVnaW9uVGV4dDogcmVnaW9uID8gKHJlZ2lvbi50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpIDogbnVsbCwKICAgICAgdW5kb0xhYmVsOiB1bmRvID8gKHVuZG8uZ2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJykgfHwgdW5kby50ZXh0Q29udGVudCB8fCAnJykgOiBudWxsLAogICAgfTsKICB9KTsKICBhc3NlcnQuZXF1YWwodG9hc3QucmVnaW9uSXNIb3N0LCBmYWxzZSwKICAgICd0aGUgbm90ZVwncyBsaXZlIHJlZ2lvbiBpcyBpdHMgd29yZHMsIG5vdCB0aGUgd2hvbGUgbm90ZTogb24gdGhlIGJhc2UgdGhlIG5vdGUgaXRzZWxmIHdhcyB0aGUgcmVnaW9uIGFuZCBpdHMgdGV4dCByZWFkICcKICAgICsgSlNPTi5zdHJpbmdpZnkodG9hc3QuaG9zdFRleHQpKTsKICBhc3NlcnQub2sodG9hc3QucmVnaW9uSWQsICd0aGUgbm90ZSBjYXJyaWVzIGEgbGl2ZSByZWdpb24gaW5zaWRlIGl0LCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHRvYXN0KSk7CiAgYXNzZXJ0Lm9rKHRvYXN0LnVuZG9MYWJlbCwgJ3RoZSBub3RlIGNhcnJpZXMgaXRzIFVuZG8gYnV0dG9uLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHRvYXN0KSk7CiAgYXNzZXJ0Lm9rKCEvdW5kby9pLnRlc3QodG9hc3QucmVnaW9uVGV4dCB8fCAnJyksCiAgICAndGhlIGxpdmUgcmVnaW9uIGhvbGRzIHRoZSB3b3JkcyBvbmx5LCBub3QgdGhlIFVuZG8gYnV0dG9uIGxhYmVsLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHRvYXN0LnJlZ2lvblRleHQpKTsKICAvLyBBIGxpdmUgcmVnaW9uJ3MgbmFtZSBjb21lcyBmcm9tIGF1dGhvciBsYWJlbHMsIG5vdCBmcm9tIGl0cyB3b3Jkcywgc28gd2hhdCBhIHJlYWRlciBoZWFycyBpcyB0aGUgcmVnaW9uJ3Mgb3duIHRleHQKICAvLyBpbnNpZGUgdGhlIHRyZWUuIFRoZSBjaGVjayBpcyB0aGUgb25lIHRoYXQgbWF0dGVyczogdGhlIHJlZ2lvbiBob2xkcyB0aGUgc2VudGVuY2UsIGFuZCB0aGUgYnV0dG9uIGlzIG5vdCBpbnNpZGUgaXQuCiAgY29uc3QgcmVnaW9uID0gYXdhaXQgYXhPZignI3ZwVG9hc3QgW3JvbGU9c3RhdHVzXSwgI3ZwVG9hc3QgW2FyaWEtbGl2ZV0nKTsKICBhc3NlcnQub2socmVnaW9uICYmIHJlZ2lvbi5yb2xlID09PSAnc3RhdHVzJywgJ3RoZSBub3RlIGNhcnJpZXMgYSBzdGF0dXMgcmVnaW9uLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHJlZ2lvbikpOwogIGFzc2VydC5lcXVhbChyZWdpb24uaWdub3JlZCwgZmFsc2UsICd0aGUgbm90ZVwncyBzdGF0dXMgcmVnaW9uIGlzIGluIHRoZSBhY2Nlc3NpYmlsaXR5IHRyZWUsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkocmVnaW9uKSk7CiAgYXNzZXJ0Lm9rKCEvdW5kby9pLnRlc3QodG9hc3QucmVnaW9uVGV4dCB8fCAnJyksCiAgICAndGhlIHN0YXR1cyByZWdpb24gaG9sZHMgdGhlIHdvcmRzIG9ubHksIG5vdCB0aGUgVW5kbyBidXR0b24gbGFiZWwsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkodG9hc3QucmVnaW9uVGV4dCkpOwogIGNvbnN0IHVuZG8gPSBhd2FpdCBheE9mKCcjdnBUb2FzdCAudnAtdW5kbycpOwogIGFzc2VydC5vayh1bmRvICYmIHVuZG8ubmFtZSAmJiAvdW5kby9pLnRlc3QodW5kby5uYW1lKSwgJ3RoZSBVbmRvIGJ1dHRvbiBpcyBzdGlsbCB0aGVyZSBhbmQgc3RpbGwgbmFtZWQsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkodW5kbykpOwogIGNvbnNvbGUubG9nKCdyZWdpb249JyArIEpTT04uc3RyaW5naWZ5KHJlZ2lvbikgKyAnIHRleHQ9JyArIEpTT04uc3RyaW5naWZ5KHRvYXN0LnJlZ2lvblRleHQpICsgJyB1bmRvPScgKyBKU09OLnN0cmluZ2lmeSh1bmRvKSk7CiAgY29uc29sZS5sb2coJ1BBU1MgdGhlIG5vdGVcJ3MgbGl2ZSByZWdpb24gY2FycmllcyBpdHMgd29yZHMsIGFuZCB0aGUgVW5kbyBidXR0b24gc3RheXMgb3V0c2lkZSBpdCcpOwp9KTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14030-the-note-live-region-is-its-words.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14030-the-note-live-region-is-its-words.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
<script src="app-1.8e6caa3dc3.js"></script>
app-1.8e6caa3dc3.js 8e6caa3dc3
| [w16.md](lane-notes/w16.md) | 82 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

BASEFILE_7 = "package.json 856553bd8186e7bf702aa38168661eb16ea39ad872869e08326e3f4170408090"
WHOLEFILE_7 = "package.json 856553bd8186e7bf702aa38168661eb16ea39ad872869e08326e3f4170408090 245e2739ddff529dc52d6fc731d43a21708044615886582b27c1141a551663e5"

REMOVED_BY_LANDING = r"""
  "version": "76.5.0",
"""
