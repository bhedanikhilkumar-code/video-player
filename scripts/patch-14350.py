# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round14350-the-calm-motion-promise-holds.browser.cjs absent a69d66346004df2f2f2310a2c019961f14bd8e834cb24509b12848a86c801149"
BASEFILE_1 = "docs/lane-notes/w16.md 07f31b049e522bd7c761791f195298b6c8cce35c467c5dc2e4ab58985c9c20b1"
HUNKS_1 = "docs/lane-notes/w16.md 1 2175"
WHOLEFILE_2 = "docs/lane-notes.md 22c0cea88f4edefe11b328f59763c7da9840af4cfcdd03e032bdd814851d3adc 04be503048ce3c4854d6b3f7256f5674240fdd844540ccdc1593f56694e6db04"
HUNKS_2 = "docs/lane-notes.md 1 1574"
BASEFILE_3 = "rounds/NUMBERS.md 69b6561995b7c7a616ff8dce12ca5600a3fd23ef78781cfc6b5e25de2434d874"
HUNK_1 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index fdf99dc6d..1601386aa 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1786,3 +1786,21 @@ translation table - is what has to be read carefully: keys arrive in the table b
 as `TR_MSG["English"] = [...]` assignments, and a diff that only knows the first form reported 69 missing strings where 26
 were real. Even then a missing entry is only a lead, not a defect: the sentence above was in the table and still reached the
 screen in English, because the element carrying it never asked for a translation.
