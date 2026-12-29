# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round14288-the-format-picker-names-every-format-apart.browser.cjs absent eac5a94b2bf0846565c9fae0eb2dfcf6f214c128e46c7fd9abc0b145fcd92bbc"
BASEFILE_1 = "docs/lane-notes/w16.md 54da226c7c15417afcb61a8267c01ed0dec27be5b7ec4ffb85ea1b65eff43fe6"
HUNKS_1 = "docs/lane-notes/w16.md 1 1737"
WHOLEFILE_2 = "docs/lane-notes.md 3d865000b063b5ed27f2c4cfd6f03c362a7e98337738c045151d95cbe5660f5a 0113aba554549290e6ed3ca14a654d158e100feccf0f595c23e47a5e0e7483ca"
HUNKS_2 = "docs/lane-notes.md 1 1573"
BASEFILE_3 = "rounds/NUMBERS.md 3a389e88f2705bde4c395d91f0278943d071f89c105cdfeae18c7611b81dfe83"
HUNK_1 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index e3698378e..222998323 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1732,3 +1732,19 @@ base failure. Mutating the queue so a finished row counts as a failure turns it
 
 The guard is also the first one in this lane that drives a whole batch through a stub server that fails one address and
 answers the rest with a finished file, which is what the queue needs before a row can be marked done.
