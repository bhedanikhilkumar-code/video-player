# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "index.html 8000dd209b58a6a80ec90813ccbe97aac18219b22bf5eee531d9458da004c0c6"
HUNKS_0 = "index.html 1 1717"
BASEFILE_1 = "docs/lane-notes/w16.md 8c2296072de587cec43d76c3e9c4255b79cc5bca86ac4d8c217f765e1f941162"
HUNKS_1 = "docs/lane-notes/w16.md 1 2083"
WHOLEFILE_2 = "docs/lane-notes.md 2b265819b1ba5e690391dbdb441786bde2f491c4d0e733f8895c427874960535 4ac93619211062ccc62f58ad0f05dc1313ea06c59b83962aaed032f4e0be5625"
HUNKS_2 = "docs/lane-notes.md 1 1572"
WHOLEFILE_3 = "tests/round14112-a-section-link-takes-focus-with-it.browser.cjs absent 07c965d306449376df9407ddb420de932ed5563e82f6bfa6eeab01ed7056409c"
BASEFILE_4 = "rounds/NUMBERS.md 922f83801b635b04b84090e2034a1ce1e9c507c758dca5260b58ae8c069eb86e"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 05d830d32..897a2e046 100644
--- a/index.html
+++ b/index.html
@@ -10015,6 +10015,21 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
     if (!el || !el.closest) return;
     var sec = el.closest("section.sec-collapsed");
     if (sec) setState(sec.id, false, false);
