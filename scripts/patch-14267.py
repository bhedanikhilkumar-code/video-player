# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 705eff4cca1d19eecb7a8d524e47ba3f74853d83f6f8d78e724f531383093120 29e5fbc9f3126cc6492ff37170cadd6dc547bf75d11ee1a8298d1d16f379470b"
HUNKS_0 = "index.html 3 2487"
WHOLEFILE_1 = "app-1.7f5152c96f.js absent 8a178818c3b381b60cc1792b6c285d97d08e073085b8d2de7b2d354242ba7b87"
WHOLEFILE_2 = "app-2.8a94e804b2.js absent 06f94626a70ca23fd62710a0f2b2a4c89a9fbbf5f592ab9cd2dbbc0f77545aa9"
WHOLEFILE_3 = "scripts/bundles.manifest 635c53fe5181a3077f5751361a6a24c6d90eeac2f747215908165ad276d62cd2 08267f825a7b5cd2b9500fc453b063d9822c24039a385e1b869f2c79379ed299"
WHOLEFILE_4 = "tests/round14267-the-queue-announcement-region-is-there-before-it-speaks.browser.cjs absent cd31b00b938e881116f429aed19869be753a3f41e7dee1e1314356176c900cc5"
WHOLEFILE_5 = "tests/round14267-the-retry-sentence-names-the-chip.test.cjs absent 5d59a6c6f563acaef0c6f2da37e4a9dc621edc501a4b113c9cb4357918d7fe36"
BASEFILE_6 = "docs/lane-notes/w16.md f728e9ecc8174ecdcd3438e3ebc4dcebad70ee77edb5a49ba8ff57445e855f03"
HUNKS_6 = "docs/lane-notes/w16.md 1 2345"
WHOLEFILE_7 = "docs/lane-notes.md 65e31cad78e3256b72ae6962e1dc4757b71f41a99e85a66b2a1dbe534c415513 98f43df2164b6c7ec3bd20e3ce7cef77145965b5ab327dbd82b80bf1f0967034"
HUNKS_7 = "docs/lane-notes.md 1 1573"
BASEFILE_8 = "rounds/NUMBERS.md 95d277b8810e16a1387f1120906efbeac3bb160bae679ee0f81dbd8cc593b4eb"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 58ae65d9b..bf08a24fb 100644
--- a/index.html
+++ b/index.html
@@ -4761,6 +4761,10 @@ window.vpEnterFs=function(v){var no=function(){try{window.toast(window.T("Full s
         <div id="dlSubs"></div>
       </div>
       <div id="dlQWrap" hidden>
+      <!-- Round 14267 (w16): the queue announces a row's failure through this region. It used to be created at the
+           first announcement and filled in the same task, so that first sentence never arrived inside a region that was
+           already there. It lives in the page from the start now, empty and sr-only. -->
+      <span id="dlQSr" class="sr-only" role="status" aria-live="polite" aria-atomic="true"></span>
         <div class="lib-head"><h3 id="lhDlQ">Download queue</h3><button class="chip" id="dlQStart" type="button" hidden>Start downloads</button><button class="chip" id="dlQRetry" type="button" hidden>Retry failed</button><button class="chip" id="dlQClearFin" type="button" hidden>Clear finished and failed</button><button class="chip" id="dlQCopyBtn" type="button" hidden>Copy list</button><button class="chip" id="dlQTxtBtn" type="button" hidden>Save as text file</button><button class="chip" id="dlQClear" type="button" hidden>Clear</button></div>
         <ul class="lib-list" id="dlQ" aria-labelledby="lhDlQ"></ul><!-- Round 13081 (w16): the queue list had no accessible name, so a reader moving by lists heard "list, 2 items" among
      seventy-one unnamed lists on the page. It is named from its own heading now. -->
@@ -5246,7 +5250,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.33064d281f.js"></script>
+<script src="app-1.7f5152c96f.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
@@ -5439,7 +5443,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
   });
 })();
 </script>
-<script src="app-2.671c6ef812.js"></script>
+<script src="app-2.8a94e804b2.js"></script>
 <script src="app-3.fe3708dc58.js"></script>
 <script>
 /* Picture-in-Picture for local files, where the browser allows it. The YouTube iframe cannot be
"""
HUNK_6 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 5a5d45a62..d1828328f 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1696,3 +1696,25 @@ visible once it has something to say.
 
 One thing the guard had to be taught: the browser's accessibility tree does not include the downloader until its section is
 opened, so an earlier version of this guard read an empty tree and called a working fix a failure.
+
+## The queue's announcement region is there before it speaks
+
+The downloader queue has its own announcement region, `#dlQSr`: sr-only, `role="status"`, `aria-live="polite"`,
+`aria-atomic="true"`. A failing row is announced through it with the link's name - "The download failed: example.com". That
+part already worked, and an earlier report of mine that said the queue announced nothing was wrong: I had looked inside the
+rows, and the region is created beside the list, not in it.
+
+What did not work is when it came into being. `qSr()` created the element at the first announcement and filled it in the same
+task, so the first sentence of a session was not a change inside a live region that was already there - the same shape as
+the downloader's error line in round 14208. Measured before the fix: no `#dlQSr` in the page until the first row failed. It
+is in the markup now, empty and sr-only, so every announcement lands inside a region that already exists.
+
+The same region carried a broken sentence. When the Retry failed chip appeared it was told "Tap Retry failed to try again.",
+which runs the chip's own label into the words and reads as if the retry had failed. It now names the chip - "Tap the Retry
+failed button to try again." - with its Hindi and Gujarati columns beside the row it replaces. The row lives in one bundle
+and the sentence that uses it in another, so this round renames two bundles and declares both deletions.
+
+Two guards: the browser one checks the mechanism in English, Hindi and Gujarati - the region exists, is empty, is sr-only
+and takes no space before the first failure, and the failing row's sentence then arrives in that same element with the
+link's name. The static one holds the new sentence in all three columns and refuses the old spelling anywhere in the
+bundles, so a half fix cannot leave Hindi and Gujarati readers with the old words.
"""
HUNK_7 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index b1d87a57f..a7bb0331d 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 9 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 51 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 91 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 92 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 11 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F3 = base64.b64decode(r'''YXBwLTEuN2Y1MTUyYzk2Zi5qcyA3ZjUxNTJjOTZmCmFwcC0yLjhhOTRlODA0YjIuanMgOGE5NGU4MDRiMgphcHAtMy5mZTM3MDhkYzU4LmpzIGZlMzcwOGRjNTgKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F3)
F4 = base64.b64decode(r'''Ly8gVGhlIGRvd25sb2FkZXIgcXVldWUgYW5ub3VuY2VzIGEgcm93J3MgZmFpbHVyZSB0aHJvdWdoICNkbFFTciwgYSBwb2xpdGUgc3Itb25seSBsaXZlIHJlZ2lvbiAtIGJ1dCB0aGF0IHJlZ2lvbiB3YXMgY3JlYXRlZAovLyBsYXppbHkgYXQgdGhlIGZpcnN0IGFubm91bmNlbWVudCBhbmQgZmlsbGVkIGluIHRoZSBzYW1lIHRhc2ssIHNvIHRoZSBmaXJzdCB0aGluZyB0aGUgcXVldWUgc2FpZCBpbiBhIHNlc3Npb24gd2FzIG5vdCBhCi8vIGNoYW5nZSBpbnNpZGUgYSByZWdpb24gdGhhdCB3YXMgYWxyZWFkeSB0aGVyZS4gTWVhc3VyZWQgYmVmb3JlIHRoZSBmaXg6IHRoZSBlbGVtZW50IGRvZXMgbm90IGV4aXN0IHVudGlsIHRoZSBmaXJzdCByb3cKLy8gZmFpbHMuIEl0IGlzIG5vdyBpbiB0aGUgcGFnZSBmcm9tIHRoZSBzdGFydCwgZW1wdHkgYW5kIHNyLW9ubHksIHNvIGV2ZXJ5IGFubm91bmNlbWVudCBsYW5kcyBpbnNpZGUgYSByZWdpb24gdGhhdCBhbHJlYWR5Ci8vIGV4aXN0cy4gVGhpcyBndWFyZCBjaGVja3MgdGhhdCBtZWNoYW5pc20gaW4gRW5nbGlzaCwgSGluZGkgYW5kIEd1amFyYXRpOyB3aGV0aGVyIHRoZSBvcGVyYXRpbmcgc3lzdGVtIHRoZW4gc3BlYWtzIGl0IGlzCi8vIG5vdCBvYnNlcnZhYmxlIGZyb20gYSB0ZXN0LCBhbmQgaXMgbm90IGNsYWltZWQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgY29uc3QgcmVhZCA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkbFFTcicpOwogICAgcmV0dXJuIHsgZXhpc3RzOiAhIWUsIHRleHQ6IGUgPyAoZS50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpIDogbnVsbCwgcm9sZTogZSA/IGUuZ2V0QXR0cmlidXRlKCdyb2xlJykgOiBudWxsLAogICAgICBsaXZlOiBlID8gZS5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGl2ZScpIDogbnVsbCwgYXRvbWljOiBlID8gZS5nZXRBdHRyaWJ1dGUoJ2FyaWEtYXRvbWljJykgOiBudWxsLAogICAgICBzaG93bjogZSA/ICEhZS5nZXRDbGllbnRSZWN0cygpLmxlbmd0aCA6IGZhbHNlLCBoOiBlID8gTWF0aC5yb3VuZChlLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpLmhlaWdodCkgOiAtMSB9OwogIH0pOwoKICBmb3IgKGNvbnN0IGxhbmcgb2YgWydlbicsICdoaScsICdndSddKSB7CiAgICBpZiAobGFuZyAhPT0gJ2VuJykgewogICAgICBhd2FpdCBwLmV2YWx1YXRlKChsKSA9PiB7IGNvbnN0IGsgPSAndnAtcHJlZnMudjEnOyBjb25zdCBwcmVmcyA9IEpTT04ucGFyc2UobG9jYWxTdG9yYWdlLmdldEl0ZW0oaykgfHwgJ3t9Jyk7IHByZWZzLmxhbmcgPSBsOyBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShrLCBKU09OLnN0cmluZ2lmeShwcmVmcykpOyB9LCBsYW5nKTsKICAgICAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICAgICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogMTIwMDAwIH0pOwogICAgfQogICAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGlmICh3aW5kb3cudnBFeHBhbmRTZWN0aW9uKSB3aW5kb3cudnBFeHBhbmRTZWN0aW9uKCdkbCcpOyB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMjUwKTsKCiAgICBjb25zdCBiZWZvcmUgPSBhd2FpdCByZWFkKCk7CiAgICBhc3NlcnQub2soYmVmb3JlLmV4aXN0cywgJ3RoZSBxdWV1ZSBhbm5vdW5jZW1lbnQgcmVnaW9uIGlzIG9uIHRoZSBwYWdlIGJlZm9yZSBpdCBoYXMgYW55dGhpbmcgdG8gc2F5ICgnICsgbGFuZyArICcpJyk7CiAgICBhc3NlcnQuZXF1YWwoYmVmb3JlLnRleHQsICcnLCAnYW5kIGl0IGlzIGVtcHR5IGJlZm9yZSB0aGUgZmlyc3QgZmFpbHVyZSAoJyArIGxhbmcgKyAnKScpOwogICAgYXNzZXJ0LmVxdWFsKGJlZm9yZS5yb2xlLCAnc3RhdHVzJywgJ2l0IGlzIGEgc3RhdHVzIHJlZ2lvbiAoJyArIGxhbmcgKyAnKScpOwogICAgYXNzZXJ0LmVxdWFsKGJlZm9yZS5saXZlLCAncG9saXRlJywgJ2l0IGlzIGFubm91bmNlZCBwb2xpdGVseSAoJyArIGxhbmcgKyAnKScpOwogICAgYXNzZXJ0LmVxdWFsKGJlZm9yZS5hdG9taWMsICd0cnVlJywgJ2FuZCBpdCBpcyByZWFkIHdob2xlICgnICsgbGFuZyArICcpJyk7CiAgICBhc3NlcnQub2soYmVmb3JlLmggPD0gMiwgJ2l0IGlzIHNyLW9ubHksIHRha2luZyBubyBzcGFjZSBvbiBzY3JlZW4gKCcgKyBsYW5nICsgJyksIGdvdCAnICsgYmVmb3JlLmggKyAncHgnKTsKCiAgICAvLyBPbmUgcXVldWVkIGxpbmsgdGhhdCBmYWlsczogdGhlIHJvdydzIG93biBmYWlsdXJlIGhhcyB0byBhcnJpdmUgYXMgdGhpcyByZWdpb24ncyB0ZXh0LgogICAgLy8gVGhlIHJlZ2lvbiBpcyBzaGFyZWQ6IGEgbGF0ZXIgYW5ub3VuY2VtZW50IG92ZXJ3cml0ZXMgYW4gZWFybGllciBvbmUsIHNvIHRoZSBndWFyZCByZWNvcmRzIGV2ZXJ5IHZhbHVlIGl0IGhvbGRzCiAgICAvLyByYXRoZXIgdGhhbiByZWFkaW5nIG9uY2UgYXQgdGhlIGVuZCBhbmQgZmluZGluZyB3aGF0ZXZlciB3YXMgc2FpZCBsYXN0LgogICAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgIHdpbmRvdy5fX3ZwU3JTZWVuID0gW107CiAgICAgIGNvbnN0IHNyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RsUVNyJyk7CiAgICAgIGlmIChzcikgbmV3IE11dGF0aW9uT2JzZXJ2ZXIoKCkgPT4geyBjb25zdCB0ID0gKHNyLnRleHRDb250ZW50IHx8ICcnKS50cmltKCk7IGlmICh0KSB3aW5kb3cuX192cFNyU2Vlbi5wdXNoKHQpOyB9KQogICAgICAgIC5vYnNlcnZlKHNyLCB7IGNoaWxkTGlzdDogdHJ1ZSwgY2hhcmFjdGVyRGF0YTogdHJ1ZSwgc3VidHJlZTogdHJ1ZSB9KTsKICAgICAgd2luZG93Ll9fdnBXYWtlQ2ZnODcyOCA9IHsgcmV0cnlCYXNlOiAzMDAgfTsKICAgICAgd2luZG93LmZldGNoID0gZnVuY3Rpb24gKHUpIHsKICAgICAgICB2YXIgcyA9IFN0cmluZyh1KTsKICAgICAgICBpZiAocy5pbmRleE9mKCcvdGFza3MvJykgPj0gMCkgcmV0dXJuIFByb21pc2UucmVzb2x2ZSh7IG9rOiB0cnVlLCBzdGF0dXM6IDIwMCwganNvbjogZnVuY3Rpb24gKCkgeyByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKHsgc3RhdHVzOiAnZXJyb3InLCBlcnJvcjogeyBjb2RlOiAnZXh0cmFjdF9mYWlsZWQnIH0gfSk7IH0sIHRleHQ6IGZ1bmN0aW9uICgpIHsgcmV0dXJuIFByb21pc2UucmVzb2x2ZSgne30nKTsgfSB9KTsKICAgICAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKHsgb2s6IHRydWUsIHN0YXR1czogMjAwLCBqc29uOiBmdW5jdGlvbiAoKSB7IHJldHVybiBQcm9taXNlLnJlc29sdmUoeyBpZDogJ3EnICsgTWF0aC5yYW5kb20oKS50b1N0cmluZygzNikuc2xpY2UoMiwgNykgfSk7IH0sIHRleHQ6IGZ1bmN0aW9uICgpIHsgcmV0dXJuIFByb21pc2UucmVzb2x2ZSgne30nKTsgfSB9KTsKICAgICAgfTsKICAgICAgY29uc3QgaW5wID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RsVXJsJyk7CiAgICAgIGlucC52YWx1ZSA9ICdodHRwczovL2V4YW1wbGUuY29tL2ZhaWxpbmcnOyBpbnAuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ2lucHV0JywgeyBidWJibGVzOiB0cnVlIH0pKTsKICAgICAgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkbFFBbGxCdG4nKTsgaWYgKGIpIGIuY2xpY2soKTsKICAgIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4geyBjb25zdCBlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RsUVNyJyk7IHJldHVybiAhIShlICYmIChlLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkpOyB9LCBudWxsLCB7IHRpbWVvdXQ6IDMwMDAwIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTApOwogICAgY29uc3QgYWZ0ZXIgPSBhd2FpdCByZWFkKCk7CiAgICBjb25zdCBzYWlkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB3aW5kb3cuX192cFNyU2VlbiB8fCBbXSk7CiAgICBhc3NlcnQub2soYWZ0ZXIuZXhpc3RzLCAndGhlIHJlZ2lvbiBpcyBzdGlsbCB0aGUgc2FtZSBlbGVtZW50IGFmdGVyIGl0IHNwZWFrcyAoJyArIGxhbmcgKyAnKScpOwogICAgYXNzZXJ0Lm9rKGFmdGVyLnRleHQubGVuZ3RoID4gNSwgJ3RoZSBmYWlsdXJlIHdyaXRlcyBhIHNlbnRlbmNlIGludG8gaXQgKCcgKyBsYW5nICsgJyksIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIudGV4dCkpOwogICAgYXNzZXJ0Lm9rKHNhaWQuc29tZSgodCkgPT4gdC5pbmRleE9mKCdleGFtcGxlLmNvbScpID49IDApLCAnb25lIG9mIHRoZSBzZW50ZW5jZXMgbmFtZXMgdGhlIGxpbmsgdGhhdCBmYWlsZWQgKCcgKyBsYW5nICsgJyk6ICcgKyBKU09OLnN0cmluZ2lmeShzYWlkKSk7CiAgICBjb25zb2xlLmxvZyhsYW5nICsgJyBiZWZvcmU9JyArIEpTT04uc3RyaW5naWZ5KHsgZXhpc3RzOiBiZWZvcmUuZXhpc3RzLCBoOiBiZWZvcmUuaCB9KSArICcgc2FpZD0nICsgSlNPTi5zdHJpbmdpZnkoc2FpZC5tYXAoKHQpID0+IHQuc2xpY2UoMCwgNDApKSkpOwogIH0KICBjb25zb2xlLmxvZygnUEFTUyB0aGUgcXVldWUgYW5ub3VuY2VtZW50IHJlZ2lvbiBpcyBpbiB0aGUgcGFnZSBiZWZvcmUgaXQgc3BlYWtzLCBpbiBFbmdsaXNoLCBIaW5kaSBhbmQgR3VqYXJhdGknKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14267-the-queue-announcement-region-is-there-before-it-speaks.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14267-the-queue-announcement-region-is-there-before-it-speaks.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F4)
F5 = base64.b64decode(r'''Ly8gVGhlIHF1ZXVlIHRvbGQgYSBzY3JlZW4gcmVhZGVyICJUYXAgUmV0cnkgZmFpbGVkIHRvIHRyeSBhZ2Fpbi4iIHdoZW4gdGhlIFJldHJ5IGZhaWxlZCBjaGlwIGFwcGVhcmVkOiB0aGUgc2VudGVuY2UgcmFuIHRoZQovLyBjaGlwJ3Mgb3duIGxhYmVsIGludG8gdGhlIHJlc3Qgb2YgdGhlIHdvcmRzLCBzbyBpdCByZWFkIGFzIGlmIHRoZSByZXRyeSBoYWQgZmFpbGVkLiBJdCBub3cgbmFtZXMgdGhlIGNoaXA6ICJUYXAgdGhlIFJldHJ5Ci8vIGZhaWxlZCBidXR0b24gdG8gdHJ5IGFnYWluLiIgVGhpcyBzdGF0aWMgY2hlY2sgaG9sZHMgdGhlIHNlbnRlbmNlIGluIGFsbCB0aHJlZSBsYW5ndWFnZXMgYW5kIHJlZnVzZXMgdGhlIG9sZCBzcGVsbGluZwovLyBhbnl3aGVyZSBpbiB0aGUgYXBwJ3MgYnVuZGxlcyAtIGEgaGFsZiBmaXggd291bGQgbGVhdmUgSGluZGkgYW5kIEd1amFyYXRpIHJlYWRlcnMgd2l0aCB0aGUgb2xkIHdvcmRzLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKY29uc3Qgcm9vdCA9IHBhdGgucmVzb2x2ZShfX2Rpcm5hbWUsICcuLicpOwpjb25zdCBPTEQgPSAnVGFwIFJldHJ5IGZhaWxlZCB0byB0cnkgYWdhaW4uJzsKY29uc3QgTkVXID0gJ1RhcCB0aGUgUmV0cnkgZmFpbGVkIGJ1dHRvbiB0byB0cnkgYWdhaW4uJzsKY29uc3QgYnVuZGxlcyA9IGZzLnJlYWRkaXJTeW5jKHJvb3QpLmZpbHRlcigoZikgPT4gL15hcHAtLipcLmpzJC8udGVzdChmKSk7CmFzc2VydC5vayhidW5kbGVzLmxlbmd0aCA+PSAxLCAndGhlIHRyZWUgY2FycmllcyBpdHMgYnVuZGxlcywgZm91bmQgJyArIEpTT04uc3RyaW5naWZ5KGJ1bmRsZXMpKTsKY29uc3QgdGV4dCA9IGJ1bmRsZXMubWFwKChmKSA9PiBmcy5yZWFkRmlsZVN5bmMocGF0aC5qb2luKHJvb3QsIGYpLCAndXRmOCcpKS5qb2luKCdcbicpOwphc3NlcnQuZXF1YWwodGV4dC5pbmRleE9mKE9MRCksIC0xLCAndGhlIG9sZCBzZW50ZW5jZSBpcyBnb25lIGZyb20gZXZlcnkgYnVuZGxlJyk7CmFzc2VydC5vayh0ZXh0LmluZGV4T2YoTkVXKSA+PSAwLCAndGhlIHNlbnRlbmNlIHRoYXQgbmFtZXMgdGhlIGNoaXAgaXMgaW4gdGhlIGJ1bmRsZSB0aGF0IGFubm91bmNlcyBpdCcpOwpjb25zdCByb3cgPSB0ZXh0Lm1hdGNoKC8iVGFwIHRoZSBSZXRyeSBmYWlsZWQgYnV0dG9uIHRvIHRyeSBhZ2FpblwuIjogXFsiKFteIl0rKSIsICIoW14iXSspIlxdLyk7CmFzc2VydC5vayhyb3csICdhbmQgaXQgY2FycmllcyBhIHRyYW5zbGF0aW9uIHJvdycpOwphc3NlcnQub2socm93WzFdLnRyaW0oKS5sZW5ndGggPiA1ICYmIC9bXHUwOTAwLVx1MDk3Rl0vLnRlc3Qocm93WzFdKSwgJ3RoZSBIaW5kaSBjb2x1bW4gaXMgSGluZGk6ICcgKyByb3dbMV0pOwphc3NlcnQub2socm93WzJdLnRyaW0oKS5sZW5ndGggPiA1ICYmIC9bXHUwQTgwLVx1MEFGRl0vLnRlc3Qocm93WzJdKSwgJ3RoZSBHdWphcmF0aSBjb2x1bW4gaXMgR3VqYXJhdGk6ICcgKyByb3dbMl0pOwpjb25zb2xlLmxvZygnUEFTUyB0aGUgcmV0cnkgc2VudGVuY2UgbmFtZXMgdGhlIGNoaXAsIGluIEVuZ2xpc2gsIEhpbmRpIGFuZCBHdWphcmF0aScpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14267-the-retry-sentence-names-the-chip.test.cjs') or '.', exist_ok=True)
io.open('tests/round14267-the-retry-sentence-names-the-chip.test.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
<script src="app-1.33064d281f.js"></script>
<script src="app-2.671c6ef812.js"></script>
app-1.33064d281f.js 33064d281f
app-2.671c6ef812.js 671c6ef812
| [w16.md](lane-notes/w16.md) | 91 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# Both old bundles are renames: declare each as WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_90 = "app-1.33064d281f.js c424826e31589fdfd91abfc6db46c546451710826f2603d8e762bcc68430a959 absent"
WHOLEFILE_91 = "app-2.671c6ef812.js ef1eea538bf756f183fb28de27268feca681d5815f2c98f0ff70f14177988474 absent"

BASEFILE_92 = "package.json 38aff8dd532c3cb2f041678ba281d3b4636339dbc36e654d9d86f01d38bb5ab6"
WHOLEFILE_92 = "package.json 38aff8dd532c3cb2f041678ba281d3b4636339dbc36e654d9d86f01d38bb5ab6 27a5e5f87b571b79d92bac8818adf7df26115e49a5609fa4a2a16ab1892ced1f"

REMOVED_BY_LANDING = r"""
  "version": "87.4.0",
"""