+
+## A regression pin for the calm-motion promise
+
+The switch says what it does: "Stops app animations, ripples, smooth scrolling and vibration. Your device's reduced-motion
+setting always takes priority." Measured on the page at 390x844, counting the transition and animation events the page
+actually fires rather than trusting the stylesheet: with motion on, one sequence - Search palette open, type, close, a toast,
+a section opening, a scroll to the mini dock - starts 70 events, 69 of them longer than 50 ms (the palette's frost, card and
+row cascade among them). With the app's own calm-motion switch on the same sequence starts 0, on every surface tried:
+palette, toast, section, scroll to the mini dock, mini dock itself, fullscreen enter and exit, and a sheet opening. With the
+device's `prefers-reduced-motion` emulated it is 0 again, which is the priority the switch's own title promises.
+
+The code side agrees: the bundles contain no `el.animate()` call, no `scrollIntoView` with a bare `behavior: "smooth"` (every
+one goes through `window.vpReducedMotion() ? "auto" : "smooth"`), and the only vibration goes through the `__vpBuzz` wrapper
+that checks the same switch. So there was nothing to fix here - what was missing was anything holding it.
+
+The pin runs the sequence twice and requires both halves: motion on has to start at least five events, or a page that simply
+stopped animating everything would pass; calm motion has to start none, and the guard names whatever it catches. Deleting the
+`calm-motion` class toggle in `applyA11y()` turns it red.
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 7bffa7f86..8debb7ad7 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 55 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 96 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 97 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 12 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F0 = base64.b64decode(r'''Ly8gVGhlIGNhbG0tbW90aW9uIHN3aXRjaCBwcm9taXNlcyB0byBzdG9wIGFwcCBtb3Rpb246ICJTdG9wcyBhcHAgYW5pbWF0aW9ucywgcmlwcGxlcywgc21vb3RoIHNjcm9sbGluZyBhbmQgdmlicmF0aW9uLiBZb3VyCi8vIGRldmljZSdzIHJlZHVjZWQtbW90aW9uIHNldHRpbmcgYWx3YXlzIHRha2VzIHByaW9yaXR5LiIgVGhpcyBndWFyZCBtZWFzdXJlcyB0aGF0IHByb21pc2UgaW5zdGVhZCBvZiB0cnVzdGluZyB0aGUKLy8gc3R5bGVzaGVldDogaXQgcnVucyB0aGUgc2FtZSBzZXF1ZW5jZSBvZiBzdXJmYWNlcyB0d2ljZSAtIHRoZSBTZWFyY2ggcGFsZXR0ZSBvcGVuaW5nIGFuZCBjbG9zaW5nLCBhIHRvYXN0LCBhIHNlY3Rpb24KLy8gb3BlbmluZyBhbmQgYSBzY3JvbGwgdG8gdGhlIG1pbmkgZG9jayAtIGFuZCBjb3VudHMgZXZlcnkgdHJhbnNpdGlvbiBhbmQgYW5pbWF0aW9uIHRoYXQgYWN0dWFsbHkgc3RhcnRzLCBmcm9tIHRoZSBldmVudHMKLy8gdGhlIHBhZ2UgZmlyZXMuIE1vdGlvbiBvbjogdGhlIHNlcXVlbmNlIGlzIGJ1c3kgKHRoZSBwYWxldHRlIGFsb25lIHN0YXJ0cyBpdHMgZnJvc3QsIGNhcmQgYW5kIHJvdyBjYXNjYWRlKS4gQ2FsbSBtb3Rpb24gb246Ci8vIG5vdGhpbmcgc3RhcnRzIGF0IGFsbC4gVGhlIG1vdGlvbi1vbiBoYWxmIGlzIHdoYXQga2VlcHMgdGhlIGd1YXJkIGZyb20gYmVpbmcgdmFjdW91cyAtIGEgcGFnZSB0aGF0IHNpbXBseSBzdG9wcGVkCi8vIGFuaW1hdGluZyBldmVyeXRoaW5nIHdvdWxkIGZhaWwgaGVyZSByYXRoZXIgdGhhbiBwYXNzLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGNvbnN0IHJ1biA9IGFzeW5jIChjYWxtKSA9PiB7CiAgICBhd2FpdCBib290KCk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDkwMCk7CiAgICBpZiAoY2FsbSkgewogICAgICBjb25zdCBwcmVzc2VkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgICAgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjYWxtTW90aW9uQnRuJyk7CiAgICAgICAgaWYgKCFiKSByZXR1cm4gJ21pc3NpbmcnOwogICAgICAgIGlmIChiLmdldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJykgIT09ICd0cnVlJykgYi5jbGljaygpOwogICAgICAgIHJldHVybiBiLmdldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJyk7CiAgICAgIH0pOwogICAgICBhc3NlcnQuZXF1YWwocHJlc3NlZCwgJ3RydWUnLCAndGhlIGNhbG0tbW90aW9uIHN3aXRjaCB0dXJucyBvbicpOwogICAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDQwMCk7CiAgICB9CiAgICBjb25zdCBmbGFncyA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gKHsKICAgICAgY2FsbUNsYXNzOiBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuY2xhc3NMaXN0LmNvbnRhaW5zKCdjYWxtLW1vdGlvbicpLAogICAgICByZWR1Y2U6IHdpbmRvdy52cFJlZHVjZWRNb3Rpb24gPyB3aW5kb3cudnBSZWR1Y2VkTW90aW9uKCkgOiBudWxsLAogICAgfSkpOwogICAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgIHdpbmRvdy5fX21vdGlvbiA9IFtdOwogICAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCd0cmFuc2l0aW9ucnVuJywgKGUpID0+IHsKICAgICAgICB3aW5kb3cuX19tb3Rpb24ucHVzaCh7IGtpbmQ6ICd0cmFuc2l0aW9uJywgaWQ6IChlLnRhcmdldC5pZCB8fCAoZS50YXJnZXQuY2xhc3NOYW1lIHx8ICcnKS50b1N0cmluZygpLnNwbGl0KCcgJylbMF0gfHwgZS50YXJnZXQudGFnTmFtZS50b0xvd2VyQ2FzZSgpKS5zbGljZSgwLCA0MCksIHByb3A6IGUucHJvcGVydHlOYW1lIH0pOwogICAgICB9LCB0cnVlKTsKICAgICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignYW5pbWF0aW9uc3RhcnQnLCAoZSkgPT4gewogICAgICAgIHdpbmRvdy5fX21vdGlvbi5wdXNoKHsga2luZDogJ2FuaW1hdGlvbicsIGlkOiAoZS50YXJnZXQuaWQgfHwgKGUudGFyZ2V0LmNsYXNzTmFtZSB8fCAnJykudG9TdHJpbmcoKS5zcGxpdCgnICcpWzBdIHx8IGUudGFyZ2V0LnRhZ05hbWUudG9Mb3dlckNhc2UoKSkuc2xpY2UoMCwgNDApLCBwcm9wOiBlLmFuaW1hdGlvbk5hbWUgfSk7CiAgICAgIH0sIHRydWUpOwogICAgfSk7CiAgICBjb25zdCBzZXEgPSBbCiAgICAgICgpID0+IHsgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwYWxCdG4nKTsgaWYgKGIpIGIuY2xpY2soKTsgfSwgNzAwLAogICAgICAoKSA9PiB7IGNvbnN0IGkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBQYWxJbicpOyBpZiAoaSkgeyBpLnZhbHVlID0gJ3RoJzsgaS5kaXNwYXRjaEV2ZW50KG5ldyBFdmVudCgnaW5wdXQnLCB7IGJ1YmJsZXM6IHRydWUgfSkpOyB9IH0sIDUwMCwKICAgICAgKCkgPT4geyBjb25zdCBiID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwUGFsQ2xvc2UnKTsgaWYgKGIpIGIuY2xpY2soKTsgfSwgNjAwLAogICAgICAoKSA9PiB7IGlmICh3aW5kb3cudG9hc3QpIHdpbmRvdy50b2FzdCgnbW90aW9uIGd1YXJkJyk7IH0sIDYwMCwKICAgICAgKCkgPT4geyBpZiAod2luZG93LnZwRXhwYW5kU2VjdGlvbikgd2luZG93LnZwRXhwYW5kU2VjdGlvbignZGwnKTsgfSwgNjAwLAogICAgICAoKSA9PiB7IHdpbmRvdy5zY3JvbGxUbyh7IHRvcDogTWF0aC5yb3VuZChkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQuc2Nyb2xsSGVpZ2h0ICogMC42KSwgYmVoYXZpb3I6ICdpbnN0YW50JyB9KTsgd2luZG93LmRpc3BhdGNoRXZlbnQobmV3IEV2ZW50KCdzY3JvbGwnKSk7IH0sIDkwMCwKICAgIF07CiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHNlcS5sZW5ndGg7IGkgKz0gMikgewogICAgICBjb25zdCBmbiA9IHNlcVtpXSwgd2FpdCA9IHNlcVtpICsgMV07CiAgICAgIHRyeSB7IGF3YWl0IHAuZXZhbHVhdGUoZm4pOyB9IGNhdGNoIChlKSB7fQogICAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KHdhaXQpOwogICAgfQogICAgY29uc3QgZXZlbnRzID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB3aW5kb3cuX19tb3Rpb24pOwogICAgcmV0dXJuIHsgZXZlbnRzLCBmbGFncyB9OwogIH07CgogIGNvbnN0IG1vdmluZyA9IGF3YWl0IHJ1bihmYWxzZSk7CiAgYXNzZXJ0Lm9rKG1vdmluZy5ldmVudHMubGVuZ3RoID49IDUsCiAgICAnd2l0aCBtb3Rpb24gb24gdGhlIHNhbWUgc2VxdWVuY2UgcmVhbGx5IGRvZXMgYW5pbWF0ZSwgb3IgdGhpcyBndWFyZCB3b3VsZCBwcm92ZSBub3RoaW5nIC0gZ290ICcgKyBtb3ZpbmcuZXZlbnRzLmxlbmd0aCArICcgdHJhbnNpdGlvbi9hbmltYXRpb24gZXZlbnRzJyk7CiAgYXNzZXJ0LmVxdWFsKG1vdmluZy5mbGFncy5jYWxtQ2xhc3MsIGZhbHNlLCAndGhlIGNhbG0tbW90aW9uIGNsYXNzIGlzIG9mZiB3aGlsZSB0aGUgc3dpdGNoIGlzIG9mZicpOwoKICBjb25zdCBjYWxtID0gYXdhaXQgcnVuKHRydWUpOwogIGFzc2VydC5lcXVhbChjYWxtLmZsYWdzLmNhbG1DbGFzcywgdHJ1ZSwgJ3RoZSBjYWxtLW1vdGlvbiBjbGFzcyBpcyBvbiB0aGUgcGFnZSB3aGlsZSB0aGUgc3dpdGNoIGlzIG9uJyk7CiAgYXNzZXJ0LmVxdWFsKGNhbG0uZmxhZ3MucmVkdWNlLCB0cnVlLCAndGhlIGFwcCByZXBvcnRzIHJlZHVjZWQgbW90aW9uIHdoaWxlIHRoZSBzd2l0Y2ggaXMgb24nKTsKICBjb25zdCBieVRhcmdldCA9IHt9OwogIGNhbG0uZXZlbnRzLmZvckVhY2goKGUpID0+IHsgY29uc3QgayA9IGUua2luZCArICcgJyArIGUuaWQgKyAnICcgKyBlLnByb3A7IGJ5VGFyZ2V0W2tdID0gKGJ5VGFyZ2V0W2tdIHx8IDApICsgMTsgfSk7CiAgYXNzZXJ0LmVxdWFsKGNhbG0uZXZlbnRzLmxlbmd0aCwgMCwKICAgICdjYWxtIG1vdGlvbiBzdG9wcyBldmVyeSB0cmFuc2l0aW9uIGFuZCBhbmltYXRpb24gdGhlIHNhbWUgc2VxdWVuY2Ugc3RhcnRzIC0gZ290ICcgKyBjYWxtLmV2ZW50cy5sZW5ndGggKyAnOiAnICsgSlNPTi5zdHJpbmdpZnkoT2JqZWN0LmVudHJpZXMoYnlUYXJnZXQpLnNsaWNlKDAsIDgpKSk7CiAgY29uc29sZS5sb2coJ1BBU1MgY2FsbSBtb3Rpb246IG1vdGlvbiBvbiBzdGFydHMgJyArIG1vdmluZy5ldmVudHMubGVuZ3RoICsgJyB0cmFuc2l0aW9uL2FuaW1hdGlvbiBldmVudHMsIGNhbG0gbW90aW9uIHN0YXJ0cyAwJyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14350-the-calm-motion-promise-holds.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14350-the-calm-motion-promise-holds.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F0)
REMOVED = r"""
| [w16.md](lane-notes/w16.md) | 96 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""