+
+## The format picker names every format apart
+
+The downloader's quality picker is a select built from whatever the server sent, so two things have to stay true for it to
+be usable without sight: no two options may read the same, and a server that sends no formats must still leave a picker that
+works. Measured on the page: two 1080p formats of different containers read "1080p mp4" and "1080p webm", a video-only 1080p
+reads "1080p mp4 + audio merge", the automatic choice leads the list, and an empty format list leaves exactly one option,
+"Best available (auto)", with the card still saying it is ready to download.
+
+Nothing was broken, so this is a regression pin rather than a repair and the lane says so: there is no red on the base. The
+red it can produce is a mutation - collapsing the option text so the container, codec and size drop out makes two formats
+read "1080p" and turns it red on "no two options read the same".
+
+Also measured in the same pass and left alone, because both were already right: the sites list's failure line ("The list
+could not be loaded. Your link may still work - try it.") sits in a role=status region, and the queue's own announcement
+region is in the page before the first row fails (round 14267).
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 1c8b0e3fd..3cef7d3d5 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 9 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 52 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 93 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 94 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 12 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F0 = base64.b64decode(r'''Ly8gVGhlIGRvd25sb2FkZXIncyBmb3JtYXQgcGlja2VyIGlzIGEgc2VsZWN0IHdob3NlIG9wdGlvbnMgY29tZSBmcm9tIHdoYXRldmVyIHRoZSBzZXJ2ZXIgc2VudC4gVHdvIHRoaW5ncyBoYXZlIHRvIHN0YXkgdHJ1ZQovLyBmb3IgaXQgdG8gYmUgdXNhYmxlIHdpdGhvdXQgc2lnaHQ6IG5vIHR3byBvcHRpb25zIG1heSByZWFkIHRoZSBzYW1lLCBhbmQgYSBzZXJ2ZXIgdGhhdCBzZW5kcyBubyBmb3JtYXRzIGF0IGFsbCBtdXN0IHN0aWxsCi8vIGxlYXZlIGEgcGlja2VyIHRoYXQgd29ya3MuIE1lYXN1cmVkIG9uIHRoZSBwYWdlOiB0d28gMTA4MHAgZm9ybWF0cyBvZiBkaWZmZXJlbnQgY29udGFpbmVycyByZWFkICIxMDgwcCBtcDQiIGFuZCAiMTA4MHAKLy8gd2VibSIsIGEgdmlkZW8tb25seSAxMDgwcCByZWFkcyAiMTA4MHAgbXA0ICsgYXVkaW8gbWVyZ2UiLCBhbmQgYW4gZW1wdHkgbGlzdCBmYWxscyBiYWNrIHRvIGEgc2luZ2xlICJCZXN0IGF2YWlsYWJsZQovLyAoYXV0bykiLiBUaGlzIGd1YXJkIGlzIGEgcmVncmVzc2lvbiBwaW4gZm9yIGJvdGg7IHRoZXJlIGlzIG5vIHJlZCBvbiB0aGUgYmFzZSBiZWNhdXNlIG5vdGhpbmcgaXMgYnJva2VuLCBhbmQgaXQgaXMgc2hvd24KLy8gYWJsZSB0byBmYWlsIGJ5IGNvbGxhcHNpbmcgdGhlIG9wdGlvbiB0ZXh0IGluIHRoZSBhcHAuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgY29uc3Qgb3BlbiA9IGFzeW5jICgpID0+IHsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBpZiAod2luZG93LnZwRXhwYW5kU2VjdGlvbikgd2luZG93LnZwRXhwYW5kU2VjdGlvbignZGwnKTsgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDI1MCk7CiAgfTsKICBjb25zdCBsb2FkID0gYXN5bmMgKGZvcm1hdHMpID0+IHsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKGZzKSA9PiB7CiAgICAgIHdpbmRvdy5fX3ZwV2FrZUNmZzg3MjggPSB7IHJldHJ5QmFzZTogMjAwIH07IHdpbmRvdy5fX24gPSAwOwogICAgICB3aW5kb3cuZmV0Y2ggPSBmdW5jdGlvbiAodSwgbykgewogICAgICAgIHZhciBzID0gU3RyaW5nKHUpLCBtID0gcy5tYXRjaCgvXC90YXNrc1wvKFteLz9dKykvKTsKICAgICAgICBpZiAobSkgcmV0dXJuIFByb21pc2UucmVzb2x2ZSh7IG9rOiB0cnVlLCBzdGF0dXM6IDIwMCwganNvbjogZnVuY3Rpb24gKCkgeyByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKHsgc3RhdHVzOiAnZG9uZScsIGZpbGU6ICdodHRwczovL2V4YW1wbGUuY29tL2YubXA0JywgcmVzdWx0OiB7IHRpdGxlOiAnVCcsIGR1cmF0aW9uOiAzMCwgZm9ybWF0czogZnMgfSB9KTsgfSwgdGV4dDogZnVuY3Rpb24gKCkgeyByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKCd7fScpOyB9IH0pOwogICAgICAgIHJldHVybiBQcm9taXNlLnJlc29sdmUoeyBvazogdHJ1ZSwgc3RhdHVzOiAyMDAsIGpzb246IGZ1bmN0aW9uICgpIHsgcmV0dXJuIFByb21pc2UucmVzb2x2ZSh7IGlkOiAndCcgKyAoKyt3aW5kb3cuX19uKSB9KTsgfSwgdGV4dDogZnVuY3Rpb24gKCkgeyByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKCd7fScpOyB9IH0pOwogICAgICB9OwogICAgICBjb25zdCBpbnAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGxVcmwnKTsKICAgICAgaW5wLnZhbHVlID0gJ2h0dHBzOi8vZXhhbXBsZS5jb20vZm10JzsgaW5wLmRpc3BhdGNoRXZlbnQobmV3IEV2ZW50KCdpbnB1dCcsIHsgYnViYmxlczogdHJ1ZSB9KSk7CiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkbEluZm9CdG4nKS5jbGljaygpOwogICAgfSwgZm9ybWF0cyk7CiAgICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB7IGNvbnN0IGYgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGxGbXQnKTsgcmV0dXJuICEhKGYgJiYgZi5vcHRpb25zLmxlbmd0aCk7IH0sIG51bGwsIHsgdGltZW91dDogMzAwMDAgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDMwMCk7CiAgICByZXR1cm4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgIGNvbnN0IGYgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGxGbXQnKTsKICAgICAgcmV0dXJuIHsgb3B0czogWy4uLmYub3B0aW9uc10ubWFwKChvKSA9PiAoby50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpKSwgZGlzYWJsZWQ6IGYuZGlzYWJsZWQsCiAgICAgICAgc3RhdHVzOiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RsU3RhdHVzJykudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKSB9OwogICAgfSk7CiAgfTsKCiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IG9wZW4oKTsKCiAgLy8gMS4gVGhyZWUgZm9ybWF0cyB0aGF0IGNvdWxkIGNvbGxpZGU6IHR3byAxMDgwcCBvZiBkaWZmZXJlbnQgY29udGFpbmVycywgb25lIHZpZGVvLW9ubHkgMTA4MHAuCiAgY29uc3QgbWFueSA9IGF3YWl0IGxvYWQoWwogICAgeyBpZDogJ2YxJywgbGFiZWw6ICcxMDgwcCcsIGV4dDogJ21wNCcsIGhlaWdodDogMTA4MCwgdGJyOiAyNTAwLCBraW5kOiAndmlkZW8rYXVkaW8nIH0sCiAgICB7IGlkOiAnZjInLCBsYWJlbDogJzEwODBwJywgZXh0OiAnd2VibScsIGhlaWdodDogMTA4MCwgdGJyOiAxODAwLCBraW5kOiAndmlkZW8rYXVkaW8nIH0sCiAgICB7IGlkOiAnZjMnLCBsYWJlbDogJzEwODBwJywgZXh0OiAnbXA0JywgaGVpZ2h0OiAxMDgwLCB0YnI6IDE0MDAsIGtpbmQ6ICd2aWRlbycgfSwKICBdKTsKICAvLyBUaGUgcGlja2VyIGFsd2F5cyBsZWFkcyB3aXRoIHRoZSBhdXRvbWF0aWMgY2hvaWNlLCB0aGVuIG9uZSBvcHRpb24gcGVyIGZvcm1hdC4KICBhc3NlcnQub2soL2Jlc3QgYXZhaWxhYmxlL2kudGVzdChtYW55Lm9wdHNbMF0pLCAndGhlIGF1dG9tYXRpYyBjaG9pY2UgY29tZXMgZmlyc3QsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkobWFueS5vcHRzKSk7CiAgY29uc3QgZm9ybWF0cyA9IG1hbnkub3B0cy5zbGljZSgxKTsKICBhc3NlcnQuZXF1YWwoZm9ybWF0cy5sZW5ndGgsIDMsICd0aGUgdGhyZWUgZm9ybWF0cyByZWFjaCB0aGUgcGlja2VyLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KG1hbnkub3B0cykpOwogIGFzc2VydC5lcXVhbChuZXcgU2V0KG1hbnkub3B0cykuc2l6ZSwgbWFueS5vcHRzLmxlbmd0aCwgJ25vIHR3byBvcHRpb25zIHJlYWQgdGhlIHNhbWUsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkobWFueS5vcHRzKSk7CiAgZm9yIChjb25zdCBvIG9mIGZvcm1hdHMpIHsKICAgIGFzc2VydC5vaygvXGQrcC8udGVzdChvKSwgJ2V2ZXJ5IG9wdGlvbiBuYW1lcyBpdHMgcmVzb2x1dGlvbjogJyArIEpTT04uc3RyaW5naWZ5KG8pKTsKICAgIGFzc2VydC5vaygvbXA0fHdlYm0vLnRlc3QobyksICdhbmQgaXRzIGNvbnRhaW5lcjogJyArIEpTT04uc3RyaW5naWZ5KG8pKTsKICB9CiAgYXNzZXJ0Lm9rKG1hbnkub3B0cy5zb21lKChvKSA9PiAvbWVyZ2UvLnRlc3QobykpLCAnYSB2aWRlby1vbmx5IGZvcm1hdCBzYXlzIGl0IG5lZWRzIGFuIGF1ZGlvIG1lcmdlOiAnICsgSlNPTi5zdHJpbmdpZnkobWFueS5vcHRzKSk7CiAgYXNzZXJ0LmVxdWFsKG1hbnkuZGlzYWJsZWQsIGZhbHNlLCAndGhlIHBpY2tlciBpcyB1c2FibGUnKTsKCiAgLy8gMi4gQSBzZXJ2ZXIgdGhhdCBzZW5kcyBubyBmb3JtYXRzIGF0IGFsbC4KICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDEyMDAwMCB9KTsKICBhd2FpdCBvcGVuKCk7CiAgY29uc3Qgbm9uZSA9IGF3YWl0IGxvYWQoW10pOwogIGFzc2VydC5lcXVhbChub25lLm9wdHMubGVuZ3RoLCAxLCAnYW4gZW1wdHkgZm9ybWF0IGxpc3QgbGVhdmVzIG9uZSBvcHRpb24sIG5vdCBub25lLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KG5vbmUub3B0cykpOwogIGFzc2VydC5vaygvYmVzdCBhdmFpbGFibGUvaS50ZXN0KG5vbmUub3B0c1swXSksICdhbmQgaXQgaXMgdGhlIGF1dG9tYXRpYyBjaG9pY2UsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkobm9uZS5vcHRzWzBdKSk7CiAgYXNzZXJ0LmVxdWFsKG5vbmUuZGlzYWJsZWQsIGZhbHNlLCAndGhlIHBpY2tlciBzdGlsbCB3b3JrcyB3aXRoIG5vIGZvcm1hdHMnKTsKICBhc3NlcnQub2soL3JlYWR5L2kudGVzdChub25lLnN0YXR1cyksICdhbmQgdGhlIGNhcmQgc2F5cyBpdCBpcyByZWFkeSB0byBkb3dubG9hZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShub25lLnN0YXR1cykpOwoKICBjb25zb2xlLmxvZygnbWFueT0nICsgSlNPTi5zdHJpbmdpZnkobWFueS5vcHRzKSArICcgbm9uZT0nICsgSlNPTi5zdHJpbmdpZnkobm9uZS5vcHRzKSk7CiAgY29uc29sZS5sb2coJ1BBU1MgdGhlIGZvcm1hdCBwaWNrZXIgbmFtZXMgZXZlcnkgZm9ybWF0IGFwYXJ0IGFuZCBzdGlsbCB3b3JrcyB3aXRoIG5vIGZvcm1hdHMgYXQgYWxsJyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14288-the-format-picker-names-every-format-apart.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14288-the-format-picker-names-every-format-apart.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F0)
REMOVED = r"""
| [w16.md](lane-notes/w16.md) | 93 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""
