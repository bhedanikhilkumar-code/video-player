# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 170cb6988fc3a1f5b147748316f346c9e7e34d1effb93eb962ab8475b207f507 fbf1979bba108bc29709a9c263944ec4e063698b70dc85bb63c437da9fd35af4"
HUNKS_0 = "index.html 2 5683"
BASEFILE_1 = "docs/lane-notes/w16.md b64837d403c6e8395eb87e7e8d0b1788e9512e149de6689ea6cf2d1719c2032f"
HUNKS_1 = "docs/lane-notes/w16.md 1 2199"
WHOLEFILE_2 = "docs/lane-notes.md cbc18bee6fe2de1c07c7576a8215256276f5a52240bd05f8c6a6a5179aa116e8 ebc658cbecf76c6c1993d8c8e3efd97a127d0c75834bf9c19c4b3b354fafd0d3"
HUNKS_2 = "docs/lane-notes.md 1 1572"
WHOLEFILE_3 = "tests/round14116-a2hs-sheet-takes-focus-without-taking-it.browser.cjs absent 326c2a1f82441511b9e09f29a040df079e2b6bc98a9a696df66bfd8f31ea45f0"
BASEFILE_4 = "rounds/NUMBERS.md f0f8915bcc7f213725dabe96b627eae50c65bf89d63ffe5c1244f26e39aa7c2a"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index b0329a764..af041096a 100644
--- a/index.html
+++ b/index.html
@@ -11327,6 +11327,10 @@ html.low-fx main.main.lang-swap { animation: none; }
   };
   function lg() { var l = document.documentElement.lang; return D[l] ? l : "en"; }
   var el = document.createElement("div"); el.id = "a2hs"; el.setAttribute("role", "dialog");
+  // Round 14116: a dialog nothing focuses is a dialog a screen-reader user never hears. The sheet itself is
+  // focusable so it can hold focus and be announced by the name fill() gives it.
+  el.setAttribute("tabindex", "-1");
+  var prevFocus = null;
   function fill() {
     var d = D[lg()];
     // Round 391 fix 2: the card announced itself as a nameless dialog - role="dialog"
@@ -11336,14 +11340,19 @@ html.low-fx main.main.lang-swap { animation: none; }
     el.innerHTML = "<b>\ud83d\udcf2 " + d[0] + "</b><div style='font-size:0.8125rem;color:var(--ink2);margin-bottom:6px'>" + d[1] + "</div><ol>" + d[2].map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol><div class='row'><button class='chip' type='button' data-a='later'>" + d[3] + "</button><button class='btn' type='button' data-a='ok'>" + d[4] + "</button></div>";
   }
   fill(); (window.__relang = window.__relang || []).push(fill);
-  function close(remember) { el.classList.remove("show"); document.body.style.removeProperty("--vp-a2hs-h"); if (remember) { try { localStorage.setItem(KEY, "1"); } catch (e) {} } setTimeout(function () { el.remove(); }, 400); }
+  function close(remember) { document.removeEventListener("keydown", onKeyA2hs, true); el.classList.remove("show"); document.body.style.removeProperty("--vp-a2hs-h"); if (remember) { try { localStorage.setItem(KEY, "1"); } catch (e) {} } setTimeout(function () { el.remove(); var back = prevFocus; prevFocus = null; if (back && back !== document.body && document.documentElement.contains(back) && back.focus) { try { back.focus(); } catch (e) {} } }, 400); }
+  // Round 14116: Escape closes the sheet the way "Not now" does - this visit only, never remembered.
+  function onKeyA2hs(e) { if (e.key === "Escape" || e.key === "Esc") { e.preventDefault(); close(false); } }
   // Round 387 fix 1: "Not now" used to bury the card forever. Both buttons called
   // close(true), so a tap on "Not now" (હમણાં નહીં / अभी नहीं - literally "later") set
   // vp-a2hs.v1 and the iPhone owner never saw the add-to-home-screen steps again, the
   // opposite of what the label promises. Only "Got it" dismisses for good now; "Not
   // now" closes the card for this visit and it can help again on a later one.
   el.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("button"); if (b) close(b.getAttribute("data-a") === "ok"); });
