# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round14006-the-itinerary-review-announces-its-name.browser.cjs absent d2fc1a719a23ba027e69d1ddeebbc8be93dda06eefadd7f2766a28803cf982bc"
BASEFILE_1 = "docs/lane-notes/w16.md 14afb1b711c41f3529c496ea2fd8fcdeb98d420c0fa6b003335948ff8b1f21d0"
HUNKS_1 = "docs/lane-notes/w16.md 1 2507"
WHOLEFILE_2 = "docs/lane-notes.md 3761f82dc4c29ed8052de2ca3e279edf009d4f9158bfed316a1414a64ec1b414 649e9588c6d9eb2cbe8148cc452d1e8b2ad4ef5e5e71a07d176b926a6d22d919"
HUNKS_2 = "docs/lane-notes.md 1 1572"
BASEFILE_3 = "rounds/NUMBERS.md c055e493c9ff5721d4e8f5aeee55bdc587627f2c70f82232af4960222271a665"
HUNK_1 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index c185fbdd0..fdaf7d5fb 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1462,3 +1462,27 @@ The Hindi and Gujarati use the words the app already uses - सेटिंग /
 The guard measures the card as a person reads it: the sentence in the page, in the bundle, its length, and the rendered text in
 English, Hindi and Gujarati. It also runs a sentinel sentence that no row carries and requires it to come back in English, so a
 pass cannot come from a reading that cannot tell a translated sentence from an untranslated one.
