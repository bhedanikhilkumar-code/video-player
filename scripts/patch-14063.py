# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 88ea0ca4fdb993ee2676bdfa179ed62ea73b03c7ca2f7a752bff2d17ae466e1a 8b29da034a0c8ac4f50390382802c8196a7d7d6d77dd57fc2d03437a2e5dbd59"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.b5cc2d86e2.js absent 17e0354fb2ca5c2ac9b680a7be6d3d834f2245ea3122ffa442a8adfc42a51a75"
WHOLEFILE_2 = "scripts/bundles.manifest 0dc75d50f4e22c69e1b9e8451ec2a8ed8b021b71468e063a2d3c16e5ff227aa0 f951b8aefba9117f47a4867ea4e4c1fae8faa937a72de0cddacbff1863b4fb92"
BASEFILE_3 = "docs/lane-notes/w16.md 3ea565d77e99861542aed4310b458d663fa5549e08880e19c8be6580fecf1be0"
HUNKS_3 = "docs/lane-notes/w16.md 1 1973"
WHOLEFILE_4 = "docs/lane-notes.md afce24dd0f28985dda286c702004381b3b86b946cb62f81dde575577baa13cac 9fc10e616acf1769daf191e6d18b302c97f0a91f52cb5a910b087b98a5368248"
HUNKS_4 = "docs/lane-notes.md 1 1572"
WHOLEFILE_5 = "tests/round14063-the-link-line-answers-politely.browser.cjs absent 317782d20f8038e8846b3d00479c6ebaca52e07387e781401ef65dff20137678"
WHOLEFILE_6 = "app-1.33d9af8d46.js 98b55cd273e6ce4259537a8ce9287455580c75ea79d7fee09c6f56a50e4ec6da absent"
BASEFILE_6 = "rounds/NUMBERS.md 8dce15492a88a52b2684a19865de0f540d0998afc94b1aa1575e87fe945dd0ac"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 5706cddbe..7e04eb01d 100644
--- a/index.html
+++ b/index.html
@@ -5211,7 +5211,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.33d9af8d46.js"></script>
+<script src="app-1.b5cc2d86e2.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 85f9806b9..cce402585 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1530,3 +1530,23 @@ accessibility tree: the region is `role=status` holding "Queue cleared · 1 vide
 
 The guard raises the note through the app's own `vpToastUndo`, the same door the clear-queue action uses, so it measures the
 component rather than one caller.
