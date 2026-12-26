# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round13926-keyboard-reachability-accounts-for-every-control.browser.cjs absent 9acfffb4d676f5f4c00ab8c0e35829086388bb7227a2cbbc85097c8670afb532"
WHOLEFILE_1 = "docs/lane-notes.md 98ecd7ed4e1653e7b4607fd6bf946fd018c8646dc62606502a9c54a016c1ba65 b10275323f2df991b92b9fed0855652b3f099db7b1e645938465160925cf5295"
HUNKS_1 = "docs/lane-notes.md 1 2007"
BASEFILE_2 = "docs/lane-notes/w17.md 2ce7d8965456add4ac3c6f067466122b088073cc90d325988e1a3a89c7345235"
HUNKS_2 = "docs/lane-notes/w17.md 1 3738"
HUNK_1 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 5e794ffc..318a5e14 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -29,7 +29,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w8.md](lane-notes/w8.md) | 8 | Fetching main in this box, and measuring a surface after it has stopped moving. |
 | [round-88xx-89xx.md](lane-notes/round-88xx-89xx.md) | 2 | The core playback lane: the controls, seeking, media loading, and the length reader every surface asks. Rounds whose branches named no lane. |
 | [w4.md](lane-notes/w4.md) | 51 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
-| [w17.md](lane-notes/w17.md) | 157 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
+| [w17.md](lane-notes/w17.md) | 158 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 109 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
 | [w11.md](lane-notes/w11.md) | 185 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 140 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes/w17.md b/docs/lane-notes/w17.md