-  function revealA2hs(){ document.body.appendChild(el); requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("show"); document.body.style.setProperty("--vp-a2hs-h", el.offsetHeight + "px"); }); }); } /* Round 9221: one surface at a time on a first visit. The welcome tour is the introduction and this sheet is a suggestion, so the sheet waits for the tour instead of sitting behind it - measured at 390x780, "Got it" hit-tested to #tourOverlay - and it comes up when the tour closes. Deferred, never lost. */ function tourIsUp(){ var t = document.getElementById("tourOverlay"); if (!t || !t.getClientRects().length) return false; if (t.classList.contains("tour-out")) return false; return getComputedStyle(t).pointerEvents !== "none"; } function tourAlreadySeen(){ try { return !!localStorage.getItem("vp-tour.v1"); } catch (e) { return true; } } var sawTour = false, waits = 0; function revealWhenTourClear(){ if (document.getElementById("tourOverlay")) sawTour = true; if (tourIsUp() || (!sawTour && !tourAlreadySeen())) { if (waits++ < 60) { setTimeout(revealWhenTourClear, 1200); return; } } revealA2hs(); } setTimeout(revealWhenTourClear, force ? 800 : 8000);
+  function revealA2hs(){ prevFocus = document.activeElement; document.body.appendChild(el); document.addEventListener("keydown", onKeyA2hs, true); requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("show"); document.body.style.setProperty("--vp-a2hs-h", el.offsetHeight + "px");
+    // Round 14116: take focus only when nothing else has it. The sheet appears by itself 8 s in, so a
+    // control or field the user is already on keeps focus and only the untouched page hands it over.
+    if (!prevFocus || prevFocus === document.body || prevFocus === document.documentElement) { try { el.focus(); } catch (e) {} } }); }); } /* Round 9221: one surface at a time on a first visit. The welcome tour is the introduction and this sheet is a suggestion, so the sheet waits for the tour instead of sitting behind it - measured at 390x780, "Got it" hit-tested to #tourOverlay - and it comes up when the tour closes. Deferred, never lost. */ function tourIsUp(){ var t = document.getElementById("tourOverlay"); if (!t || !t.getClientRects().length) return false; if (t.classList.contains("tour-out")) return false; return getComputedStyle(t).pointerEvents !== "none"; } function tourAlreadySeen(){ try { return !!localStorage.getItem("vp-tour.v1"); } catch (e) { return true; } } var sawTour = false, waits = 0; function revealWhenTourClear(){ if (document.getElementById("tourOverlay")) sawTour = true; if (tourIsUp() || (!sawTour && !tourAlreadySeen())) { if (waits++ < 60) { setTimeout(revealWhenTourClear, 1200); return; } } revealA2hs(); } setTimeout(revealWhenTourClear, force ? 800 : 8000);
 })();
 </script>
 <style id="r49-statefx">
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 9ebefdda5..8d83a2ddd 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1588,3 +1588,23 @@ which is also the order a person experiences - the page finishes reacting, then
 Scope: the guard covers links whose target is a page section, which is the nav this round is about. The `#ctl-*` anchors
 inside the music bar point at its own controls and that bar moves focus itself when a row opens; that is a separate question,
 not folded in here.
