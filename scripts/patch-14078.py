# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 3d6640692658bfb16534e632ff90c8d40f6aadefab88894386328d457a000e78 a5baf93abf6d540db0dd87d8d8451fb50d91ce8e6eb40630d677d362a5c53213"
HUNKS_0 = "index.html 2 2303"
WHOLEFILE_1 = "app-1.3d3054a6f2.js absent d807de167e7e3c3dc2b518963c5c4121f3558855f57b1a9c3c3a33ad80e6123d"
WHOLEFILE_2 = "scripts/bundles.manifest c524efba812261ae3e21aad21d4875d8a97569bf29e4f194142e959fe8503407 7a88a891dcd5aba62bb4639025b5eb207fa46d11f66d0a27114248be1984230c"
BASEFILE_3 = "docs/lane-notes/w16.md 634c0b8e741ff5a183f7920a175618c6d7aa0b9359b38b7ac7d3cd790bece7d4"
HUNKS_3 = "docs/lane-notes/w16.md 1 1919"
WHOLEFILE_4 = "docs/lane-notes.md e22ecfdff3d6bcea34976f73ed8a99a7fee00ec320396c0361e535df8ac37acd ebb6ddcdab3b2baec9dc6f43f42d2f1a6625a4bff18563be5af410f0607c4638"
HUNKS_4 = "docs/lane-notes.md 1 1572"
WHOLEFILE_5 = "tests/round14078-a-language-change-says-the-language.browser.cjs absent 6c72245f10ca43e5aecc2f9b59aa7d33512db3994e185836f5457131e1c0a070"
WHOLEFILE_6 = "app-1.a119cec39f.js 14ec9275e02515fe67bfee8937cd884fabb7dbe403f0f0979dc0e53403046da4 absent"
BASEFILE_6 = "rounds/NUMBERS.md 7f3490bb5ac60776edecc11b94f8183563503fac4219ea42d99f4e66d1594e18"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 2487841e2..eb12675a8 100644
--- a/index.html
+++ b/index.html
@@ -4071,7 +4071,7 @@ window.vpEnterFs=function(v){var no=function(){try{window.toast(window.T("Full s
         <p>Watch YouTube links and your own video files in one player.</p>
       </div>
     </div>
-    <div class="row head-actions"><button class="chip" id="installBtn" type="button" aria-label="Install app" hidden><span class="install-label">Install app</span></button><button class="chip" id="simpleModeBtn" type="button" aria-pressed="false">Simple mode: off</button><button class="chip" id="carBtn287" type="button" aria-pressed="false">🚗 Car mode: off</button><button class="chip" id="langBtn" type="button" aria-label="Switch language">हिंदी</button><button class="chip" id="themeBtn" type="button" aria-label="Change theme">Theme: Auto</button></div>
+    <div class="row head-actions"><button class="chip" id="installBtn" type="button" aria-label="Install app" hidden><span class="install-label">Install app</span></button><button class="chip" id="simpleModeBtn" type="button" aria-pressed="false">Simple mode: off</button><button class="chip" id="carBtn287" type="button" aria-pressed="false">🚗 Car mode: off</button><button class="chip" id="langBtn" type="button" aria-label="Switch language">हिंदी</button><span id="langSaid" class="sr-only" role="status" aria-live="polite"></span><button class="chip" id="themeBtn" type="button" aria-label="Change theme">Theme: Auto</button></div>
   </header>
 
   <div class="nav-caption"><span>YOUR WORKSPACE</span><button class="chip sec-all-btn" id="secAllBtn" type="button">Collapse all</button><span>Scroll to explore &rarr;</span></div>
@@ -5233,7 +5233,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.a119cec39f.js"></script>
+<script src="app-1.3d3054a6f2.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index cce402585..a007c6257 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1550,3 +1550,21 @@ leaves `role=alert` with "That link does not look valid...".
 The queue-add note also said "Added to queue" while the app already carries the sentence with the count in it ("Added 1 video
 to the queue."), so the note now says the count. The bulk line keeps the older phrase, because it builds its own sentence
 from the count and the skipped rows.
+
+## A language change says the language, and the repaint behind it stays quiet
+
+Switching language repaints every line on the page. 119 of those lines are live regions, and the repaint wrote into all of
+them: measured on the base, one press of the header button produced **147 writes across 119 regions** - queue counts,
+storage lines, panel hints, the whole page read out as status text - and nothing said the one thing that had changed.
+
+Two halves, one fix. The repaint is silent: every `[aria-live]`, `role="status"` and `role="alert"` element has its
+`aria-live` set to `off` for the paint and its own value put back afterwards, so nothing that was polite stops being polite
+after the switch. And the change is said once, in the new language, through a region of its own:
+`#langSaid`, `role="status"`, reading "भाषा: हिन्दी".
+
+The quiet has to outlive `paint()`: `applyLang(true)` hands its passes to a timer, so restoring at once left all 119 regions
+speaking again. It is held for 1.2 s, which is well past the deferred passes, then restored and the announcement written.
+
+Measured through a MutationObserver over the whole page, resolving each write to its nearest live region and ignoring
+`aria-live="off"`: base 119 regions / 147 writes; after the fix, one region - `langSaid` - with "भाषा: हिन्दी" in a
+`role=status` region.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index d9be8b60f..546323b7f 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 33 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 7 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 46 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 84 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 85 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 4 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTIuYTBlNzg1YTBlMi5qcyBhMGU3ODVhMGUyCmFwcC0zLmRjNDhhNmE4NDkuanMgZGM0OGE2YTg0OQphcHAtNC5hN2U5NmZkZjNkLmpzIGE3ZTk2ZmRmM2QKYXBwLTUuNDIxMTE0NDlhZS5qcyA0MjExMTQ0OWFlCmFwcC0xLjNkMzA1NGE2ZjIuanMgM2QzMDU0YTZmMgo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''Ly8gQSBsYW5ndWFnZSBjaGFuZ2UgcmVwYWludHMgZXZlcnkgbGluZSBvbiB0aGUgcGFnZS4gTW9zdCBvZiB0aG9zZSBsaW5lcyBhcmUgbGl2ZSByZWdpb25zLCBzbyBhIHJlYWRlciB3YXMgcmVhZCBhIGxvbmcKLy8gYnVyc3Qgb2YgdW5yZWxhdGVkIHN0YXR1cyB0ZXh0IC0gcXVldWUgY291bnRzLCBzdG9yYWdlIGxpbmVzLCBwYW5lbCBoaW50cyAtIGFuZCBuZXZlciB0b2xkIHRoZSBvbmUgdGhpbmcgdGhhdCBjaGFuZ2VkLgovLyBUaGlzIGd1YXJkIGNoYW5nZXMgdGhlIGxhbmd1YWdlIHRocm91Z2ggdGhlIGFwcCdzIG93biBzd2l0Y2ggYW5kIGNvdW50cyB3aGF0IGFjdHVhbGx5IHJlYWNoZXMgYSBsaXZlIHJlZ2lvbjogb25lCi8vIGFubm91bmNlbWVudCwgaW4gdGhlIG5ldyBsYW5ndWFnZSwgYW5kIG5vdGhpbmcgZWxzZSBzcGVha2luZyBvdmVyIGl0Lgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IGJvb3QoKTsKICAvLyBTb21lIHN0YXRlIGZpcnN0LCBzbyB0aGUgcmVwYWludCBoYXMgcmVhbCB0ZXh0IHRvIHdyaXRlIGludG8gdGhlIHJlZ2lvbnMgaXQgb3ducy4KICBhd2FpdCBwLmZpbGwoJyNsaW5rSW5wdXQnLCAnaHR0cHM6Ly93d3cueW91dHViZS5jb20vd2F0Y2g/dj1kUXc0dzlXZ1hjUScpOwogIGF3YWl0IHAuY2xpY2soJyNxdWV1ZUJ0bicpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTIwMCk7CgogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgd2luZG93Ll9fbGl2ZSA9IFtdOwogICAgY29uc3QgcmVnaW9uID0gKG4pID0+IHsgd2hpbGUgKG4gJiYgbiAhPT0gZG9jdW1lbnQuYm9keSkgeyBpZiAobi5ub2RlVHlwZSA9PT0gMSAmJiAobi5oYXNBdHRyaWJ1dGUoJ2FyaWEtbGl2ZScpIHx8IG4uZ2V0QXR0cmlidXRlKCdyb2xlJykgPT09ICdzdGF0dXMnIHx8IG4uZ2V0QXR0cmlidXRlKCdyb2xlJykgPT09ICdhbGVydCcpKSByZXR1cm4gbjsgbiA9IG4ucGFyZW50RWxlbWVudDsgfSByZXR1cm4gbnVsbDsgfTsKICAgIG5ldyBNdXRhdGlvbk9ic2VydmVyKChtdXRzKSA9PiB7CiAgICAgIGZvciAoY29uc3QgbSBvZiBtdXRzKSB7CiAgICAgICAgY29uc3QgciA9IHJlZ2lvbihtLnRhcmdldC5ub2RlVHlwZSA9PT0gMSA/IG0udGFyZ2V0IDogbS50YXJnZXQucGFyZW50RWxlbWVudCk7CiAgICAgICAgaWYgKCFyKSBjb250aW51ZTsKICAgICAgICBpZiAoKHIuZ2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnKSB8fCAnJykgPT09ICdvZmYnKSBjb250aW51ZTsKICAgICAgICBjb25zdCB0ZXh0ID0gKHIudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKS5zbGljZSgwLCA2MCk7CiAgICAgICAgaWYgKCF0ZXh0KSBjb250aW51ZTsKICAgICAgICB3aW5kb3cuX19saXZlLnB1c2goeyBpZDogci5pZCB8fCAnKG5vIGlkKScsIHRleHQ6IHRleHQgfSk7CiAgICAgIH0KICAgIH0pLm9ic2VydmUoZG9jdW1lbnQuYm9keSwgeyBzdWJ0cmVlOiB0cnVlLCBjaGlsZExpc3Q6IHRydWUsIGNoYXJhY3RlckRhdGE6IHRydWUgfSk7CiAgfSk7CgogIC8vIFRoZSBoZWFkZXIgYnV0dG9uIGlzIHRoZSBhcHAncyBvd24gc3dpdGNoOiBpdCBjeWNsZXMgZW4gLT4gaGkgLT4gZ3UgYW5kIHJlcGFpbnRzIHRocm91Z2ggdGhlIHNhbWUgcGF0aCBhIHBlcnNvbiB1c2VzLgogIGF3YWl0IHAuY2xpY2soJyNsYW5nQnRuJyk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmxhbmcgPT09ICdoaScsIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSkuY2F0Y2goKCkgPT4gbnVsbCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMjAwKTsKCiAgY29uc3QgZ290ID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB3aW5kb3cuX19saXZlKTsKICBjb25zdCBpZHMgPSBbLi4ubmV3IFNldChnb3QubWFwKChnKSA9PiBnLmlkKSldOwogIGNvbnN0IHNhaWQgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xhbmdTYWlkJyk7CiAgICByZXR1cm4gZWwgPyB7IHRleHQ6IChlbC50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpLCByb2xlOiBlbC5nZXRBdHRyaWJ1dGUoJ3JvbGUnKSwgbGl2ZTogZWwuZ2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnKSB9IDogbnVsbDsKICB9KTsKICBjb25zdCBsYW5nID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQubGFuZyk7CiAgYXNzZXJ0LmVxdWFsKGxhbmcsICdoaScsICd0aGUgbGFuZ3VhZ2UgY2hhbmdlZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShsYW5nKSk7CiAgY29uc3Qgb3RoZXJzID0gaWRzLmZpbHRlcigoaWQpID0+IGlkICE9PSAnbGFuZ1NhaWQnKTsKICBhc3NlcnQuZGVlcEVxdWFsKG90aGVycywgW10sCiAgICAnbm90aGluZyBlbHNlIHNwZWFrcyB3aGlsZSB0aGUgcGFnZSByZXBhaW50czsgdGhlc2UgZGlkOiAnICsgSlNPTi5zdHJpbmdpZnkob3RoZXJzLnNsaWNlKDAsIDEyKSkgKyAnICgnICsgb3RoZXJzLmxlbmd0aCArICcgcmVnaW9ucywgJyArIGdvdC5sZW5ndGggKyAnIHdyaXRlcyknKTsKICBhc3NlcnQub2soc2FpZCwgJ3RoZSBwYWdlIGhhcyBhIHJlZ2lvbiBmb3IgdGhlIGxhbmd1YWdlIGNoYW5nZSBpdHNlbGYnKTsKICBhc3NlcnQuZXF1YWwoc2FpZC5yb2xlLCAnc3RhdHVzJywgJ3RoZSBhbm5vdW5jZW1lbnQgaXMgYSBzdGF0dXMsIG5vdCBhbiBhbGFybSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShzYWlkKSk7CiAgYXNzZXJ0Lm9rKHNhaWQudGV4dC5pbmNsdWRlcygnXHUwOTJkXHUwOTNlXHUwOTM3XHUwOTNlJykgJiYgc2FpZC50ZXh0LmluY2x1ZGVzKCdcdTA5MzlcdTA5M2ZcdTA5MjhcdTA5NGRcdTA5MjZcdTA5NDAnKSwKICAgICd0aGUgY2hhbmdlIGlzIHNhaWQgaW4gdGhlIG5ldyBsYW5ndWFnZSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShzYWlkLnRleHQpKTsKICBjb25zb2xlLmxvZygnc2FpZD0nICsgSlNPTi5zdHJpbmdpZnkoc2FpZCkgKyAnIHJlZ2lvbnM9JyArIEpTT04uc3RyaW5naWZ5KGlkcykpOwogIGNvbnNvbGUubG9nKCdQQVNTIGEgbGFuZ3VhZ2UgY2hhbmdlIHNheXMgdGhlIGxhbmd1YWdlLCBhbmQgdGhlIHJlcGFpbnQgYmVoaW5kIGl0IHN0YXlzIHF1aWV0Jyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14078-a-language-change-says-the-language.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14078-a-language-change-says-the-language.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
    <div class="row head-actions"><button class="chip" id="installBtn" type="button" aria-label="Install app" hidden><span class="install-label">Install app</span></button><button class="chip" id="simpleModeBtn" type="button" aria-pressed="false">Simple mode: off</button><button class="chip" id="carBtn287" type="button" aria-pressed="false">🚗 Car mode: off</button><button class="chip" id="langBtn" type="button" aria-label="Switch language">हिंदी</button><button class="chip" id="themeBtn" type="button" aria-label="Change theme">Theme: Auto</button></div>
<script src="app-1.a119cec39f.js"></script>
app-1.a119cec39f.js a119cec39f
| [w16.md](lane-notes/w16.md) | 84 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

BASEFILE_7 = "package.json 381451459e555c8fbab1da191ac2b501f9b1a77fc92b1db8899752f13630e011"
WHOLEFILE_7 = "package.json 381451459e555c8fbab1da191ac2b501f9b1a77fc92b1db8899752f13630e011 7ae952af6a67b9c407745a047c21c750d3fbb4a8a4c1b7092bcedbb6ea726724"

REMOVED_BY_LANDING = r"""
  "version": "78.6.0",
"""
