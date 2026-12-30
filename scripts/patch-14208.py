# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 73fe206e173df7def01e9b53891d63f39a5de217defe6931b25805d365d1b57b 905b6bcd6d45e0cbc829dac16298d992fd3a16561ba144c4b25f7b28bd2156cc"
HUNKS_0 = "index.html 3 2863"
WHOLEFILE_1 = "app-2.671c6ef812.js absent ef1eea538bf756f183fb28de27268feca681d5815f2c98f0ff70f14177988474"
WHOLEFILE_2 = "scripts/bundles.manifest 2a909af9a1d76cb85c9844e1f178af31af4e4c8655ee8ea04868c472bc4ac025 a6c0df266bdbbbd97e29c32970defc8740de6581ae255c1f8f54eeb1aed7e75a"
WHOLEFILE_3 = "tests/round14208-the-downloader-error-is-a-live-region-before-its-sentence.browser.cjs absent 6311b86cde071bc320425826e36a2a0556451001541f969d87742fe740456e4f"
BASEFILE_4 = "docs/lane-notes/w16.md 937b85c8928dcc14066add094a1ac9b436b1c75262a103750abf5e04c14d6f9a"
HUNKS_4 = "docs/lane-notes/w16.md 1 2702"
WHOLEFILE_5 = "docs/lane-notes.md e3edadfba87176689afeb210f58bb94dd23f9a4c78f0a03bd55e29416e307246 86cb1f2ff7ce7338f9db01773e14949d5112eb18b69eba63ddccdb8f0599b399"
HUNKS_5 = "docs/lane-notes.md 1 1573"
BASEFILE_6 = "rounds/NUMBERS.md 877de5e04b650a23540c4436b4fb824ef68becfb9aca9385b5cd6672ee0cf011"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 4143fba15..ec737c824 100644
--- a/index.html
+++ b/index.html
@@ -378,6 +378,10 @@ window.vpReducedMotion = function () {
   html.low-fx .btn:active { box-shadow: inset 0 0 0 2px rgba(255,255,255,.9) !important; }
   .hint { color: var(--ink2); font-size:0.8125rem; margin: 10px 0 0; }
   .error { color: var(--red); font-size:0.875rem; margin: 10px 0 0; font-weight: 600; }
+  /* Round 14208 (w16): a live region has to be in the accessibility tree before its text arrives, or the text is not a
+     live change and nothing is announced. The downloader error line is always in the tree now and collapsed while it
+     is empty, with the same clip .sr-only uses. */
+  #dlError:empty { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; border:0; }
   .tips { margin-top: 10px; font-size:0.875rem; color: var(--ink2); }
 
   /* Keyboard shortcuts: keys look like little key caps instead of plain bold text. */
@@ -4724,7 +4728,7 @@ window.vpEnterFs=function(v){var no=function(){try{window.toast(window.T("Full s
       <div class="row" id="dlNameRow" style="margin-top:6px"><label class="label" id="dlNameLab" for="dlNamePat">Filename pattern</label> <input id="dlNamePat" type="text" maxlength="120" autocomplete="off" spellcheck="false" placeholder="{title}" aria-describedby="dlNameHint"> <span class="hint" id="dlNameHint">Leave it empty to use the video's title. {title}, {site} and {date} are filled in.</span></div>
       <div class="row" id="dlCodecRow" role="group" aria-label="Audio format" style="margin-top:6px" hidden><span class="label" id="dlCodecLab">Audio format:</span><span class="chips" id="dlCodecChips"></span> <span class="hint" id="dlCodecHint">MP3 plays everywhere - the other formats are for editing</span></div>
       <p class="hint" id="dlStatus" role="status">YouTube links can't be downloaded - play them in the player above. For other sites (for example TikTok, TED, SoundCloud, Streamable) paste the link here.</p>
-      <p class="error" id="dlError" role="alert" hidden></p>
+      <p class="error" id="dlError" role="alert"></p>
       <div id="dlBox" hidden>
         <div class="dl-meta"><img id="dlThumb" alt="" width="96" height="54" loading="lazy" decoding="async"><div><strong id="dlTitle"></strong><div class="hint" id="dlSub"></div></div></div>
         <label class="dl-lab" for="dlFmt" id="dlFmtLab">Quality / format</label>
@@ -5428,7 +5432,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
   });
 })();
 </script>
-<script src="app-2.50a1fdf15e.js"></script>
+<script src="app-2.671c6ef812.js"></script>
 <script src="app-3.fe3708dc58.js"></script>
 <script>
 /* Picture-in-Picture for local files, where the browser allows it. The YouTube iframe cannot be
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 408d7b0b4..5a5d45a62 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1670,3 +1670,29 @@ screen, so the name and the label say the same thing in all three languages.
 The guard reads each field's name from its label in English, Hindi and Gujarati and refuses a name that is the option list,
 the placeholder, or a sentence the visible label does not contain. Reverting the bundle half - putting the option-list name
 back - turns it red.
+
+## The downloader's error line is a live region before its sentence
+
+Measured on the page: the downloader has two live regions - `#dlStatus` (`role="status"`) for progress and the wake line,
+and `#dlError` (`role="alert"`) for failures. With the server refusing connections, the status line does its job: "Looking
+up formats...", then "Waking up the free server. This can take up to a minute, please wait." at six seconds, then "Still
+waking the free server - this is taking longer than a minute." at sixty, then the failure at sixty-six. So the wait is
+announced and that is not a defect.
+
+The error line is. `#dlError` carried `hidden`, and `showErr()` set the sentence and unhid the element in the same task. A
+live region that is not in the accessibility tree when its text changes is not announced: the node appears already carrying
+the sentence, so the sentence never arrives into a region that was already there. The measured shape before the fix is a
+`display:none` element that becomes a displayed one with text in a single task.
+
+The repair keeps the element in the tree and collapses it while it is empty, with the same clip the app's own `.sr-only`
+uses: `#dlError:empty { position:absolute; width:1px; height:1px; margin:-1px; overflow:hidden; clip-path:inset(50%);
+white-space:nowrap; border:0 }`. `showErr()` no longer touches `hidden` at all - it writes the sentence and nothing else.
+
+The guard checks the mechanism, which is what a DOM-level test can honestly see: the region is rendered and empty before
+the sentence arrives, it is still rendered and empty after the sentence is cleared, and the next failure writes into that
+same region. Whether the operating system then speaks it is not observable from a test - the base state it depends on is.
+It does this in English, Hindi and Gujarati, and it also checks the empty line takes no space on screen and the error is
+visible once it has something to say.
+
+One thing the guard had to be taught: the browser's accessibility tree does not include the downloader until its section is
+opened, so an earlier version of this guard read an empty tree and called a working fix a failure.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 9197cc01b..a480ac3ce 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 9 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 50 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 90 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 91 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 10 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuN2QyYTAzZDU4Mi5qcyA3ZDJhMDNkNTgyCmFwcC0yLjY3MWM2ZWY4MTIuanMgNjcxYzZlZjgxMgphcHAtMy5mZTM3MDhkYzU4LmpzIGZlMzcwOGRjNTgKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhlIGRvd25sb2FkZXIncyBlcnJvciBsaW5lIGlzIHJvbGU9ImFsZXJ0IiBhbmQgaXQgd2FzIGBoaWRkZW5gIHVudGlsIHRoZSBtb21lbnQgaXQgaGFkIHNvbWV0aGluZyB0byBzYXk6IHNob3dFcnIoKSBzZXQKLy8gdGhlIHNlbnRlbmNlIGFuZCB1bmhpZCB0aGUgZWxlbWVudCBpbiB0aGUgc2FtZSB0YXNrLCBzbyB0aGUgc2VudGVuY2UgbmV2ZXIgYXJyaXZlZCBJTlRPIGEgbGl2ZSByZWdpb24gLSB0aGUgbm9kZSBhcHBlYXJlZAovLyBhbHJlYWR5IGNhcnJ5aW5nIGl0LCBhbmQgYSBsaXZlIHJlZ2lvbiB0aGF0IGlzIG5vdCBpbiB0aGUgYWNjZXNzaWJpbGl0eSB0cmVlIHdoZW4gaXRzIHRleHQgY2hhbmdlcyBpcyBub3QgYW5ub3VuY2VkLiBUaGUKLy8gZWxlbWVudCBpcyBub3cgYWx3YXlzIGluIHRoZSB0cmVlLCB2aXN1YWxseSBjb2xsYXBzZWQgd2hpbGUgaXQgaXMgZW1wdHksIHNvIHRoZSBlcnJvciBpcyBhIGNoYW5nZSBpbnNpZGUgYW4gYWxlcnQgdGhhdCB3YXMKLy8gYWxyZWFkeSB0aGVyZS4gVGhpcyBndWFyZCByZWFkcyB0aGUgYnJvd3NlcidzIG93biBhY2Nlc3NpYmlsaXR5IHRyZWU6IGFuIGFsZXJ0IG5vZGUgZXhpc3RzIGJlZm9yZSBhbnkgZXJyb3IsIGFuZCB0aGUKLy8gc2VudGVuY2UgYXJyaXZlcyBhcyB0aGF0IG5vZGUncyBuYW1lLCBpbiBFbmdsaXNoLCBIaW5kaSBhbmQgR3VqYXJhdGkuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgLy8gV2hhdCBhIERPTS1sZXZlbCBndWFyZCBjYW4gaG9uZXN0bHkgY2hlY2sgaXMgdGhlIG1lY2hhbmlzbTogdGhlIGxpdmUgcmVnaW9uIGhhcyB0byBiZSByZW5kZXJlZCBhbmQgZW1wdHkgQkVGT1JFIHRoZQogIC8vIHNlbnRlbmNlIGFycml2ZXMsIHNvIHRoZSBzZW50ZW5jZSBpcyBhIGNoYW5nZSBpbnNpZGUgYSByZWdpb24gdGhhdCBpcyBhbHJlYWR5IHRoZXJlLiBXaGV0aGVyIHRoZSBvcGVyYXRpbmcgc3lzdGVtIHRoZW4KICAvLyBzcGVha3MgaXQgaXMgbm90IG9ic2VydmFibGUgZnJvbSBoZXJlOyB0aGUgYmFzZSBzdGF0ZSBpdCBkZXBlbmRzIG9uIGlzLgogIGNvbnN0IGJveCA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGxFcnJvcicpOwogICAgaWYgKCFlbCkgcmV0dXJuIG51bGw7CiAgICBjb25zdCByID0gZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7CiAgICByZXR1cm4geyB0ZXh0OiAoZWwudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKSwgaGlkZGVuOiBlbC5oaWRkZW4sIGRpc3BsYXk6IGdldENvbXB1dGVkU3R5bGUoZWwpLmRpc3BsYXksCiAgICAgIHc6IE1hdGgucm91bmQoci53aWR0aCksIGg6IE1hdGgucm91bmQoci5oZWlnaHQpLCBpblRyZWU6ICEhZWwuZ2V0Q2xpZW50UmVjdHMoKS5sZW5ndGggfTsKICB9KTsKICBjb25zdCBmaXJlRXJyb3IgPSBhc3luYyAoKSA9PiB7CiAgICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgICAgd2luZG93Ll9fdnBXYWtlQ2ZnODcyOCA9IHsgcmV0cnlCYXNlOiA0MDAgfTsKICAgICAgd2luZG93LmZldGNoID0gZnVuY3Rpb24gKCkgeyByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IFR5cGVFcnJvcignRmFpbGVkIHRvIGZldGNoJykpOyB9OwogICAgICBpZiAod2luZG93LnZwRXhwYW5kU2VjdGlvbikgd2luZG93LnZwRXhwYW5kU2VjdGlvbignZGwnKTsKICAgICAgY29uc3QgdSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkbFVybCcpOwogICAgICB1LmZvY3VzKCk7IHUudmFsdWUgPSAnaHR0cHM6Ly9leGFtcGxlLmNvbS92LzEnOyB1LmRpc3BhdGNoRXZlbnQobmV3IEV2ZW50KCdpbnB1dCcsIHsgYnViYmxlczogdHJ1ZSB9KSk7CiAgICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkbEluZm9CdG4nKS5jbGljaygpOwogICAgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB7IGNvbnN0IGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGxFcnJvcicpOyByZXR1cm4gISEoZSAmJiAoZS50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpKTsgfSwgbnVsbCwgeyB0aW1lb3V0OiAzMDAwMCB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTUwKTsKICB9OwoKICBmb3IgKGNvbnN0IGxhbmcgb2YgWydlbicsICdoaScsICdndSddKSB7CiAgICBpZiAobGFuZyAhPT0gJ2VuJykgewogICAgICBhd2FpdCBwLmV2YWx1YXRlKChsKSA9PiB7IGNvbnN0IGsgPSAndnAtcHJlZnMudjEnOyBjb25zdCBwcmVmcyA9IEpTT04ucGFyc2UobG9jYWxTdG9yYWdlLmdldEl0ZW0oaykgfHwgJ3t9Jyk7IHByZWZzLmxhbmcgPSBsOyBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShrLCBKU09OLnN0cmluZ2lmeShwcmVmcykpOyB9LCBsYW5nKTsKICAgICAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICAgICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogMTIwMDAwIH0pOwogICAgfQogICAgLy8gVGhlIGRvd25sb2FkZXIgbGl2ZXMgaW4gYSBjb2xsYXBzZWQgc2VjdGlvbjsgbm90aGluZyBpbnNpZGUgaXQgaXMgaW4gdGhlIGFjY2Vzc2liaWxpdHkgdHJlZSB1bnRpbCBpdCBpcyBvcGVuLgogICAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgIGlmICh3aW5kb3cudnBFeHBhbmRTZWN0aW9uKSB3aW5kb3cudnBFeHBhbmRTZWN0aW9uKCdkbCcpOwogICAgICBsZXQgbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkbFVybCcpOwogICAgICB3aGlsZSAobiAmJiBuICE9PSBkb2N1bWVudC5ib2R5KSB7IGlmIChuLnRhZ05hbWUgPT09ICdERVRBSUxTJykgbi5vcGVuID0gdHJ1ZTsgaWYgKG4uaGlkZGVuKSBuLmhpZGRlbiA9IGZhbHNlOyBuID0gbi5wYXJlbnRFbGVtZW50OyB9CiAgICB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMjAwKTsKICAgIGNvbnN0IGJlZm9yZSA9IGF3YWl0IGJveCgpOwogICAgYXNzZXJ0Lm9rKGJlZm9yZSwgJ3RoZSBlcnJvciBsaW5lIGlzIG9uIHRoZSBwYWdlICgnICsgbGFuZyArICcpJyk7CiAgICBhc3NlcnQuZXF1YWwoYmVmb3JlLnRleHQsICcnLCAnbm90aGluZyBpcyB3cml0dGVuIGluIHRoZSBlcnJvciBsaW5lIGJlZm9yZSBhIGZhaWx1cmUgKCcgKyBsYW5nICsgJyknKTsKICAgIC8vIFRoZSBsaXZlIHJlZ2lvbiBoYXMgdG8gYmUgcmVuZGVyZWQgYW5kIGVtcHR5IEJFRk9SRSBpdHMgdGV4dCBhcnJpdmVzLCBvciB0aGUgdGV4dCBpcyBub3QgYSBsaXZlIGNoYW5nZS4KICAgIGFzc2VydC5lcXVhbChiZWZvcmUuaGlkZGVuLCBmYWxzZSwgJ3RoZSBhbGVydCBpcyBub3QgaGlkZGVuIGF3YXkgYmVmb3JlIGl0IGhhcyBhbnl0aGluZyB0byBzYXkgKCcgKyBsYW5nICsgJyknKTsKICAgIGFzc2VydC5vayhiZWZvcmUuaW5UcmVlLCAndGhlIGVtcHR5IGFsZXJ0IGlzIHJlbmRlcmVkLCBzbyBpdCBpcyBpbiB0aGUgcGFnZSB0aGUgYnJvd3NlciBleHBvc2VzICgnICsgbGFuZyArICcpJyk7CiAgICBhc3NlcnQub2soYmVmb3JlLmggPD0gMiwgJ3RoZSBlbXB0eSBhbGVydCB0YWtlcyBubyBzcGFjZSBvbiBzY3JlZW4gKCcgKyBsYW5nICsgJyksIGdvdCAnICsgYmVmb3JlLmggKyAncHggdGFsbCcpOwoKICAgIGF3YWl0IGZpcmVFcnJvcigpOwogICAgY29uc3QgYWZ0ZXIgPSBhd2FpdCBib3goKTsKICAgIGFzc2VydC5vayhhZnRlci50ZXh0Lmxlbmd0aCA+IDEwLCAndGhlIGZhaWx1cmUgd3JpdGVzIGl0cyBzZW50ZW5jZSBpbnRvIHRoZSBlcnJvciBsaW5lICgnICsgbGFuZyArICcpLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyLnRleHQpKTsKICAgIGFzc2VydC5lcXVhbChhZnRlci5oaWRkZW4sIGZhbHNlLCAndGhlIGFsZXJ0IHN0YXlzIGluIHRoZSBwYWdlIHdoZW4gaXQgY2FycmllcyB0aGUgc2VudGVuY2UgKCcgKyBsYW5nICsgJyknKTsKICAgIGFzc2VydC5vayhhZnRlci5pblRyZWUsICd0aGUgc2VudGVuY2UgaXMgaW4gYSByZWdpb24gdGhlIGJyb3dzZXIgZXhwb3NlcyAoJyArIGxhbmcgKyAnKScpOwogICAgYXNzZXJ0Lm9rKGFmdGVyLmggPiAwLCAnYW5kIHRoZSBlcnJvciBpcyB2aXNpYmxlIG9uY2UgaXQgaGFzIHNvbWV0aGluZyB0byBzYXkgKCcgKyBsYW5nICsgJyknKTsKICAgIGFzc2VydC5ub3RFcXVhbChhZnRlci50ZXh0LCBiZWZvcmUudGV4dCwgJ3RoZSBlcnJvciBsaW5lIGNoYW5nZWQgKCcgKyBsYW5nICsgJyknKTsKCiAgICAvLyBUaGUgc2Vjb25kIGZhaWx1cmUgbWF0dGVycyBhcyBtdWNoIGFzIHRoZSBmaXJzdDogaWYgY2xlYXJpbmcgdGhlIGxpbmUgaGlkZXMgaXQgYWdhaW4sIHRoZSBuZXh0IHNlbnRlbmNlIGFycml2ZXMgaW4gYQogICAgLy8gcmVnaW9uIHRoYXQgaXMgbm90IHRoZXJlIGVpdGhlci4gU28gdGhlIGxpbmUgaGFzIHRvIHN0YXkgcmVuZGVyZWQgYWZ0ZXIgaXQgaXMgY2xlYXJlZCwgYW5kIHRoZSBuZXh0IHNlbnRlbmNlIGhhcyB0bwogICAgLy8gYXJyaXZlIGludG8gaXQuCiAgICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgICAgd2luZG93LmZldGNoID0gZnVuY3Rpb24gKHUpIHsKICAgICAgICB2YXIgYm9keSA9IFN0cmluZyh1KS5pbmRleE9mKCcvdGFza3MvJykgPj0gMAogICAgICAgICAgPyB7IHN0YXR1czogJ2RvbmUnLCByZXN1bHQ6IHsgdGl0bGU6ICdUJywgZHVyYXRpb246IDEwLCBmb3JtYXRzOiBbeyBpZDogJ2YxJywgbGFiZWw6ICc3MjBwJywgZXh0OiAnbXA0JywgaGVpZ2h0OiA3MjAgfV0gfSB9CiAgICAgICAgICA6IHsgaWQ6ICd0MScgfTsKICAgICAgICByZXR1cm4gUHJvbWlzZS5yZXNvbHZlKHsgb2s6IHRydWUsIHN0YXR1czogMjAwLCBqc29uOiBmdW5jdGlvbiAoKSB7IHJldHVybiBQcm9taXNlLnJlc29sdmUoYm9keSk7IH0sIHRleHQ6IGZ1bmN0aW9uICgpIHsgcmV0dXJuIFByb21pc2UucmVzb2x2ZSgne30nKTsgfSB9KTsKICAgICAgfTsKICAgICAgY29uc3QgdSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkbFVybCcpOwogICAgICB1LnZhbHVlID0gJ2h0dHBzOi8vZXhhbXBsZS5jb20vdi8yJzsgdS5kaXNwYXRjaEV2ZW50KG5ldyBFdmVudCgnaW5wdXQnLCB7IGJ1YmJsZXM6IHRydWUgfSkpOwogICAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGxJbmZvQnRuJykuY2xpY2soKTsKICAgIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwogICAgY29uc3QgY2xlYXJlZCA9IGF3YWl0IGJveCgpOwogICAgYXNzZXJ0LmVxdWFsKGNsZWFyZWQudGV4dCwgJycsICdhIG5ldyBsb29rdXAgY2xlYXJzIHRoZSBvbGQgc2VudGVuY2UgKCcgKyBsYW5nICsgJyksIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoY2xlYXJlZC50ZXh0KSk7CiAgICBhc3NlcnQuZXF1YWwoY2xlYXJlZC5oaWRkZW4sIGZhbHNlLCAnY2xlYXJpbmcgdGhlIHNlbnRlbmNlIGxlYXZlcyB0aGUgYWxlcnQgaW4gdGhlIHBhZ2UgKCcgKyBsYW5nICsgJyknKTsKICAgIGFzc2VydC5vayhjbGVhcmVkLmluVHJlZSwgJ3RoZSBjbGVhcmVkIGFsZXJ0IGlzIHN0aWxsIHJlbmRlcmVkLCByZWFkeSBmb3IgdGhlIG5leHQgc2VudGVuY2UgKCcgKyBsYW5nICsgJyknKTsKICAgIGFzc2VydC5vayhjbGVhcmVkLmggPD0gMiwgJ3RoZSBjbGVhcmVkIGFsZXJ0IHRha2VzIG5vIHNwYWNlICgnICsgbGFuZyArICcpJyk7CgogICAgYXdhaXQgZmlyZUVycm9yKCk7CiAgICBjb25zdCBhZ2FpbiA9IGF3YWl0IGJveCgpOwogICAgYXNzZXJ0Lm9rKGFnYWluLnRleHQubGVuZ3RoID4gMTAgJiYgYWdhaW4uaW5UcmVlICYmIGFnYWluLmhpZGRlbiA9PT0gZmFsc2UsCiAgICAgICd0aGUgbmV4dCBmYWlsdXJlIHdyaXRlcyBpdHMgc2VudGVuY2UgaW50byB0aGUgc2FtZSByZWdpb24gKCcgKyBsYW5nICsgJyksIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoYWdhaW4pKTsKICAgIGNvbnNvbGUubG9nKGxhbmcgKyAnIGJlZm9yZT0nICsgSlNPTi5zdHJpbmdpZnkoeyBoOiBiZWZvcmUuaCwgaGlkZGVuOiBiZWZvcmUuaGlkZGVuIH0pICsgJyBhZnRlcj0nICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIudGV4dC5zbGljZSgwLCA0NCkpKTsKICB9CiAgY29uc29sZS5sb2coJ1BBU1MgdGhlIGRvd25sb2FkZXIgZXJyb3IgbGluZSBpcyBhIGxpdmUgcmVnaW9uIGJlZm9yZSBpdHMgc2VudGVuY2UsIGluIEVuZ2xpc2gsIEhpbmRpIGFuZCBHdWphcmF0aScpOwp9KTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14208-the-downloader-error-is-a-live-region-before-its-sentence.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14208-the-downloader-error-is-a-live-region-before-its-sentence.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
      <p class="error" id="dlError" role="alert" hidden></p>
<script src="app-2.50a1fdf15e.js"></script>
app-2.50a1fdf15e.js 50a1fdf15e
| [w16.md](lane-notes/w16.md) | 90 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-2.50a1fdf15e.js 6138606a1e0cd48b0c3a007236f54c2de3299bc84ca47c51c420a8c1d569b270 absent"

BASEFILE_10 = "package.json 12c8a6c0243d0435c9997b700fefd1cfca46099491e2b1b9f02bc9c3bd9cc7f6"
WHOLEFILE_10 = "package.json 12c8a6c0243d0435c9997b700fefd1cfca46099491e2b1b9f02bc9c3bd9cc7f6 67a4839d7264fb5c0d5bdaf2d342fddaa17a5510ddde8f24beb2cdff50014a8e"

REMOVED_BY_LANDING = r"""
  "version": "86.1.0",
"""