+    /* Round 14112 (w16): the section nav scrolled and left focus on the link. A keyboard or screen-reader user who
+       picked "Sound" stayed in the tab order up by the header, so the next Tab went to the control after the nav rather
+       than into the section they asked for - measured: document.activeElement was still the link and the target section
+       carried no tabindex. This is the skip-link pattern the page already uses elsewhere: the target takes focus, so the
+       next Tab continues inside it. Only when the link points at something on this page, and never when it is already
+       focusable. */
+    if (!el.hasAttribute("tabindex") && !el.matches("a[href], button, input, select, textarea, [contenteditable]")) {
+      el.setAttribute("tabindex", "-1");
+    }
+    // After the click has finished, not during it: the music bar's own handler takes focus for the row it opened, and a
+    // focus set in the capture phase was overwritten inside the same dispatch - measured, focus ended on the music bar's
+    // "Make room" button instead of the section the link named.
+    setTimeout(function () {
+      try { el.focus({ preventScroll: true }); } catch (eFocus) { try { el.focus(); } catch (eFocus2) {} }
+    }, 0);
   }, true);
   // Opening the page on a link into a folded section opens it too.
   if (location.hash.length > 1) {
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index a007c6257..9ebefdda5 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1568,3 +1568,23 @@ speaking again. It is held for 1.2 s, which is well past the deferred passes, th
 Measured through a MutationObserver over the whole page, resolving each write to its nearest live region and ignoring
 `aria-live="off"`: base 119 regions / 147 writes; after the fix, one region - `langSaid` - with "भाषा: हिन्दी" in a
 `role=status` region.
+
+## A section link takes focus to the section it names
+
+The page's section nav is a row of in-page links: Link, Player, Music mode, Gestures, Sound, Speed, and so on. Clicking one
+scrolled to the section and stopped there. Measured with a real click: `document.activeElement` was still the nav link,
+`location.hash` was empty, and the target section carried no `tabindex` - so a keyboard or screen-reader user who picked
+"Sound" heard nothing, stayed in the tab order up by the header, and the next Tab went to the control after the nav rather
+than into the section they had asked for.
+
+The repair is the skip-link pattern the page already uses elsewhere: the target takes `tabindex="-1"` (only when it is not
+already focusable) and is focused, so the next Tab continues inside the section.
+
+One thing the first attempt got wrong, and the measurement caught it: a focus set in the capture phase is overwritten inside
+the same click dispatch. The music bar's own handler takes focus when a link inside it is clicked, so the read-back showed
+`musicBar :: Make room for your music` for every control-row link. The focus now happens after the dispatch (a zero timeout),
+which is also the order a person experiences - the page finishes reacting, then focus lands.
+
+Scope: the guard covers links whose target is a page section, which is the nav this round is about. The `#ctl-*` anchors
+inside the music bar point at its own controls and that bar moves focus itself when a row opens; that is a separate question,
+not folded in here.
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index f2066c7f7..d444944c3 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 34 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 7 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 46 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 85 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 86 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 4 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F3 = base64.b64decode(r'''Ly8gVGhlIHBhZ2UncyBzZWN0aW9uIG5hdiBpcyBhIHNldCBvZiBpbi1wYWdlIGxpbmtzLiBDbGlja2luZyBvbmUgc2Nyb2xscyB0byB0aGUgc2VjdGlvbjsgYmVmb3JlIHRoaXMgcm91bmQgaXQgbGVmdCBmb2N1cyBvbgovLyB0aGUgbGluaywgc28gYSBrZXlib2FyZCBvciBzY3JlZW4tcmVhZGVyIHVzZXIgd2hvIHBpY2tlZCAiU291bmQiIHN0YXllZCBpbiB0aGUgdGFiIG9yZGVyIHVwIGJ5IHRoZSBoZWFkZXIgYW5kIHRoZSBuZXh0IFRhYgovLyB3ZW50IHRvIHRoZSBjb250cm9sIGFmdGVyIHRoZSBuYXYgaW5zdGVhZCBvZiBpbnRvIHRoZSBzZWN0aW9uIHRoZXkgYXNrZWQgZm9yLiBUaGlzIGd1YXJkIGNsaWNrcyBlYWNoIG5hdiBsaW5rIHRoZSB3YXkgdGhlCi8vIHBhZ2UgaGFuZGxlcyBpdCBhbmQgcmVhZHMgZG9jdW1lbnQuYWN0aXZlRWxlbWVudDogdGhlIHNlY3Rpb24sIG9yIHNvbWV0aGluZyBpbnNpZGUgaXQsIGhhcyB0byBoYXZlIGZvY3VzLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IGJvb3QoKTsKICAvLyBUaGUgc2VjdGlvbiBuYXYgaXMgd2hhdCB0aGlzIHJvdW5kIGlzIGFib3V0OiBsaW5rcyB3aG9zZSB0YXJnZXQgaXMgYSBwYWdlIHNlY3Rpb24uIFRoZSBhbmNob3JzIGluc2lkZSB0aGUgbXVzaWMgYmFyCiAgLy8gdGhhdCBwb2ludCBhdCBpdHMgb3duIGNvbnRyb2xzICgjY3RsLSopIGFyZSBub3QgaW4gdGhpcyBndWFyZCAtIHRoYXQgYmFyIG1vdmVzIGZvY3VzIGl0c2VsZiB3aGVuIGEgcm93IGlzIG9wZW5lZCwgYW5kCiAgLy8gaXQgaXMgbmFtZWQgaW4gdGhlIGxhbmUgbm90ZSBhcyBpdHMgb3duIHF1ZXN0aW9uIHJhdGhlciB0aGFuIHF1aWV0bHkgZm9sZGVkIGluIGhlcmUuCiAgY29uc3QgbGlua3MgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IFsuLi5uZXcgU2V0KFsuLi5kb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCdhW2hyZWZePSIjIl0nKV0KICAgIC5tYXAoKGEpID0+IGEuZ2V0QXR0cmlidXRlKCdocmVmJykpCiAgICAuZmlsdGVyKChoKSA9PiB7CiAgICAgIGlmICghaCB8fCBoLmxlbmd0aCA8IDIpIHJldHVybiBmYWxzZTsKICAgICAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChoLnNsaWNlKDEpKTsKICAgICAgcmV0dXJuICEhZWwgJiYgZWwudGFnTmFtZSA9PT0gJ1NFQ1RJT04nOwogICAgfSkpXSk7CiAgYXNzZXJ0Lm9rKGxpbmtzLmxlbmd0aCA+PSAzLCAndGhlIHBhZ2UgY2FycmllcyBpdHMgc2VjdGlvbiBuYXYsIGZvdW5kICcgKyBKU09OLnN0cmluZ2lmeShsaW5rcykpOwoKICBjb25zdCBtaXNzZXMgPSBbXTsKICBmb3IgKGNvbnN0IGhyZWYgb2YgbGlua3Muc2xpY2UoMCwgMTApKSB7CiAgICBjb25zdCBjbGlja2VkID0gYXdhaXQgcC5ldmFsdWF0ZSgoaCkgPT4gewogICAgICBjb25zdCBhID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignYVtocmVmPSInICsgaCArICciXScpOwogICAgICBpZiAoIWEpIHJldHVybiBmYWxzZTsKICAgICAgYS5jbGljaygpOwogICAgICByZXR1cm4gdHJ1ZTsKICAgIH0sIGhyZWYpOwogICAgaWYgKCFjbGlja2VkKSBjb250aW51ZTsKICAgIC8vIFJlYWQgb24gYSBsYXRlciB0aWNrOiB0aGUgcGFnZSdzIG93biBoYW5kbGVycyBydW4gaW5zaWRlIHRoZSBjbGljaywgYW5kIHRoZSBtdXNpYyBiYXIgbW92ZXMgZm9jdXMgZm9yIHRoZSByb3cgaXQKICAgIC8vIG9wZW5zLCBzbyBhIHJlYWQgaW5zaWRlIHRoZSBkaXNwYXRjaCBtZWFzdXJlcyB0aGF0IGhhbmRsZXIgaW5zdGVhZCBvZiB0aGUgb25lIHRoaXMgcm91bmQgY2hhbmdlcy4KICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNjApOwogICAgY29uc3QgZ290ID0gYXdhaXQgcC5ldmFsdWF0ZSgoaCkgPT4gewogICAgICBjb25zdCB0YXJnZXQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChoLnNsaWNlKDEpKTsKICAgICAgY29uc3QgYSA9IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQ7CiAgICAgIGNvbnN0IHdoZXJlID0gIWEgPyAnbm9uZScgOiBhID09PSB0YXJnZXQgPyAndGFyZ2V0JyA6ICh0YXJnZXQgJiYgdGFyZ2V0LmNvbnRhaW5zKGEpID8gJ2luc2lkZScgOiAoYS5pZCB8fCBhLnRhZ05hbWUudG9Mb3dlckNhc2UoKSkgKyAnIDo6ICcgKyAoYS5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnKSB8fCAoYS50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpLnNsaWNlKDAsIDI0KSkpOwogICAgICByZXR1cm4geyB0YXJnZXQ6ICEhdGFyZ2V0LCB3aGVyZTogd2hlcmUsIHRhYmluZGV4OiB0YXJnZXQgPyB0YXJnZXQuZ2V0QXR0cmlidXRlKCd0YWJpbmRleCcpIDogbnVsbCB9OwogICAgfSwgaHJlZik7CiAgICBpZiAoIWdvdC50YXJnZXQpIGNvbnRpbnVlOwogICAgaWYgKGdvdC53aGVyZSAhPT0gJ3RhcmdldCcgJiYgZ290LndoZXJlICE9PSAnaW5zaWRlJykgbWlzc2VzLnB1c2goaHJlZiArICcgLT4gJyArIGdvdC53aGVyZSk7CiAgfQogIGFzc2VydC5kZWVwRXF1YWwobWlzc2VzLCBbXSwKICAgICdldmVyeSBzZWN0aW9uIGxpbmsgdGFrZXMgZm9jdXMgdG8gdGhlIHNlY3Rpb24gaXQgbmFtZXM7IHRoZXNlIGRpZCBub3Q6ICcgKyBKU09OLnN0cmluZ2lmeShtaXNzZXMpKTsKICBjb25zdCBhZnRlciA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgYSA9IGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQ7CiAgICByZXR1cm4gYSA/IHsgaWQ6IGEuaWQgfHwgYS50YWdOYW1lLnRvTG93ZXJDYXNlKCksIGluc2lkZTogISFhLmNsb3Nlc3QoJ3NlY3Rpb24sIG1haW4sIGRpdicpIH0gOiBudWxsOwogIH0pOwogIGFzc2VydC5vayhhZnRlciAmJiBhZnRlci5pbnNpZGUsICdmb2N1cyBlbmRzIGluc2lkZSB0aGUgcGFnZSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwogIGNvbnNvbGUubG9nKCdsaW5rcz0nICsgbGlua3MubGVuZ3RoICsgJyBsYXN0PScgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwogIGNvbnNvbGUubG9nKCdQQVNTIGEgc2VjdGlvbiBsaW5rIHRha2VzIGZvY3VzIHRvIHRoZSBzZWN0aW9uIGl0IG5hbWVzJyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14112-a-section-link-takes-focus-with-it.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14112-a-section-link-takes-focus-with-it.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
| [w16.md](lane-notes/w16.md) | 85 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

BASEFILE_5 = "package.json dac0107a87b4e8ba6f59bd4b2b51af805ed066125b3316deda7481428e64fd52"
WHOLEFILE_5 = "package.json dac0107a87b4e8ba6f59bd4b2b51af805ed066125b3316deda7481428e64fd52 8c3ce5310bacf84ffb5a54afcd92ae24ccba3630c0fd02db93515450dde13d29"

REMOVED_BY_LANDING = r"""
  "version": "79.3.0",
"""