+
+## The itinerary review panel says what it is, in the name a reader hears
+
+`ciReview500` is the panel where a person decides whether the clips an imported file proposed replace the itinerary they
+have. It only appears after an import is staged, which is why it had never been measured: the guard that would have read it
+could not open it. The panel carries `aria-labelledby="ciReviewTitle500"` to the `h4` it opens with, and that heading's text
+is set in the same synchronous paint that unhides the section.
+
+Measured through the browser's accessibility tree, with a real clip opened through the app's own entry point and an import
+staged through the app's own hook: `role=region`, `name="Review imported clips: 1. Nothing has been replaced yet."`, not
+ignored. Cancelling the panel hides it and takes it out of the tree entirely - `ignored=true`, name empty - so no stale name
+is left for a reader to land in.
+
+The guard reads the name out of the tree, not the attribute, and the mutation that proves it is real: blanking the heading's
+text leaves the same `role=region` with `name=""`, and the guard goes red. Two traps it had to get past first, both worth
+knowing for any guard that drives the player:
+
+- `document.querySelector('video')` is not the player. The page carries a QR scanner and a reference pane before it, so the
+  first video element is never the file the person opened; the player is `#lpVideo`.
+- This build of Chromium has no H.264, so an mp4 fixture does not decode and `ready()` never turns true. The guard records
+  its own webm in the page with MediaRecorder, which needs no fixture and no ffmpeg.
+
+The caption review (`ccReview501`) is the other half of this subject and is not in this round: it has no staging hook, so a
+guard has to load caption lines and select them through `ccBuild501` before `ccPlan501` exists. That is its own harness.
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 39e9e41cb..4fea02253 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 33 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 7 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 46 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 80 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 81 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 1 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 3 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F0 = base64.b64decode(r'''Ly8gVGhlIGl0aW5lcmFyeSByZXZpZXcgcGFuZWwgKGNpUmV2aWV3NTAwKSBvbmx5IGFwcGVhcnMgYWZ0ZXIgYW4gaW1wb3J0IGlzIHN0YWdlZDogaXQgaXMgd2hlcmUgYSBwZXJzb24gZGVjaWRlcyB3aGV0aGVyCi8vIHRoZSBjbGlwcyB0aGUgZmlsZSBwcm9wb3NlZCByZXBsYWNlIHRoZSBpdGluZXJhcnkgdGhleSBoYXZlLiBBIHJlYWRlciBhcnJpdmluZyBpbiBpdCBoYXMgdG8gaGVhciB3aGF0IGl0IGlzLCBzbyB0aGUKLy8gcGFuZWwgaXMgbmFtZWQgYnkgdGhlIGg0IGl0IG9wZW5zIHdpdGgsIHRocm91Z2ggYXJpYS1sYWJlbGxlZGJ5LiBUaGlzIGd1YXJkIG9wZW5zIGEgcmVhbCB2aWRlbyB0aHJvdWdoIHRoZSBhcHAncyBvd24KLy8gZW50cnkgcG9pbnQsIHN0YWdlcyBhIHZhbGlkYXRlZCBpbXBvcnQgdGhyb3VnaCB0aGUgYXBwJ3Mgb3duIGhvb2ssIGFuZCByZWFkcyB0aGUgcGFuZWwncyBuYW1lIG91dCBvZiB0aGUgYnJvd3NlcidzCi8vIGFjY2Vzc2liaWxpdHkgdHJlZSAtIHRoZSBuYW1lIGEgcmVhZGVyIGdldHMsIG5vdCB0aGUgYXR0cmlidXRlLCBiZWNhdXNlIGEgd2lyZWQgYXR0cmlidXRlIHByb3ZlcyBub3RoaW5nIGFib3V0IHdoYXQKLy8gaXMgYW5ub3VuY2VkLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IGJvb3QoKTsKCiAgLy8gQSBjbGlwIHJlY29yZGVkIGluIHRoZSBwYWdlLCBub3QgcmVhZCBmcm9tIGEgZml4dHVyZTogdGhpcyBidWlsZCBvZiBDaHJvbWl1bSBjYXJyaWVzIG5vIEguMjY0LCBzbyBhbiBtcDQgZml4dHVyZQogIC8vIGRvZXMgbm90IGRlY29kZSBoZXJlLCBhbmQgYSBndWFyZCB0aGF0IG5lZWRzIGEgZmlsZSBtYWRlIGJ5IGhhbmQgZGllcyBvbiBhIGNsZWFuIGJveC4KICBjb25zdCBvcGVuZWQgPSBhd2FpdCBwLmV2YWx1YXRlKGFzeW5jICgpID0+IHsKICAgIGlmICghd2luZG93LnZwT3BlbkZpbGVzKSByZXR1cm4gJ25vIHZwT3BlbkZpbGVzJzsKICAgIGlmICh0eXBlb2YgTWVkaWFSZWNvcmRlciA9PT0gJ3VuZGVmaW5lZCcpIHJldHVybiAnbm8gTWVkaWFSZWNvcmRlcic7CiAgICBjb25zdCBjID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7CiAgICBjLndpZHRoID0gMTYwOyBjLmhlaWdodCA9IDkwOwogICAgY29uc3QgZyA9IGMuZ2V0Q29udGV4dCgnMmQnKTsKICAgIGNvbnN0IHN0cmVhbSA9IGMuY2FwdHVyZVN0cmVhbSgyNSk7CiAgICBjb25zdCByZWMgPSBuZXcgTWVkaWFSZWNvcmRlcihzdHJlYW0sIHsgbWltZVR5cGU6ICd2aWRlby93ZWJtO2NvZGVjcz12cDgnIH0pOwogICAgY29uc3QgcGFydHMgPSBbXTsKICAgIHJlYy5vbmRhdGFhdmFpbGFibGUgPSAoZSkgPT4geyBpZiAoZS5kYXRhICYmIGUuZGF0YS5zaXplKSBwYXJ0cy5wdXNoKGUuZGF0YSk7IH07CiAgICBjb25zdCBkb25lID0gbmV3IFByb21pc2UoKHJlcykgPT4geyByZWMub25zdG9wID0gcmVzOyB9KTsKICAgIHJlYy5zdGFydCgpOwogICAgY29uc3QgdDAgPSBwZXJmb3JtYW5jZS5ub3coKTsKICAgIGF3YWl0IG5ldyBQcm9taXNlKChyZXMpID0+IHsKICAgICAgY29uc3QgZHJhdyA9ICgpID0+IHsKICAgICAgICBnLmZpbGxTdHlsZSA9IChwZXJmb3JtYW5jZS5ub3coKSAtIHQwKSAlIDQwMCA8IDIwMCA/ICcjMDAwJyA6ICcjZmZmJzsKICAgICAgICBnLmZpbGxSZWN0KDAsIDAsIDE2MCwgOTApOwogICAgICAgIGlmIChwZXJmb3JtYW5jZS5ub3coKSAtIHQwIDwgMTQwMCkgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGRyYXcpOyBlbHNlIHJlcygpOwogICAgICB9OwogICAgICBkcmF3KCk7CiAgICB9KTsKICAgIHJlYy5zdG9wKCk7CiAgICBhd2FpdCBkb25lOwogICAgc3RyZWFtLmdldFRyYWNrcygpLmZvckVhY2goKHQpID0+IHQuc3RvcCgpKTsKICAgIGNvbnN0IGJsb2IgPSBuZXcgQmxvYihwYXJ0cywgeyB0eXBlOiAndmlkZW8vd2VibScgfSk7CiAgICBpZiAoIWJsb2Iuc2l6ZSkgcmV0dXJuICdyZWNvcmRlZCBub3RoaW5nJzsKICAgIHJldHVybiB3aW5kb3cudnBPcGVuRmlsZXMoW25ldyBGaWxlKFtibG9iXSwgJ2NsaXAud2VibScsIHsgdHlwZTogJ3ZpZGVvL3dlYm0nIH0pXSkgPyAnb3BlbmVkJyA6ICdyZWZ1c2VkJzsKICB9KTsKICBhc3NlcnQuZXF1YWwob3BlbmVkLCAnb3BlbmVkJywgJ3RoZSBhcHAgb3BlbnMgYSByZWNvcmRlZCBjbGlwIHRocm91Z2ggaXRzIG93biBlbnRyeSBwb2ludCcpOwoKICAvLyAjbHBWaWRlbyBpcyB0aGUgcGxheWVyJ3Mgb3duIGVsZW1lbnQ6IHRoZSBwYWdlIGNhcnJpZXMgb3RoZXIgdmlkZW8gZWxlbWVudHMgKGEgUVIgc2Nhbm5lciwgYSByZWZlcmVuY2UgcGFuZSkgdGhhdAogIC8vIGFyZSBuZXZlciB0aGUgZmlsZSB0aGUgcGVyc29uIG9wZW5lZC4KICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB7CiAgICBjb25zdCB2ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xwVmlkZW8nKTsKICAgIHJldHVybiAhIXYgJiYgdi5yZWFkeVN0YXRlID49IDEgJiYgaXNGaW5pdGUodi5kdXJhdGlvbikgJiYgdi5kdXJhdGlvbiA+IDA7CiAgfSwgbnVsbCwgeyB0aW1lb3V0OiA2MDAwMCB9KTsKCiAgY29uc3Qgc3RhZ2VkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCB2ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xwVmlkZW8nKTsKICAgIHJldHVybiB3aW5kb3cuX192cFNjZW5lUmV2aWV3NTA0KHYuZ2V0QXR0cmlidXRlKCdzcmMnKSB8fCAnJywgewogICAgICBmb3JtYXQ6ICd2cC1jbGlwcycsIHZlcnNpb246IDEsIGR1cmF0aW9uOiB2LmR1cmF0aW9uLAogICAgICBjbGlwczogW3sgbmFtZTogJ2ZpcnN0Jywgc3RhcnQ6IDAsIGVuZDogTWF0aC5taW4oMSwgdi5kdXJhdGlvbikgfV0sCiAgICB9KTsKICB9KTsKICBhc3NlcnQuZXF1YWwoc3RhZ2VkLCB0cnVlLCAndGhlIGFwcCBzdGFnZXMgYSB2YWxpZGF0ZWQgaW1wb3J0IGFuZCBvcGVucyB0aGUgcmV2aWV3IHBhbmVsJyk7CgogIGNvbnN0IGNkcCA9IGF3YWl0IHAuY29udGV4dCgpLm5ld0NEUFNlc3Npb24ocCk7CiAgYXdhaXQgY2RwLnNlbmQoJ0FjY2Vzc2liaWxpdHkuZW5hYmxlJyk7CiAgY29uc3QgYXggPSBhc3luYyAoKSA9PiB7CiAgICBjb25zdCBkb2MgPSBhd2FpdCBjZHAuc2VuZCgnRE9NLmdldERvY3VtZW50JywgeyBkZXB0aDogLTEgfSk7CiAgICBjb25zdCBub2RlID0gYXdhaXQgY2RwLnNlbmQoJ0RPTS5xdWVyeVNlbGVjdG9yJywgeyBub2RlSWQ6IGRvYy5yb290Lm5vZGVJZCwgc2VsZWN0b3I6ICcjY2lSZXZpZXc1MDAnIH0pOwogICAgY29uc3QgdHJlZSA9IGF3YWl0IGNkcC5zZW5kKCdBY2Nlc3NpYmlsaXR5LmdldFBhcnRpYWxBWFRyZWUnLCB7IG5vZGVJZDogbm9kZS5ub2RlSWQsIGZldGNoUmVsYXRpdmVzOiBmYWxzZSB9KTsKICAgIGNvbnN0IG4gPSAodHJlZS5ub2RlcyB8fCBbXSlbMF0gfHwge307CiAgICByZXR1cm4geyBpZ25vcmVkOiAhIW4uaWdub3JlZCwgcm9sZTogbi5yb2xlICYmIG4ucm9sZS52YWx1ZSwgbmFtZTogbi5uYW1lICYmIG4ubmFtZS52YWx1ZSB9OwogIH07CgogIGNvbnN0IG9wZW4gPSBhd2FpdCBheCgpOwogIGFzc2VydC5lcXVhbChvcGVuLmlnbm9yZWQsIGZhbHNlLCAndGhlIG9wZW4gcmV2aWV3IHBhbmVsIGlzIGluIHRoZSBhY2Nlc3NpYmlsaXR5IHRyZWUnKTsKICBhc3NlcnQuZXF1YWwob3Blbi5yb2xlLCAncmVnaW9uJywgJ3RoZSBvcGVuIHJldmlldyBwYW5lbCBpcyBhIHJlZ2lvbiBhIHJlYWRlciBjYW4gbGFuZCBpbiwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShvcGVuKSk7CiAgYXNzZXJ0Lm9rKG9wZW4ubmFtZSAmJiBvcGVuLm5hbWUudHJpbSgpLmxlbmd0aCA+IDAsCiAgICAndGhlIG9wZW4gcmV2aWV3IHBhbmVsIGhhcyBhbiBhY2Nlc3NpYmxlIG5hbWUsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkob3BlbikpOwogIGFzc2VydC5vayhvcGVuLm5hbWUuaW5jbHVkZXMoJ1JldmlldyBpbXBvcnRlZCBjbGlwczogMScpLAogICAgJ3RoZSBuYW1lIHNheXMgd2hhdCBpcyBiZWluZyByZXZpZXdlZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShvcGVuLm5hbWUpKTsKICBhc3NlcnQub2sob3Blbi5uYW1lLmluY2x1ZGVzKCdOb3RoaW5nIGhhcyBiZWVuIHJlcGxhY2VkIHlldCcpLAogICAgJ3RoZSBuYW1lIHNheXMgbm90aGluZyBoYXMgY2hhbmdlZCB5ZXQsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkob3Blbi5uYW1lKSk7CgogIC8vIENhbmNlbGxpbmcgaGlkZXMgdGhlIHBhbmVsLiBXaGF0ZXZlciB0aGUgdHJlZSBkb2VzIHRoZW4sIGl0IG11c3Qgbm90IGxlYXZlIGEgc3RhbGUgbmFtZSBiZWhpbmQgdGhhdCBhIHJlYWRlciBjYW4KICAvLyBzdGlsbCBsYW5kIGluLgogIGF3YWl0IHAuY2xpY2soJyNjaUNhbmNlbDUwMCcpOwogIGNvbnN0IGNsb3NlZCA9IGF3YWl0IGF4KCk7CiAgY29uc3QgaGlkZGVuID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY2lSZXZpZXc1MDAnKS5oaWRkZW4pOwogIGFzc2VydC5lcXVhbChoaWRkZW4sIHRydWUsICdjYW5jZWxsaW5nIGNsb3NlcyB0aGUgcmV2aWV3IHBhbmVsJyk7CiAgYXNzZXJ0Lm9rKGNsb3NlZC5pZ25vcmVkIHx8ICFjbG9zZWQubmFtZSB8fCBjbG9zZWQubmFtZS50cmltKCkgPT09ICcnLAogICAgJ2EgY2FuY2VsbGVkIHJldmlldyBwYW5lbCBsZWF2ZXMgbm8gbmFtZSBhIHJlYWRlciBjYW4gbGFuZCBpbiwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShjbG9zZWQpKTsKICBjb25zb2xlLmxvZygnY2FuY2VsbGVkOiBoaWRkZW49JyArIGhpZGRlbiArICcgaWdub3JlZD0nICsgY2xvc2VkLmlnbm9yZWQgKyAnIG5hbWU9JyArIEpTT04uc3RyaW5naWZ5KGNsb3NlZC5uYW1lIHx8ICcnKSk7CiAgY29uc29sZS5sb2coJ1BBU1MgdGhlIGl0aW5lcmFyeSByZXZpZXcgcGFuZWwgYW5ub3VuY2VzIHdoYXQgaXQgaXMsIGluIHRoZSB3b3JkcyBpdCBvcGVucyB3aXRoJyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14006-the-itinerary-review-announces-its-name.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14006-the-itinerary-review-announces-its-name.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F0)
REMOVED = r"""
| [w16.md](lane-notes/w16.md) | 80 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""