+## The add-to-home-screen sheet takes focus when nothing else has it
+
+The sheet is a `role="dialog"` that comes up by itself - 8 s after boot on an iPhone that has not seen it, or straight away
+with `?a2hs=1`. Measured at 390x780 with that trigger: the sheet was up and `document.activeElement` was still `body`. It
+carried no `aria-live` and no `tabindex`, and nothing focused it, so a screen-reader user was never told it arrived at all.
+Its two buttons sat at the very end of the tab order, behind every control on the page. Escape did nothing, and closing
+("Got it") left focus on `body`, so a keyboard user lost their place and the next Tab restarted at the skip link.
+
+The repair keeps the sheet a suggestion rather than an interruption:
+
+- the sheet is focusable itself (`tabindex="-1"`), so it holds focus and is read out by the name `fill()` already gives it;
+- on reveal it takes focus **only when nothing else has it** (`activeElement` is `body` or the document). A control or field
+  the user is already on keeps focus, which is why the sheet cannot pull someone out of a search box mid-word;
+- Escape closes it the way "Not now" does - this visit only, never remembered;
+- closing returns focus to whatever had it before, when that element is still on the page.
+
+The guard (`?a2hs=1`, the sheet's own trigger) checks all three faces: focus lands on the sheet when nothing else has it,
+Escape dismisses it, and a control that already had focus keeps it when the sheet comes up. It holds focus on `#langBtn` in a
+loop until the sheet appears rather than sleeping a guessed number of milliseconds, so the third check does not race the
+reveal.
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index b880fdb3d..102b65b5d 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 34 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 7 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 46 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 86 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 87 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 4 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F3 = base64.b64decode(r'''Ly8gVGhlIGFkZC10by1ob21lLXNjcmVlbiBzaGVldCBpcyBhIGRpYWxvZyB0aGF0IGNvbWVzIHVwIG9uIGl0cyBvd24sIGFuZCBub3RoaW5nIGZvY3VzZWQgaXQuIE1lYXN1cmVkIGJlZm9yZSB0aGlzIHJvdW5kIGF0Ci8vIDM5MHg3ODAgd2l0aCB0aGUgc2hlZXQncyBvd24gdHJpZ2dlciAoP2EyaHM9MSk6IHRoZSBzaGVldCB3YXMgdXAgYW5kIGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgd2FzIHN0aWxsIGJvZHksIHNvIGEKLy8gc2NyZWVuLXJlYWRlciB1c2VyIHdhcyBuZXZlciB0b2xkIGl0IGFycml2ZWQgYW5kIGl0cyB0d28gYnV0dG9ucyBzYXQgYXQgdGhlIGVuZCBvZiB0aGUgdGFiIG9yZGVyIGJlaGluZCBldmVyeSBjb250cm9sIG9uCi8vIHRoZSBwYWdlLiBFc2NhcGUgZGlkIG5vdGhpbmcsIGFuZCBjbG9zaW5nIGxlZnQgZm9jdXMgb24gYm9keS4KLy8KLy8gVGhpcyBndWFyZCBib290cyB0aGUgcGFnZSB3aXRoIHRoYXQgdHJpZ2dlciBhbmQgcmVhZHMgZG9jdW1lbnQuYWN0aXZlRWxlbWVudCwgdGhlIHdheSBhIGtleWJvYXJkIHVzZXIgd291bGQgbWVldCBpdDoKLy8gKDEpIHdpdGggbm90aGluZyBmb2N1c2VkIHRoZSBzaGVldCB0YWtlcyBmb2N1cyBpdHNlbGY7ICgyKSBFc2NhcGUgZGlzbWlzc2VzIGl0OyAoMykgYSBjb250cm9sIHRoZSB1c2VyIGlzIGFscmVhZHkgb24KLy8ga2VlcHMgZm9jdXMgd2hlbiB0aGUgc2hlZXQgYXBwZWFycyAtIHRoZSBzaGVldCBpcyBhIHN1Z2dlc3Rpb24sIG5vdCBhbiBpbnRlcnJ1cHRpb24uCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCwgb3JpZ2luIH0pID0+IHsKICBjb25zdCBTSEVFVF9VUCA9ICgpID0+IHsKICAgIGNvbnN0IHMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYTJocycpOwogICAgcmV0dXJuICEhKHMgJiYgcy5jbGFzc0xpc3QuY29udGFpbnMoJ3Nob3cnKSk7CiAgfTsKICBjb25zdCB1cmwgPSBvcmlnaW4gKyAnLz9hMmhzPTEmY2I9NTM4LXRlc3RzJzsKCiAgLy8gMS4gTm90aGluZyBlbHNlIGhhcyBmb2N1czogdGhlIHNoZWV0IHRha2VzIGl0LCBzbyBpdHMgbmFtZSBpcyByZWFkIG91dCB3aGVuIGl0IGFwcGVhcnMuCiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IHAuZ290byh1cmwsIHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oU0hFRVRfVVAsIG51bGwsIHsgdGltZW91dDogMzAwMDAgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTApOwogIGNvbnN0IGdvdCA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhMmhzJyk7CiAgICBjb25zdCBhID0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudDsKICAgIHJldHVybiB7CiAgICAgIHNoZWV0OiAhIXMsCiAgICAgIGZvY3VzZWQ6ICEhKHMgJiYgYSAmJiAoYSA9PT0gcyB8fCBzLmNvbnRhaW5zKGEpKSksCiAgICAgIHdoZXJlOiBhID8gKGEuaWQgfHwgYS50YWdOYW1lLnRvTG93ZXJDYXNlKCkpIDogJ25vbmUnLAogICAgICBuYW1lOiBzID8gcy5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnKSA6IG51bGwsCiAgICB9OwogIH0pOwogIGFzc2VydC5vayhnb3Quc2hlZXQsICd0aGUgc2hlZXQgY29tZXMgdXAgZm9yID9hMmhzPTEnKTsKICBhc3NlcnQub2soZ290LmZvY3VzZWQsICd0aGUgYWRkLXRvLWhvbWUtc2NyZWVuIHNoZWV0IHRha2VzIGZvY3VzIHdoZW4gaXQgYXBwZWFyczsgZm9jdXMgd2FzIG9uICcgKyBnb3Qud2hlcmUpOwogIGFzc2VydC5vayhnb3QubmFtZSAmJiBnb3QubmFtZS5sZW5ndGggPiAzLCAndGhlIHNoZWV0IGtlZXBzIHRoZSBuYW1lIGl0IGlzIGFubm91bmNlZCBieSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShnb3QubmFtZSkpOwoKICAvLyAyLiBFc2NhcGUgZGlzbWlzc2VzIGl0LCB0aGUgd2F5ICJOb3Qgbm93IiBkb2VzLgogIGF3YWl0IHAua2V5Ym9hcmQucHJlc3MoJ0VzY2FwZScpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNzAwKTsKICBjb25zdCBzdGlsbFVwID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiAhIWRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhMmhzJykpOwogIGFzc2VydC5lcXVhbChzdGlsbFVwLCBmYWxzZSwgJ0VzY2FwZSBkaXNtaXNzZXMgdGhlIGFkZC10by1ob21lLXNjcmVlbiBzaGVldCcpOwoKICAvLyAzLiBBIGNvbnRyb2wgdGhlIHVzZXIgaXMgYWxyZWFkeSBvbiBrZWVwcyBmb2N1czogdGhlIHNoZWV0IG11c3Qgbm90IHB1bGwgZm9jdXMgb3V0IG9mIGEgcGFnZSBzb21lb25lIGlzIHVzaW5nLgogIC8vIFRoZSBzaGVldCBjb21lcyB1cCB3ZWxsIHVuZGVyIGEgc2Vjb25kIGFmdGVyIHRoZSBkb2N1bWVudCBwYXJzZXMsIHNvIHRoZSBjb250cm9sIGlzIGhlbGQgZnJvbSBiZWZvcmUgdGhlIHBhZ2UncyBvd24KICAvLyBzY3JpcHRzIHJ1biAoYWRkSW5pdFNjcmlwdCkgaW5zdGVhZCBvZiByYWNpbmcgYSBnb3RvIHJvdW5kIHRyaXAgLSBvdGhlcndpc2UgdGhlIGNoZWNrIG1lYXN1cmVzIHRoZSBoYXJuZXNzLCBub3QgdGhlIHBhZ2UuCiAgYXdhaXQgcC5nb3RvKCdhYm91dDpibGFuaycpOwogIGF3YWl0IHAuYWRkSW5pdFNjcmlwdCgoKSA9PiB7CiAgICBjb25zdCB0ID0gc2V0SW50ZXJ2YWwoKCkgPT4gewogICAgICBpZiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2EyaHMnKSkgeyBjbGVhckludGVydmFsKHQpOyByZXR1cm47IH0KICAgICAgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsYW5nQnRuJyk7CiAgICAgIGlmIChiKSBiLmZvY3VzKCk7CiAgICB9LCAxMCk7CiAgICBzZXRUaW1lb3V0KCgpID0+IGNsZWFySW50ZXJ2YWwodCksIDI1MDAwKTsKICB9KTsKICBhd2FpdCBwLmdvdG8odXJsLCB7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKFNIRUVUX1VQLCBudWxsLCB7IHRpbWVvdXQ6IDMwMDAwIH0pOwogIGNvbnN0IGtlcHQgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGEgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50OwogICAgcmV0dXJuIHsgaWQ6IGEgPyAoYS5pZCB8fCBhLnRhZ05hbWUudG9Mb3dlckNhc2UoKSkgOiAnbm9uZScsIHNoZWV0OiAhIWRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdhMmhzJykgfTsKICB9KTsKICBhc3NlcnQub2soa2VwdC5zaGVldCwgJ3RoZSBzaGVldCBzdGlsbCBjYW1lIHVwIHdoaWxlIGEgY29udHJvbCBoYWQgZm9jdXMnKTsKICBhc3NlcnQuZXF1YWwoa2VwdC5pZCwgJ2xhbmdCdG4nLCAndGhlIHNoZWV0IGxlYXZlcyBmb2N1cyBvbiB0aGUgY29udHJvbCB0aGUgdXNlciBpcyBhbHJlYWR5IG9uOyBpdCBtb3ZlZCB0byAnICsga2VwdC5pZCk7CgogIGNvbnNvbGUubG9nKCdmb2N1cy1vbi1vcGVuPScgKyBnb3Qud2hlcmUgKyAnIGVzY2FwZS1kaXNtaXNzZXM9dHJ1ZSBmb2N1cy1rZXB0PScgKyBrZXB0LmlkKTsKICBjb25zb2xlLmxvZygnUEFTUyB0aGUgYWRkLXRvLWhvbWUtc2NyZWVuIHNoZWV0IHRha2VzIGZvY3VzIHdoZW4gbm90aGluZyBlbHNlIGhhcyBpdCwgYW5kIEVzY2FwZSBjbG9zZXMgaXQnKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14116-a2hs-sheet-takes-focus-without-taking-it.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14116-a2hs-sheet-takes-focus-without-taking-it.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
  function close(remember) { el.classList.remove("show"); document.body.style.removeProperty("--vp-a2hs-h"); if (remember) { try { localStorage.setItem(KEY, "1"); } catch (e) {} } setTimeout(function () { el.remove(); }, 400); }
  function revealA2hs(){ document.body.appendChild(el); requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add("show"); document.body.style.setProperty("--vp-a2hs-h", el.offsetHeight + "px"); }); }); } /* Round 9221: one surface at a time on a first visit. The welcome tour is the introduction and this sheet is a suggestion, so the sheet waits for the tour instead of sitting behind it - measured at 390x780, "Got it" hit-tested to #tourOverlay - and it comes up when the tour closes. Deferred, never lost. */ function tourIsUp(){ var t = document.getElementById("tourOverlay"); if (!t || !t.getClientRects().length) return false; if (t.classList.contains("tour-out")) return false; return getComputedStyle(t).pointerEvents !== "none"; } function tourAlreadySeen(){ try { return !!localStorage.getItem("vp-tour.v1"); } catch (e) { return true; } } var sawTour = false, waits = 0; function revealWhenTourClear(){ if (document.getElementById("tourOverlay")) sawTour = true; if (tourIsUp() || (!sawTour && !tourAlreadySeen())) { if (waits++ < 60) { setTimeout(revealWhenTourClear, 1200); return; } } revealA2hs(); } setTimeout(revealWhenTourClear, force ? 800 : 8000);
| [w16.md](lane-notes/w16.md) | 86 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

BASEFILE_5 = "package.json 08ddd7c8bcc7c9751f12b7a7b350a2a96bcc9cf54893684eb9e8d09eb909ae47"
WHOLEFILE_5 = "package.json 08ddd7c8bcc7c9751f12b7a7b350a2a96bcc9cf54893684eb9e8d09eb909ae47 4ff94a1518750674302927e219fe78e203081d618915d311cb0894d65b5d381c"

REMOVED_BY_LANDING = r"""
  "version": "80.2.0",
"""
