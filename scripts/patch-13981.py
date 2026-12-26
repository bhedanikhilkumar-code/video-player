# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html f0c49f449fa26746d4c1f6d9ab1c81a1f57a3dc9c89525d42a6a295e3cf29e6a 078192f788770f9c5f23ea8c3c5415590e21ad45d59a3f69095c7e61fd2f2765"
HUNKS_0 = "index.html 1 489"
BASEFILE_1 = "docs/lane-notes/w16.md 20d04feb4570efb7219751d7a0d2c71a6a01fc5ae525e5de24f0a3833cb2e61e"
HUNKS_1 = "docs/lane-notes/w16.md 1 2034"
WHOLEFILE_2 = "docs/lane-notes.md d6a800cdc8b479c4216ed8508a72f6bcf510858fbea230b4375b4f1248f01d22 6cbf80a745008c859c27b6d6bfd6c1f02668646b3c977d7841501f7df6d2fbdb"
HUNKS_2 = "docs/lane-notes.md 1 1572"
WHOLEFILE_3 = "tests/round13981-the-info-section-says-what-it-is.browser.cjs absent 9016766cb538f4892af55debc487f029d0970712b4517f8fcc6f215b62134da8"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 0f79bb193..779ed8077 100644
--- a/index.html
+++ b/index.html
@@ -5098,7 +5098,7 @@ window.vpEnterFs=function(v){var no=function(){try{window.toast(window.T("Full s
       </div></div>
     </section>
 
-    <section id="about">
+    <section id="about" aria-labelledby="aboutNoteTitle">
       <div class="note">
         <strong id="aboutNoteTitle">Good to know</strong>
         <div class="sec-body" id="about-body"><div class="sec-body-in">
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 06d16bd2c..4dc7e6caf 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1422,3 +1422,21 @@ Its second case seeded ten days of rows and called that a fully tracked last wee
 so this week's Monday was compared against nothing and the card honestly read "33% more than last week". The seed spans
 fourteen days now, so both sides cover the same four weekdays, and the case asserts what its comment says: no note, no
 compared figure. Nothing in the app changed.
+
+## The Info section says what it is
+
+`#about` is a `<section>` whose first line is `<strong id="aboutNoteTitle">Good to know</strong>`. A strong is not a heading, and the
+section carried no `aria-labelledby` and no `aria-label`, so a screen reader arriving in it announced nothing at all. Measured on
+the tip in all three languages: `{"lb":null,"label":null,"by":null}`, with the words sitting in the strong the whole time.
+
+The repair adds `aria-labelledby="aboutNoteTitle"`, so the section is named by the line it already opens with. No new string, no new
+translation: the strong's own text is the name, and it already follows the language - Good to know / जानना ज़रूरी / જાણવા જેવું.
+
+The guard reads the name the way a screen reader resolves it, aria-labelledby to its target's text, in English, Hindi and Gujarati,
+and requires it to be the visible words rather than a separate string, under forty characters so it is a name and not a paragraph.
+It also builds an unnamed section first and requires it to read as unnamed, so a pass cannot come from a check that cannot tell the
+two apart.
+
+The two review sections in the player panel (ciReview500, ccReview501) are the other half of this subject and are NOT in this round:
+they sit behind "open a local file, then import an itinerary that matches it", and a guard that cannot open them cannot see their
+names. They need a driven import before anyone changes their headings.
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 159f2ad53..fbe7ee94d 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 33 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 7 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 46 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 78 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 79 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 1 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 2 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F3 = base64.b64decode(r'''LyogUm91bmQgQE5AICh3MTYsIHNjcmVlbiByZWFkZXIpOiB0aGUgSW5mbyBzZWN0aW9uIHNheXMgd2hhdCBpdCBpcy4KCiAgICNhYm91dCBpcyBhIGA8c2VjdGlvbj5gIHdob3NlIGZpcnN0IGxpbmUgaXMgYDxzdHJvbmcgaWQ9ImFib3V0Tm90ZVRpdGxlIj5Hb29kIHRvIGtub3c8L3N0cm9uZz5gIC0gYSBzdHJvbmcsIG5vdCBhIGhlYWRpbmcgLSBhbmQKICAgdGhlIHNlY3Rpb24gY2FycmllZCBubyBhcmlhLWxhYmVsbGVkYnkgYW5kIG5vIGFyaWEtbGFiZWwuIEEgc2NyZWVuIHJlYWRlciBhcnJpdmluZyBpbiBpdCBhbm5vdW5jZWQgbm90aGluZzogbWVhc3VyZWQgb24gdGhlIHRpcCwKICAgYHsibGIiOm51bGwsImxhYmVsIjpudWxsLCJieSI6bnVsbH1gIGluIEVuZ2xpc2gsIEhpbmRpIGFuZCBHdWphcmF0aSwgd2l0aCB0aGUgd29yZHMgc2l0dGluZyBpbiB0aGUgc3Ryb25nIHRoZSB3aG9sZSB0aW1lLgoKICAgVGhlIGZpeCBuYW1lcyB0aGUgc2VjdGlvbiB3aXRoIHRoZSB3b3JkcyB0aGUgYXBwIGFscmVhZHkgc2hvd3MsIHNvIHRoZXJlIGlzIG5vIG5ldyBzdHJpbmcgYW5kIG5vIG5ldyB0cmFuc2xhdGlvbjogdGhlIGxhYmVsIGlzCiAgIHRoZSBzdHJvbmcncyBvd24gdGV4dCwgd2hpY2ggYWxyZWFkeSBmb2xsb3dzIHRoZSBsYW5ndWFnZSAoR29vZCB0byBrbm93IC8g4KSc4KS+4KSo4KSo4KS+IOCknOCkvOCksOClguCksOClgCAvIOCqnOCqvuCqo+CqteCqviDgqpzgq4fgqrXgq4HgqoIpLgoKICAgVGhpcyByZWFkcyB0aGUgbmFtZSB0aGUgd2F5IGEgc2NyZWVuIHJlYWRlciByZXNvbHZlcyBpdCAtIGFyaWEtbGFiZWxsZWRieSB0byBpdHMgdGFyZ2V0J3MgdGV4dCAtIGFuZCBpdCBwcm92ZXMgaXQgY2FuIHRlbGwgYW4KICAgdW5uYW1lZCBzZWN0aW9uIGZyb20gYSBuYW1lZCBvbmUgYmVmb3JlIGl0IHJlcG9ydHMuICovCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwoKY29uc3Qgcm9vdCA9IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpOwpjb25zdCBwYWdlID0gZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihyb290LCAnaW5kZXguaHRtbCcpLCAndXRmOCcpOwpjb25zdCBhYm91dCA9IHBhZ2Uuc2xpY2UocGFnZS5pbmRleE9mKCdpZD0iYWJvdXQiJyksIHBhZ2UuaW5kZXhPZignaWQ9ImFib3V0IicpICsgNDAwKTsKYXNzZXJ0Lm1hdGNoKGFib3V0LCAvYXJpYS1sYWJlbGxlZGJ5PSJhYm91dE5vdGVUaXRsZSIvLAogICd0aGUgSW5mbyBzZWN0aW9uIG5hbWVzIGl0c2VsZiBieSB0aGUgbGluZSBpdCBvcGVucyB3aXRoOiAnICsgYWJvdXQuc2xpY2UoMCwgMTYwKSk7CgpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgZXJyb3JzIH0pID0+IHsKICBjb25zdCByZWFkID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBzID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignI2Fib3V0Jyk7CiAgICBjb25zdCBsYiA9IHMuZ2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsbGVkYnknKTsKICAgIGNvbnN0IGJ5ID0gbGIgPyBsYi5zcGxpdCgvXHMrLykubWFwKChpZCkgPT4gKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKSB8fCB7fSkudGV4dENvbnRlbnQgfHwgJycpLmpvaW4oJyAnKS50cmltKCkgOiAnJzsKICAgIHJldHVybiB7IGxiLCBsYWJlbDogcy5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnKSwgYnksIHNob3duOiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Fib3V0Tm90ZVRpdGxlJykgfHwge30pLnRleHRDb250ZW50IHx8ICcnIH07CiAgfSk7CgogIC8vIHRoZSByZWFkaW5nIGNhbiB0ZWxsIGFuIHVubmFtZWQgc2VjdGlvbiBmcm9tIGEgbmFtZWQgb25lLCBzbyBhIHBhc3MgYmVsb3cgbWVhbnMgc29tZXRoaW5nCiAgY29uc3Qgc2VudGluZWwgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IHByb2JlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc2VjdGlvbicpOwogICAgcHJvYmUuaWQgPSAndzE2LXVubmFtZWQtcHJvYmUnOwogICAgZG9jdW1lbnQuYm9keS5hcHBlbmRDaGlsZChwcm9iZSk7CiAgICBjb25zdCBsYiA9IHByb2JlLmdldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbGxlZGJ5Jyk7CiAgICBjb25zdCBvdXQgPSB7IGxiLCBieTogJycgfTsKICAgIHByb2JlLnJlbW92ZSgpOwogICAgcmV0dXJuIG91dDsKICB9KTsKICBhc3NlcnQuZXF1YWwoc2VudGluZWwubGIsIG51bGwsICdhIHNlY3Rpb24gd2l0aCBubyBhcmlhLWxhYmVsbGVkYnkgcmVhZHMgYXMgdW5uYW1lZCwgc28gdGhlIGNoZWNrIGJlbG93IGNhbiBmYWlsJyk7CgogIGZvciAoY29uc3QgbGcgb2YgWydlbicsICdoaScsICdndSddKSB7CiAgICBpZiAobGcgIT09ICdlbicpIHsKICAgICAgYXdhaXQgcC5sb2NhdG9yKCcjbGFuZ0J0bicpLmNsaWNrKCk7CiAgICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKChsKSA9PiBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQubGFuZyA9PT0gbCwgbGcsIHsgdGltZW91dDogMTUwMDAgfSk7CiAgICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNjAwKTsKICAgIH0KICAgIGNvbnN0IGdvdCA9IGF3YWl0IHJlYWQoKTsKICAgIGFzc2VydC5lcXVhbChnb3QubGIsICdhYm91dE5vdGVUaXRsZScsIGxnICsgJzogdGhlIEluZm8gc2VjdGlvbiBwb2ludHMgYXQgdGhlIGxpbmUgaXQgb3BlbnMgd2l0aCcpOwogICAgYXNzZXJ0Lm9rKGdvdC5ieSAmJiBnb3QuYnkubGVuZ3RoID4gMiwgbGcgKyAnOiBhbmQgdGhhdCBsaW5lIGhhcyB3b3JkcyBpbiBpdCwgc28gdGhlIG5hbWUgaXMgbm90IGVtcHR5OiAnICsgSlNPTi5zdHJpbmdpZnkoZ290KSk7CiAgICBhc3NlcnQuZXF1YWwoZ290LmJ5LCBnb3Quc2hvd24sIGxnICsgJzogdGhlIG5hbWUgaXMgdGhlIGxpbmUgdGhlIHBlcnNvbiBjYW4gc2VlLCBub3QgYSBzZXBhcmF0ZSBzdHJpbmc6ICcgKyBKU09OLnN0cmluZ2lmeShnb3QpKTsKICAgIGFzc2VydC5vayhnb3QuYnkubGVuZ3RoIDwgNDAsIGxnICsgJzogYW5kIGl0IGlzIGEgbmFtZSByYXRoZXIgdGhhbiBhIHBhcmFncmFwaDogJyArIGdvdC5ieS5sZW5ndGggKyAnIGNoYXJhY3RlcnMnKTsKICB9CiAgYXNzZXJ0LmRlZXBFcXVhbChlcnJvcnMsIFtdKTsKICBjb25zb2xlLmxvZygnUEFTUyB0aGUgSW5mbyBzZWN0aW9uIGhhcyBhIG5hbWUgaW4gYWxsIHRocmVlIGxhbmd1YWdlcywgYW5kIGl0IGlzIHRoZSBsaW5lIGl0IG9wZW5zIHdpdGgnKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13981-the-info-section-says-what-it-is.browser.cjs') or '.', exist_ok=True)
io.open('tests/round13981-the-info-section-says-what-it-is.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
    <section id="about">
| [w16.md](lane-notes/w16.md) | 78 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

BASEFILE_4 = "rounds/NUMBERS.md 4f0ec873e527f5e9aadeb775c4cbdeda1071099a45e721f56ccaea488d571aef"
WHOLEFILE_4 = "rounds/NUMBERS.md 4f0ec873e527f5e9aadeb775c4cbdeda1071099a45e721f56ccaea488d571aef 4f0ec873e527f5e9aadeb775c4cbdeda1071099a45e721f56ccaea488d571aef"

BASEFILE_5 = "package.json 48b5863ae3e4a211afb4137cb3cc91feea2e8163a8174b53b7c13700206f7e21"
WHOLEFILE_5 = "package.json 48b5863ae3e4a211afb4137cb3cc91feea2e8163a8174b53b7c13700206f7e21 690ca4a04b924479dec0c6d8dabcf8e43272ebc6eaa922d0e44258cab26ab01c"

REMOVED_BY_LANDING = r"""
  "version": "73.3.0",
"""