index 3e0d7ce0..877223a9 100644
--- a/docs/lane-notes/w17.md
+++ b/docs/lane-notes/w17.md
@@ -3131,3 +3131,40 @@ and range sliders are left to the browser, which draws them faded; and the `.btn
 Two landing lessons from the round before this one, recorded here because they cost attempts: a tooling round does not
 declare package.json - the landing refuses to derive a version for a changed set with no user-visible file - and it has to
 pass `--tooling`, after which the landing took 54 s and published nothing.
+## Round 13926 (w17): keyboard reachability, landed as an instrument, and the eight defects it invented
+
+Main asked for a reachability instrument: press Tab, record what the focus lands on, and account for every control it never
+reaches with a reason, because a list of "unreachable" without reasons is noise. It ran, and its first result was wrong in a
+way worth writing down.
+
+First run: 2,899 focusable candidates, 893 reached, 2,006 never reached - 452 disabled, 1,512 not painted or behind a hidden
+ancestor, 34 at tabindex<0, and 8 unexplained, all `BUTTON.chip "Show me"` inside `#startCard`. I measured those eight one by
+one: enabled, tabindex 0, painted 92x44, display block, visibility visible, no `inert`, no `aria-hidden`, not inside `#lp`,
+card open, and one other control in the same card reached. A 3,200-press run left them unreached, so the horizon was not the
+answer.
+
+Main asked for two more measurements, and the first of them settled it: a document-level focusin listener over 1,200 presses
+logged 1,187 focus moves, and the eight appear at moves 853 to 860 - they were focused all along. The defect was my marker:
+each candidate was tagged with a `data-w17-r` attribute and the attribute read back from `document.activeElement`, but the app
+re-renders these cards, so the node that takes focus is a fresh one without the attribute. The key is now computed from the
+focused element itself - tag, id, class, its own text - and the eight vanish from the list.
+
+### The lesson, in the shape another lane can use
+
+An instrument that tags elements with an attribute and reads that attribute back from `document.activeElement` measures its
+own blindness when the page re-renders: the app builds a new node, the marker is gone, and a control that was focused looks
+unreached. Build the key from the focused element itself - tag, id, class, its own text - never from a marker you wrote onto
+it. This is the family worth watching for across lanes: an instrument reporting a defect that is really its own blind spot.
+
+Corrected, 1,600 presses: 2,899 candidates, 985 reached, 1,914 never reached, and **0 unexplained** - 450 disabled, 1,430 not
+painted or behind a hidden ancestor, 34 at tabindex<0. So this round fixes nothing in the app and lands no fix for the eight,
+because there was no defect there. What it lands is the instrument, so the next lane does not have to rebuild it and cannot
+repeat the mistake: it prints the classification counts, and it fails on any unexplained control or on a table too small to
+mean anything, with floors of 500 candidates and 300 reached.
+
+What it cannot do, in its own failure message: it does not prove a reachable control is usable, and a control behind a card
+that only opens in another state reads as not painted, which is a limit of the state measured, not a defect.
+
+The Tab handlers in the page were read rather than guessed, as main asked: line 3994 a dialog's three-button trap, 6977
+`trapTab` for a modal, 7171 an overlay trap, 8823 the gallery dialog's own cycle. None of their containers holds `#startCard`,
+which is consistent with the eight being reachable.
"""
F0 = base64.b64decode(r'''Ly8gUm91bmQgMTM5MjYgKHcxNyk6IGtleWJvYXJkIHJlYWNoYWJpbGl0eS4gUHJlc3MgVGFiLCByZWNvcmQgZXZlcnkgY29udHJvbCB0aGUgZm9jdXMgbGFuZHMgb24sIHRoZW4gYWNjb3VudCBmb3IgZXZlcnkKLy8gY29udHJvbCBpdCBuZXZlciByZWFjaGVkIFdJVEggQSBSRUFTT04gLSBkaXNhYmxlZCwgbm90IHBhaW50ZWQsIHRhYmluZGV4PDAsIG9yIHVuZXhwbGFpbmVkLiBBIGxpc3Qgb2YgInVucmVhY2hhYmxlIgovLyB3aXRob3V0IHJlYXNvbnMgaXMgbm9pc2UsIHNvIHRoZSByZWFzb24gaXMgdGhlIG91dHB1dCwgYW5kIHRoZSBndWFyZCBmYWlscyBpZiBldmVuIG9uZSBjb250cm9sIGhhcyBubyByZWFzb24uCi8vCi8vIFRoaXMgaXMgdGhlIGluc3RydW1lbnQsIGxhbmRlZCBzbyBvdGhlciBsYW5lcyBjYW4gcnVuIGl0OiBgbm9kZSB0ZXN0cy88dGhpcyBmaWxlPmAgcHJpbnRzIHRoZSBjbGFzc2lmaWNhdGlvbiBjb3VudHMuCi8vIEl0IGZvdW5kIG5vdGhpbmcgb24gdGhlIHRpcCBpdCB3YXMgd3JpdHRlbiBhZ2FpbnN0IC0gZXZlcnkgb25lIG9mIHRoZSAxLDkxNCB1bnJlYWNoZWQgY29udHJvbHMgaGFkIGEgcmVhc29uIC0gYnV0IHRoZQovLyBmaXJzdCB2ZXJzaW9uIG9mIGl0IGludmVudGVkIGVpZ2h0IGRlZmVjdHMgYnkgbWFya2luZyBlbGVtZW50cyB3aXRoIGFuIGF0dHJpYnV0ZSB0aGUgYXBwJ3MgcmUtcmVuZGVyIHRocm93cyBhd2F5LCBzbyB0aGUKLy8ga2V5IGlzIGNvbXB1dGVkIGZyb20gdGhlIGZvY3VzZWQgZWxlbWVudCBpdHNlbGYuCmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpjb25zdCBOID0gKyhwcm9jZXNzLmVudi5XMTdfVEFCUyB8fCAxMjAwKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IHAuYWRkSW5pdFNjcmlwdCgoKSA9PiB7IHRyeSB7IGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXByZWZzLnYxJywgSlNPTi5zdHJpbmdpZnkoeyBsYW5nOiAnZW4nLCB0aGVtZTogJ2xpZ2h0JyB9KSk7IGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkoeyBoaXN0OiBbXSwgZmF2czogW10sIHF1ZXVlOiBbXSwgbGF0ZXI6IFtdIH0pKTsgfSBjYXRjaCAoZSkge30gfSk7CiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMjUwMCk7CiAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogMzIwLCBoZWlnaHQ6IDE2MDAgfSk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGNvbnN0IGIgPSBbLi4uZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnYnV0dG9uJyldLmZpbmQoKHgpID0+IC9FeHBhbmQgYWxsL2kudGVzdCh4LnRleHRDb250ZW50IHx8ICcnKSk7IGlmIChiKSBiLmNsaWNrKCk7IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2RldGFpbHM6bm90KFtvcGVuXSknKS5mb3JFYWNoKChkKSA9PiB7IGQub3BlbiA9IHRydWU7IH0pOyB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDEwMDApOwoKICBjb25zdCBjZW5zdXMgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IHNlbCA9ICdidXR0b24sIGFbaHJlZl0sIGlucHV0LCBzZWxlY3QsIHRleHRhcmVhLCBzdW1tYXJ5LCBbdGFiaW5kZXhdJzsKICAgIGNvbnN0IG91dCA9IFtdOwogICAgWy4uLmRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoc2VsKV0uZm9yRWFjaCgoZWwsIGkpID0+IHsKICAgICAgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpOwogICAgICBsZXQgaGlkZGVuQW5jZXN0b3IgPSAnJzsKICAgICAgZm9yIChsZXQgYSA9IGVsOyBhICYmIGEubm9kZVR5cGUgPT09IDE7IGEgPSBhLnBhcmVudEVsZW1lbnQpIHsKICAgICAgICBjb25zdCBjcyA9IGdldENvbXB1dGVkU3R5bGUoYSk7CiAgICAgICAgaWYgKGNzLmRpc3BsYXkgPT09ICdub25lJyB8fCBjcy52aXNpYmlsaXR5ID09PSAnaGlkZGVuJykgeyBoaWRkZW5BbmNlc3RvciA9IGEuaWQgfHwgYS50YWdOYW1lOyBicmVhazsgfQogICAgICB9CiAgICAgIG91dC5wdXNoKHsgaSwga2V5OiBlbC50YWdOYW1lICsgJ3wnICsgKGVsLmlkIHx8ICcnKSArICd8JyArIFN0cmluZyhlbC5jbGFzc05hbWUgfHwgJycpICsgJ3wnICsgKGVsLnZhbHVlIHx8IGVsLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkuc2xpY2UoMCwgMTgpLAogICAgICAgIHRhZzogZWwudGFnTmFtZSwgaWQ6IGVsLmlkIHx8ICcnLCBjbHM6IFN0cmluZyhlbC5jbGFzc05hbWUgfHwgJycpLnNsaWNlKDAsIDI0KSwgdGV4dDogKGVsLnZhbHVlIHx8IGVsLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkuc2xpY2UoMCwgMTgpLAogICAgICAgIGRpc2FibGVkOiAhIWVsLmRpc2FibGVkIHx8IGVsLmdldEF0dHJpYnV0ZSgnYXJpYS1kaXNhYmxlZCcpID09PSAndHJ1ZScsIHRhYmluZGV4OiBlbC5nZXRBdHRyaWJ1dGUoJ3RhYmluZGV4JyksCiAgICAgICAgcGFpbnRlZDogci53aWR0aCA+PSAxICYmIHIuaGVpZ2h0ID49IDEsIGhpZGRlbkFuY2VzdG9yLAogICAgICAgIGNvbnRhaW5lcjogKGVsLmNsb3Nlc3QoJ2RldGFpbHMnKSAmJiBlbC5jbG9zZXN0KCdkZXRhaWxzJykuaWQpIHx8IChlbC5jbG9zZXN0KCdbaWRdJykgPyBlbC5jbG9zZXN0KCdbaWRdJykuaWQgOiAnJykgfSk7CiAgICB9KTsKICAgIHJldHVybiBvdXQ7CiAgfSk7CgogIGNvbnN0IE4gPSAxNjAwOwogIGNvbnN0IHNlZW4gPSBuZXcgU2V0KCk7CiAgbGV0IG1vdmVzID0gMDsKICBmb3IgKGxldCBrID0gMDsgayA8IE47IGsrKykgewogICAgYXdhaXQgcC5rZXlib2FyZC5wcmVzcygnVGFiJyk7CiAgICAvLyBUaGUga2V5IGlzIGNvbXB1dGVkIGZyb20gdGhlIGZvY3VzZWQgZWxlbWVudCBpdHNlbGY6IGFuIGF0dHJpYnV0ZSBtYXJrZXIgaXMgdGhyb3duIGF3YXkgd2hlbiB0aGUgYXBwIHJlLXJlbmRlcnMgYQogICAgLy8gY2FyZCwgYW5kIHRoZW4gYSBjb250cm9sIHRoYXQgV0FTIGZvY3VzZWQgbG9va3MgdW5yZWFjaGVkLiBUaGF0IGlzIGV4YWN0bHkgaG93IHRoZSBmaXJzdCB2ZXJzaW9uIGludmVudGVkIGVpZ2h0LgogICAgY29uc3QgY3VyID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGNvbnN0IGVsID0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudDsgaWYgKCFlbCB8fCBlbCA9PT0gZG9jdW1lbnQuYm9keSkgcmV0dXJuIG51bGw7IHJldHVybiBlbC50YWdOYW1lICsgJ3wnICsgKGVsLmlkIHx8ICcnKSArICd8JyArIFN0cmluZyhlbC5jbGFzc05hbWUgfHwgJycpICsgJ3wnICsgKGVsLnZhbHVlIHx8IGVsLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkuc2xpY2UoMCwgMTgpOyB9KTsKICAgIGlmIChjdXIgPT09IG51bGwpIGNvbnRpbnVlOwogICAgbW92ZXMrKzsKICAgIHNlZW4uYWRkKGN1cik7CiAgfQoKICBjb25zdCByZWFjaGVkID0gY2Vuc3VzLmZpbHRlcigoYykgPT4gc2Vlbi5oYXMoYy5rZXkpKTsKICBjb25zdCBub3RSZWFjaGVkID0gY2Vuc3VzLmZpbHRlcigoYykgPT4gIXNlZW4uaGFzKGMua2V5KSk7CiAgY29uc3QgcmVhc29ucyA9IHsgZGlzYWJsZWQ6IFtdLCBub3RQYWludGVkOiBbXSwgdGFiaW5kZXg6IFtdLCBvdGhlcjogW10gfTsKICBmb3IgKGNvbnN0IGMgb2Ygbm90UmVhY2hlZCkgewogICAgaWYgKGMuZGlzYWJsZWQpIHJlYXNvbnMuZGlzYWJsZWQucHVzaChjKTsKICAgIGVsc2UgaWYgKCFjLnBhaW50ZWQgfHwgYy5oaWRkZW5BbmNlc3RvcikgcmVhc29ucy5ub3RQYWludGVkLnB1c2goYyk7CiAgICBlbHNlIGlmIChjLnRhYmluZGV4ICE9PSBudWxsICYmIE51bWJlcihjLnRhYmluZGV4KSA8IDApIHJlYXNvbnMudGFiaW5kZXgucHVzaChjKTsKICAgIGVsc2UgcmVhc29ucy5vdGhlci5wdXNoKGMpOwogIH0KICBjb25zdCBuYW1lID0gKGMpID0+IGMudGFnICsgKGMuaWQgPyAnIycgKyBjLmlkIDogJycpICsgKGMuY2xzID8gJy4nICsgYy5jbHMuc3BsaXQoJyAnKVswXSA6ICcnKSArICcgIicgKyBjLnRleHQgKyAnIic7CiAgY29uc29sZS5sb2coJ3JlYWNoYWJpbGl0eTogJyArIGNlbnN1cy5sZW5ndGggKyAnIGZvY3VzYWJsZSBjYW5kaWRhdGVzLCAnICsgcmVhY2hlZC5sZW5ndGggKyAnIHJlYWNoZWQgYnkgVGFiIGluICcgKyBOICsgJyBwcmVzc2VzLCAnICsgbm90UmVhY2hlZC5sZW5ndGggKyAnIG5ldmVyIHJlYWNoZWQnKTsKICBjb25zb2xlLmxvZygnICByZWFzb25zOiBkaXNhYmxlZCAnICsgcmVhc29ucy5kaXNhYmxlZC5sZW5ndGggKyAnLCBub3QgcGFpbnRlZC9oaWRkZW4gJyArIHJlYXNvbnMubm90UGFpbnRlZC5sZW5ndGggKyAnLCB0YWJpbmRleDwwICcgKyByZWFzb25zLnRhYmluZGV4Lmxlbmd0aCArICcsIHVuZXhwbGFpbmVkICcgKyByZWFzb25zLm90aGVyLmxlbmd0aCk7CgogIGNvbnN0IHByb2JsZW1zID0gW107CiAgaWYgKGNlbnN1cy5sZW5ndGggPCA1MDApIHByb2JsZW1zLnB1c2goJ3RoZSBwYWdlIG9mZmVyZWQgb25seSAnICsgY2Vuc3VzLmxlbmd0aCArICcgZm9jdXNhYmxlIGNhbmRpZGF0ZXMgLSB0aGUgZmxvb3IgaXMgNTAwLCBzbyB0aGlzIHJ1biBwcm92ZWQgbm90aGluZycpOwogIGlmIChyZWFjaGVkLmxlbmd0aCA8IDMwMCkgcHJvYmxlbXMucHVzaCgnb25seSAnICsgcmVhY2hlZC5sZW5ndGggKyAnIGNvbnRyb2xzIHdlcmUgcmVhY2hhYmxlIGJ5IFRhYiAtIHRoZSBmbG9vciBpcyAzMDAsIHNvIGEgZ3JlZW4gaGVyZSB3b3VsZCByZXN0IG9uIGEgaGFuZGZ1bCcpOwogIGlmIChyZWFzb25zLm90aGVyLmxlbmd0aCkgcHJvYmxlbXMucHVzaChyZWFzb25zLm90aGVyLmxlbmd0aCArICcgY29udHJvbChzKSBhcmUgbmVpdGhlciByZWFjaGFibGUgbm9yIGFjY291bnRlZCBmb3I6ICcgKyByZWFzb25zLm90aGVyLnNsaWNlKDAsIDEyKS5tYXAobmFtZSkuam9pbignIHwgJykpOwogIGlmIChwcm9ibGVtcy5sZW5ndGgpIHsKICAgIGNvbnNvbGUuZXJyb3IoJ0ZBSUwgLSBrZXlib2FyZCByZWFjaGFiaWxpdHkgaXMgbm90IGZ1bGx5IGFjY291bnRlZCBmb3I6XG4gICcgKyBwcm9ibGVtcy5qb2luKCdcbiAgJykpOwogICAgY29uc29sZS5lcnJvcignVGhpcyBndWFyZCBwcmVzc2VzIFRhYiAnICsgTiArICcgdGltZXMgYW5kIGdpdmVzIGV2ZXJ5IGNvbnRyb2wgdGhlIGZvY3VzIG5ldmVyIHJlYWNoZWQgYSByZWFzb246IGRpc2FibGVkLCBub3QgcGFpbnRlZCBvciBiZWhpbmQgYSBoaWRkZW4gYW5jZXN0b3IsIHRhYmluZGV4PDAsIG9yIHVuZXhwbGFpbmVkLiBJdCBmYWlscyBvbiBhbnkgdW5leHBsYWluZWQgY29udHJvbCBhbmQgb24gYSB0YWJsZSB0b28gc21hbGwgdG8gbWVhbiBhbnl0aGluZy4gV2hhdCBpdCBkb2VzIG5vdCBkbzogaXQgZG9lcyBub3QgcHJvdmUgYSByZWFjaGFibGUgY29udHJvbCBpcyB1c2FibGUsIGFuZCBhIGNvbnRyb2wgYmVoaW5kIGEgY2FyZCB0aGF0IG9ubHkgb3BlbnMgaW4gYW5vdGhlciBzdGF0ZSByZWFkcyBhcyBub3QgcGFpbnRlZCwgd2hpY2ggaXMgYSBsaW1pdCBvZiB0aGlzIHN0YXRlLCBub3QgYSBkZWZlY3QuJyk7CiAgICBwcm9jZXNzLmV4aXRDb2RlID0gMTsgcmV0dXJuOwogIH0KICBjb25zb2xlLmxvZygnUEFTUyBldmVyeSBmb2N1c2FibGUgY29udHJvbCBpcyBlaXRoZXIgcmVhY2hhYmxlIGJ5IFRhYiBvciBhY2NvdW50ZWQgZm9yIC0gJyArIHJlYXNvbnMuZGlzYWJsZWQubGVuZ3RoICsgJyBkaXNhYmxlZCwgJyArIHJlYXNvbnMubm90UGFpbnRlZC5sZW5ndGggKyAnIG5vdCBwYWludGVkIGluIHRoaXMgc3RhdGUsICcgKyByZWFzb25zLnRhYmluZGV4Lmxlbmd0aCArICcgYXQgdGFiaW5kZXg8MCwgbm9uZSB1bmV4cGxhaW5lZC4nKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13926-keyboard-reachability-accounts-for-every-control.browser.cjs') or '.', exist_ok=True)
io.open('tests/round13926-keyboard-reachability-accounts-for-every-control.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F0)
REMOVED = r"""
| [w17.md](lane-notes/w17.md) | 157 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
"""

BASEFILE_3 = "rounds/NUMBERS.md 86e83652f36dd8a6aaf537f39b9ef17dc84de4e22d0546a5454f252d05c3fb7d"
WHOLEFILE_3 = "rounds/NUMBERS.md 86e83652f36dd8a6aaf537f39b9ef17dc84de4e22d0546a5454f252d05c3fb7d 86e83652f36dd8a6aaf537f39b9ef17dc84de4e22d0546a5454f252d05c3fb7d"