+
+## The link line's politeness follows what it is saying
+
+The link box has one message line under it, `#linkError`, and it was `role="alert"` - assertive. Most of what it carries is
+not an error: "Already in the queue - nothing new was added." is a no-op, "Paste a YouTube link first." is an instruction,
+and "That is a playlist link, not one video." tells the person which button to press instead. All of them interrupted
+whatever a reader was hearing, on a line that was correct for the three messages that really are failures.
+
+The line keeps its place and its words; its politeness now follows the message. `linkSayLink(text, isError)` sets
+`role="alert"` for an error and `role="status"` for everything else, then writes the text - so the same element answers a
+no-op politely and still raises an alarm for "That link does not look valid." The mixed add answer splits in two: a cap or a
+skip is a no-op, an unreadable link is an error.
+
+Measured through the accessibility tree, red on the base and green after: adding a link twice leaves the second answer in a
+region reading `role=status` with the words "Already in the queue - nothing new was added."; a link that cannot be read
+leaves `role=alert` with "That link does not look valid...".
+
+The queue-add note also said "Added to queue" while the app already carries the sentence with the count in it ("Added 1 video
+to the queue."), so the note now says the count. The bulk line keeps the older phrase, because it builds its own sentence
+from the count and the skipped rows.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 22299ffe6..85abba9f7 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 33 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 7 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 46 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 83 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 84 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 4 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTIuNzMzNjhmMTA5OC5qcyA3MzM2OGYxMDk4CmFwcC0zLjQwYzMwM2VmYjIuanMgNDBjMzAzZWZiMgphcHAtNC5iMzk0M2QyZTBlLmpzIGIzOTQzZDJlMGUKYXBwLTUuNDIxMTE0NDlhZS5qcyA0MjExMTQ0OWFlCmFwcC0xLmI1Y2MyZDg2ZTIuanMgYjVjYzJkODZlMgo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''Ly8gVGhlIGxpbmsgYm94IGhhcyBvbmUgbWVzc2FnZSBsaW5lIHVuZGVyIGl0LiBJdCB3YXMgcm9sZT0iYWxlcnQiLCBzbyBldmVyeSBhbnN3ZXIgaXQgY2FycmllZCBpbnRlcnJ1cHRlZCB3aGF0ZXZlciBhIHJlYWRlcgovLyB3YXMgaGVhcmluZyAtIGluY2x1ZGluZyBhbnN3ZXJzIHRoYXQgYXJlIG5vdCBlcnJvcnMgYXQgYWxsOiAiQWxyZWFkeSBpbiB0aGUgcXVldWUgLSBub3RoaW5nIG5ldyB3YXMgYWRkZWQuIiBhbmQgdGhlIHBsYWluCi8vIGluc3RydWN0aW9uICJQYXN0ZSBhIFlvdVR1YmUgbGluayBmaXJzdC4iIFRoaXMgZ3VhcmQgZHJpdmVzIGJvdGgga2luZHMgdGhyb3VnaCB0aGUgYXBwJ3Mgb3duIGNvbnRyb2xzIGFuZCByZWFkcyB0aGUKLy8gbWVzc2FnZSBsaW5lJ3Mgcm9sZSBvdXQgb2YgdGhlIGFjY2Vzc2liaWxpdHkgdHJlZTogYSBuby1vcCBhbnN3ZXJzIHBvbGl0ZWx5LCBhIGxpbmsgdGhhdCBjYW5ub3QgYmUgcmVhZCBzdGlsbCBhbGVydHMuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgYXdhaXQgYm9vdCgpOwogIGNvbnN0IGNkcCA9IGF3YWl0IHAuY29udGV4dCgpLm5ld0NEUFNlc3Npb24ocCk7CiAgYXdhaXQgY2RwLnNlbmQoJ0FjY2Vzc2liaWxpdHkuZW5hYmxlJyk7CiAgY29uc3QgYXhPZiA9IGFzeW5jIChzZWxlY3RvcikgPT4gewogICAgY29uc3QgZG9jID0gYXdhaXQgY2RwLnNlbmQoJ0RPTS5nZXREb2N1bWVudCcsIHsgZGVwdGg6IC0xIH0pOwogICAgY29uc3Qgbm9kZSA9IGF3YWl0IGNkcC5zZW5kKCdET00ucXVlcnlTZWxlY3RvcicsIHsgbm9kZUlkOiBkb2Mucm9vdC5ub2RlSWQsIHNlbGVjdG9yIH0pOwogICAgaWYgKCFub2RlLm5vZGVJZCkgcmV0dXJuIG51bGw7CiAgICBjb25zdCB0cmVlID0gYXdhaXQgY2RwLnNlbmQoJ0FjY2Vzc2liaWxpdHkuZ2V0UGFydGlhbEFYVHJlZScsIHsgbm9kZUlkOiBub2RlLm5vZGVJZCwgZmV0Y2hSZWxhdGl2ZXM6IGZhbHNlIH0pOwogICAgY29uc3QgbiA9ICh0cmVlLm5vZGVzIHx8IFtdKVswXSB8fCB7fTsKICAgIHJldHVybiB7IGlnbm9yZWQ6ICEhbi5pZ25vcmVkLCByb2xlOiBuLnJvbGUgJiYgbi5yb2xlLnZhbHVlLCBuYW1lOiBuLm5hbWUgJiYgbi5uYW1lLnZhbHVlIH07CiAgfTsKCiAgLy8gQSByZWFsIGFkZCwgdGhlbiB0aGUgc2FtZSBsaW5rIGFnYWluOiB0aGUgc2Vjb25kIGlzIGEgbm8tb3AsIG5vdCBhIGZhaWx1cmUuCiAgYXdhaXQgcC5maWxsKCcjbGlua0lucHV0JywgJ2h0dHBzOi8vd3d3LnlvdXR1YmUuY29tL3dhdGNoP3Y9ZFF3NHc5V2dYY1EnKTsKICBhd2FpdCBwLmNsaWNrKCcjcXVldWVCdG4nKTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiAvMSB2aWRlby8udGVzdCgoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3F1ZXVlVGltZScpIHx8IHt9KS50ZXh0Q29udGVudCB8fCAnJyksIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgYXdhaXQgcC5jbGljaygnI3F1ZXVlQnRuJyk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gL2FscmVhZHkgaW4gdGhlIHF1ZXVlL2kudGVzdCgoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xpbmtFcnJvcicpIHx8IHt9KS50ZXh0Q29udGVudCB8fCAnJyksIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgY29uc3Qgbm9vcCA9IGF3YWl0IGF4T2YoJyNsaW5rRXJyb3InKTsKICBjb25zdCBub29wVGV4dCA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xpbmtFcnJvcicpLnRleHRDb250ZW50KTsKICBhc3NlcnQub2sobm9vcCAmJiAhbm9vcC5pZ25vcmVkLCAndGhlIG5vLW9wIGFuc3dlciBpcyBpbiB0aGUgYWNjZXNzaWJpbGl0eSB0cmVlLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KG5vb3ApKTsKICBhc3NlcnQuZXF1YWwobm9vcC5yb2xlLCAnc3RhdHVzJywKICAgICdhIG5vLW9wIGFuc3dlciBpcyBhbm5vdW5jZWQgcG9saXRlbHksIG5vdCBhcyBhbiBhbGFybTogIicgKyBub29wVGV4dCArICciIHJlYWQgYXMgcm9sZT0nICsgSlNPTi5zdHJpbmdpZnkobm9vcC5yb2xlKSk7CgogIC8vIEEgbGluayB0aGF0IGNhbm5vdCBiZSByZWFkIGlzIGEgcmVhbCBlcnJvciBhbmQga2VlcHMgdGhlIGFsYXJtLgogIGF3YWl0IHAuZmlsbCgnI2xpbmtJbnB1dCcsICdub3QgYSBsaW5rIGF0IGFsbCcpOwogIGF3YWl0IHAuY2xpY2soJyNsb2FkQnRuJyk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gL2RvZXMgbm90IGxvb2sgdmFsaWQvaS50ZXN0KChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGlua0Vycm9yJykgfHwge30pLnRleHRDb250ZW50IHx8ICcnKSwgbnVsbCwgeyB0aW1lb3V0OiAyMDAwMCB9KTsKICBjb25zdCBiYWQgPSBhd2FpdCBheE9mKCcjbGlua0Vycm9yJyk7CiAgYXNzZXJ0LmVxdWFsKGJhZC5yb2xlLCAnYWxlcnQnLCAnYSBsaW5rIHRoYXQgY2Fubm90IGJlIHJlYWQgaXMgc3RpbGwgYW4gYWxhcm0sIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoYmFkKSk7CiAgY29uc29sZS5sb2coJ25vb3A9JyArIEpTT04uc3RyaW5naWZ5KG5vb3ApICsgJyBlcnJvcj0nICsgSlNPTi5zdHJpbmdpZnkoYmFkKSk7CiAgY29uc29sZS5sb2coJ1BBU1MgdGhlIGxpbmsgbGluZSBhbnN3ZXJzIGEgbm8tb3AgcG9saXRlbHkgYW5kIGEgcmVhbCBlcnJvciBhcyBhbiBhbGFybScpOwp9KTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14063-the-link-line-answers-politely.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14063-the-link-line-answers-politely.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
<script src="app-1.33d9af8d46.js"></script>
app-1.33d9af8d46.js 33d9af8d46
| [w16.md](lane-notes/w16.md) | 83 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

BASEFILE_7 = "package.json 23db01c66f58bc957a0ac57987116b5b3e03ae6cc4bc1ce11ce4ef8da000a620"
WHOLEFILE_7 = "package.json 23db01c66f58bc957a0ac57987116b5b3e03ae6cc4bc1ce11ce4ef8da000a620 4318f1b5afc8465c16402137b7631fa951037145b811da355abb55460d8e1b0e"

REMOVED_BY_LANDING = r"""
  "version": "77.6.0",
"""
