# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 9ba5096e6676db749668fcd2d10e6cbe523b4e97b9475be143bed17f4e83284f fb421a5a0dcf268ea9faeb6d070374638dfa9f2eed18ca3d8471cb268bf8bcc5"
HUNKS_0 = "index.html 3 3536"
WHOLEFILE_1 = "app-1.5ede87ca39.js absent ada1fae95890c2658ac7530ce33aec94b6d61f7efb71ce2579a0112a8e896315"
WHOLEFILE_2 = "scripts/bundles.manifest 01f8686699788d31d5c70d429424c06f0b550ff799e3c84bee1f8f34426d9b62 e0dc66f1618110d2f32ba8e2f62d532492a18a7e77f8c4a43a18cb3f4bf8030d"
WHOLEFILE_3 = "tests/round14165-three-selects-are-named-by-their-labels.browser.cjs absent 461bfdf97748cf4ef544c3977c7d95f5188ee1afe3357c7ee4cdcad72d611552"
BASEFILE_4 = "docs/lane-notes/w16.md 09773c5156cdb04b183d06b07784ca1e310252459e099a24a527849a1282f4ae"
HUNKS_4 = "docs/lane-notes/w16.md 1 2413"
WHOLEFILE_5 = "docs/lane-notes.md ad2d8bfb67a07fe20426e5ed17882237ff2d844b3af9063718bfba0a3581b13a 03793dc5adbe96a3ade54d1734bd9d77a0cb1226df76986d8b1ad439cbbe0b39"
HUNKS_5 = "docs/lane-notes.md 1 1572"
BASEFILE_6 = "rounds/NUMBERS.md dba7ff028224c18fec00a5f31d26d713185d594bd012981df912ea8f46666856"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 2fcebfd57..d7b35e78c 100644
--- a/index.html
+++ b/index.html
@@ -5050,7 +5050,7 @@ window.vpEnterFs=function(v){var no=function(){try{window.toast(window.T("Full s
       </div>
       <div class="pl-paste hx-panel" id="hxPanel" hidden>
         <p class="hint" id="hxHint"></p>
-        <div class="row"><button class="chip" id="hxPick" type="button">Choose file</button> <select class="chip" id="hxRange"><option value="30">Last 30 days</option><option value="180">Last 6 months</option><option value="0">Everything</option></select> <select class="chip" id="hxDest"><option value="later">Add to Watch later</option><option value="fav">Add to favourites</option></select></div>
+        <div class="row"><button class="chip" id="hxPick" type="button">Choose file</button> <span class="hint" style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:2px"><label class="hint" for="hxRange" id="hxRangeL">How far back</label><select class="chip" id="hxRange"><option value="30">Last 30 days</option><option value="180">Last 6 months</option><option value="0">Everything</option></select></span> <span class="hint" style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:2px"><label class="hint" for="hxDest" id="hxDestL">Where to add</label><select class="chip" id="hxDest"><option value="later">Add to Watch later</option><option value="fav">Add to favourites</option></select></div>
         <select class="chip" id="hxFolder" hidden></select>
         <input id="hxFile" type="file" accept="application/json,.json,text/html,.html,.htm" hidden>
         <p class="hint" id="hxSum" role="status"></p>
@@ -5058,7 +5058,7 @@ window.vpEnterFs=function(v){var no=function(){try{window.toast(window.T("Full s
         <div class="row"><button class="chip" id="hxAdd" type="button" hidden></button> <button class="chip" id="hxClose" type="button">Close</button></div>
       </div>
       <div class="pl-paste" id="calPanel" hidden>
-        <div class="row"><select class="chip" id="calSrc"><option value="queue">Queue</option><option value="later">Watch later</option></select> <label class="hint" id="calWhenL" for="calWhen">Starts at</label> <input class="chip" type="datetime-local" id="calWhen"></div>
+        <div class="row"><span class="hint" style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:2px"><label class="hint" for="calSrc" id="calSrcL">Which list</label><select class="chip" id="calSrc"><option value="queue">Queue</option><option value="later">Watch later</option></select> <label class="hint" id="calWhenL" for="calWhen">Starts at</label> <input class="chip" type="datetime-local" id="calWhen"></div>
         <p class="hint" id="calInfo" role="status"></p>
         <div class="row"><button class="chip" id="calGo" type="button">Save calendar file</button> <button class="chip" id="calClose" type="button">Close</button></div>
       </div>
@@ -5235,7 +5235,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.2ffa40a2e7.js"></script>
+<script src="app-1.5ede87ca39.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index a82beb15f..8fc1e4be2 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1625,3 +1625,27 @@ So the repair is the same one line the siblings already carry - the name comes f
 opens `index.html` at all - rather than two more entries in the guard's list of deliberate exceptions. A list that grows by
 one per lane is the rot that guard's own comments warn about; the helper is the thing that keeps the rule strict. The
 guard file itself is unchanged, and it still fails on the next test that measures the page directly.
+
+## Three selects are named by their labels, not by their option lists
+
+Measured every field on the page - all 343 inputs, selects and textareas, with every `<details>` open, cross-checked against
+the browser's own accessibility tree: all 343 have a name, none is named only by its placeholder, no id repeats, and no
+field's visible label is missing from its accessible name. Three selects are the exception, and all three share one cause.
+
+- `#hxRange` (import panel): the name was "Last 30 days / Last 6 months / Everything"
+- `#hxDest`: the name was "Add to Watch later / Add to favourites"
+- `#calSrc` (calendar panel): the name was "Queue / Watch later"
+
+Each name was its own option list, joined with slashes, and none of the three had a visible label at all. A screen-reader
+user heard the options where the field's name belongs - "Last 30 days / Last 6 months / Everything, combo box" says nothing
+about what the field chooses - and a sighted user had no label either, only the options to infer from.
+
+The names were set in the bundle's paint functions; the markup carried no label. So each select now has a visible label in
+the app's own words, wired with `for`/`id`: "How far back", "Where to add", "Which list". The paint functions set those
+labels' text through `T()`, so the label follows the app language, and the three option-list `aria-label` lines are gone -
+the label is the name. The three phrases are new, so they carry their own Hindi and Gujarati columns beside "Add to", whose
+words they reuse.
+
+The guard checks all three selects in all three languages: the name a field gets is its label's text, that text is not the
+option list, and it changes with the app language. Reverting the bundle half of the change - putting the option-list names
+back - turns it red.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 0e365bc4b..e9d6f35a0 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 9 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 48 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 88 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 89 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 9 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuNWVkZTg3Y2EzOS5qcyA1ZWRlODdjYTM5CmFwcC0yLmZiZjFhNThlYmQuanMgZmJmMWE1OGViZAphcHAtMy5mZTM3MDhkYzU4LmpzIGZlMzcwOGRjNTgKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhyZWUgc2VsZWN0cyBvbiB0aGUgcGFnZSB3ZXJlIG5hbWVkIGJ5IHRoZWlyIG93biBvcHRpb24gbGlzdHMgLSAjaHhSYW5nZSBhcyAiTGFzdCAzMCBkYXlzIC8gTGFzdCA2IG1vbnRocyAvIEV2ZXJ5dGhpbmciLAovLyAjaHhEZXN0IGFzICJBZGQgdG8gV2F0Y2ggbGF0ZXIgLyBBZGQgdG8gZmF2b3VyaXRlcyIsICNjYWxTcmMgYXMgIlF1ZXVlIC8gV2F0Y2ggbGF0ZXIiIC0gYW5kIG5vbmUgb2YgdGhlbSBoYWQgYSB2aXNpYmxlCi8vIGxhYmVsLCBzbyBhIHNjcmVlbi1yZWFkZXIgdXNlciBoZWFyZCB0aGUgb3B0aW9ucyB3aGVyZSB0aGUgZmllbGQncyBuYW1lIGJlbG9uZ3MgYW5kIGEgc2lnaHRlZCB1c2VyIGhhZCBub3RoaW5nIHRvIHJlYWQuCi8vIEVhY2ggbm93IGNhcnJpZXMgYSB2aXNpYmxlIGxhYmVsIHdpcmVkIHdpdGggZm9yL2lkLCBhbmQgdGhlIGxhYmVsIGlzIHRoZSBuYW1lLiBUaGlzIGd1YXJkIHJlYWRzIHRoZSBuYW1lIHRoZSBmaWVsZCBnZXRzCi8vIChpdHMgYXNzb2NpYXRlZCBsYWJlbCwgd2hpY2ggaXMgd2hhdCBhIHNjcmVlbiByZWFkZXIgYW5ub3VuY2VzKSwgaW4gRW5nbGlzaCwgSGluZGkgYW5kIEd1amFyYXRpLCBhbmQgcmVmdXNlcyBhIG5hbWUgdGhhdAovLyBpcyB0aGUgb3B0aW9uIGxpc3Qgb3IgdGhhdCBkb2VzIG5vdCBmb2xsb3cgdGhlIGFwcCBsYW5ndWFnZS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBjb25zdCBGSUVMRFMgPSBbWydoeFJhbmdlJywgJ2h4UmFuZ2VMJywgJ2h4QnRuJ10sIFsnaHhEZXN0JywgJ2h4RGVzdEwnLCAnaHhCdG4nXSwgWydjYWxTcmMnLCAnY2FsU3JjTCcsICdjYWxCdG4nXV07CgogIGNvbnN0IG9wZW5QYW5lbCA9IGFzeW5jIChidG4pID0+IHsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKGIpID0+IHsgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChiKTsgaWYgKGVsICYmIGVsLmdldEF0dHJpYnV0ZSgnYXJpYS1leHBhbmRlZCcpICE9PSAndHJ1ZScpIGVsLmNsaWNrKCk7IH0sIGJ0bik7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDIwMCk7CiAgfTsKICBjb25zdCByZWFkT25lID0gKGlkLCBsaWQpID0+IHAuZXZhbHVhdGUoKFtpLCBsXSkgPT4gewogICAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpKSwgbGFiID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQobCk7CiAgICByZXR1cm4gewogICAgICBleGlzdHM6ICEhZWwsCiAgICAgIGxhYmVsOiBsYWIgPyAobGFiLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkgOiAnJywKICAgICAgbGFiZWxTaG93bjogISEobGFiICYmIGxhYi5nZXRDbGllbnRSZWN0cygpLmxlbmd0aCksCiAgICAgIGxhYmVsRm9yOiBsYWIgPyBsYWIuZ2V0QXR0cmlidXRlKCdmb3InKSA6IG51bGwsCiAgICAgIGFyaWE6IGVsID8gZWwuZ2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJykgOiBudWxsLAogICAgICAvLyB3aGF0IGEgc2NyZWVuIHJlYWRlciBhbm5vdW5jZXMgZm9yIGEgbGFiZWxsZWQgY29udHJvbDogaXRzIGxhYmVsJ3MgdGV4dAogICAgICBuYW1lOiBlbCAmJiBlbC5sYWJlbHMgJiYgZWwubGFiZWxzWzBdID8gKGVsLmxhYmVsc1swXS50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpIDogJycsCiAgICAgIG9wdHM6IGVsID8gWy4uLmVsLm9wdGlvbnNdLm1hcCgobykgPT4gKG8udGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKSkgOiBbXSwKICAgICAgc2hvd246ICEhKGVsICYmIGVsLmdldENsaWVudFJlY3RzKCkubGVuZ3RoKSwKICAgIH07CiAgfSwgW2lkLCBsaWRdKTsKCiAgY29uc3Qgc2VlbiA9IHt9OwogIGZvciAoY29uc3QgbGFuZyBvZiBbJ2VuJywgJ2hpJywgJ2d1J10pIHsKICAgIGlmIChsYW5nICE9PSAnZW4nKSB7CiAgICAgIGF3YWl0IHAuZXZhbHVhdGUoKGwpID0+IHsgY29uc3QgayA9ICd2cC1wcmVmcy52MSc7IGNvbnN0IHByZWZzID0gSlNPTi5wYXJzZShsb2NhbFN0b3JhZ2UuZ2V0SXRlbShrKSB8fCAne30nKTsgcHJlZnMubGFuZyA9IGw7IGxvY2FsU3RvcmFnZS5zZXRJdGVtKGssIEpTT04uc3RyaW5naWZ5KHByZWZzKSk7IH0sIGxhbmcpOwogICAgICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogICAgICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiAxMjAwMDAgfSk7CiAgICB9CiAgICBmb3IgKGNvbnN0IFtpZCwgbGlkLCBidG5dIG9mIEZJRUxEUykgewogICAgICBhd2FpdCBvcGVuUGFuZWwoYnRuKTsKICAgICAgY29uc3QgciA9IGF3YWl0IHJlYWRPbmUoaWQsIGxpZCk7CiAgICAgIGFzc2VydC5vayhyLmV4aXN0cywgaWQgKyAnIGlzIG9uIHRoZSBwYWdlICgnICsgbGFuZyArICcpJyk7CiAgICAgIGFzc2VydC5lcXVhbChyLmFyaWEsIG51bGwsIGlkICsgJyBpcyBuYW1lZCBieSBpdHMgbGFiZWwsIG5vdCBieSBhbiBhcmlhLWxhYmVsIGJ1aWx0IGZyb20gaXRzIG9wdGlvbnMgKCcgKyBsYW5nICsgJyknKTsKICAgICAgYXNzZXJ0Lm9rKHIubGFiZWwsIGlkICsgJyBoYXMgYSB2aXNpYmxlIGxhYmVsICgnICsgbGFuZyArICcpJyk7CiAgICAgIGFzc2VydC5vayhyLmxhYmVsU2hvd24sIGlkICsgIidzIGxhYmVsIGlzIHJlbmRlcmVkLCBzbyBpdHMgdGV4dCBpcyB0aGUgbmFtZSAoIiArIGxhbmcgKyAnKScpOwogICAgICBhc3NlcnQuZXF1YWwoci5sYWJlbEZvciwgaWQsICJ0aGUgbGFiZWwgcG9pbnRzIGF0IHRoZSBmaWVsZCBpdCBuYW1lcyAoIiArIGxhbmcgKyAnKScpOwogICAgICBhc3NlcnQuZXF1YWwoci5uYW1lLCByLmxhYmVsLCBpZCArICc6IHRoZSBuYW1lIGEgc2NyZWVuIHJlYWRlciBnZXRzIGlzIGl0cyBsYWJlbCB0ZXh0ICgnICsgbGFuZyArICcpJyk7CiAgICAgIGNvbnN0IGpvaW5lZCA9IHIub3B0cy5qb2luKCcgLyAnKTsKICAgICAgYXNzZXJ0Lm9rKHIubmFtZSAhPT0gam9pbmVkLCBpZCArICc6IHRoZSBuYW1lIGlzIG5vdCBpdHMgb3B0aW9uIGxpc3QgKCcgKyBsYW5nICsgJyknKTsKICAgICAgZm9yIChjb25zdCBvIG9mIHIub3B0cykgewogICAgICAgIGlmIChvLmxlbmd0aCA+IDMpIGFzc2VydC5vayhyLm5hbWUuaW5kZXhPZihvKSA8IDAsIGlkICsgJzogdGhlIG5hbWUgZG9lcyBub3QgcmVhZCBhcyBvbmUgb2YgaXRzIG93biBvcHRpb25zLCAiJyArIG8gKyAnIiAoJyArIGxhbmcgKyAnKScpOwogICAgICB9CiAgICAgIHNlZW5bbGFuZ10gPSAoc2VlbltsYW5nXSB8fCBbXSkuY29uY2F0KGlkICsgJz0nICsgSlNPTi5zdHJpbmdpZnkoci5uYW1lKSk7CiAgICB9CiAgfQogIC8vIHRoZSBsYWJlbCBmb2xsb3dzIHRoZSBhcHAgbGFuZ3VhZ2U6IGEgSGluZGkgbGFiZWwgdGhhdCBzdGF5ZWQgRW5nbGlzaCB3b3VsZCBwYXNzIGV2ZXJ5IGNoZWNrIGFib3ZlCiAgYXNzZXJ0Lm5vdEVxdWFsKHNlZW4uaGlbMF0sIHNlZW4uZW5bMF0sICd0aGUgbGFiZWwgZm9sbG93cyB0aGUgYXBwIGxhbmd1YWdlIGludG8gSGluZGk6ICcgKyBKU09OLnN0cmluZ2lmeShzZWVuLmVuKSArICcgdnMgJyArIEpTT04uc3RyaW5naWZ5KHNlZW4uaGkpKTsKICBhc3NlcnQubm90RXF1YWwoc2Vlbi5ndVswXSwgc2Vlbi5lblswXSwgJ3RoZSBsYWJlbCBmb2xsb3dzIHRoZSBhcHAgbGFuZ3VhZ2UgaW50byBHdWphcmF0aTogJyArIEpTT04uc3RyaW5naWZ5KHNlZW4uZW4pICsgJyB2cyAnICsgSlNPTi5zdHJpbmdpZnkoc2Vlbi5ndSkpOwogIGNvbnNvbGUubG9nKCduYW1lcyAnICsgSlNPTi5zdHJpbmdpZnkoc2VlbikpOwogIGNvbnNvbGUubG9nKCdQQVNTIHRoZSB0aHJlZSBzZWxlY3RzIGFyZSBuYW1lZCBieSB0aGVpciB2aXNpYmxlIGxhYmVscywgaW4gRW5nbGlzaCwgSGluZGkgYW5kIEd1amFyYXRpJyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14165-three-selects-are-named-by-their-labels.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14165-three-selects-are-named-by-their-labels.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
        <div class="row"><button class="chip" id="hxPick" type="button">Choose file</button> <select class="chip" id="hxRange"><option value="30">Last 30 days</option><option value="180">Last 6 months</option><option value="0">Everything</option></select> <select class="chip" id="hxDest"><option value="later">Add to Watch later</option><option value="fav">Add to favourites</option></select></div>
        <div class="row"><select class="chip" id="calSrc"><option value="queue">Queue</option><option value="later">Watch later</option></select> <label class="hint" id="calWhenL" for="calWhen">Starts at</label> <input class="chip" type="datetime-local" id="calWhen"></div>
<script src="app-1.2ffa40a2e7.js"></script>
app-1.2ffa40a2e7.js 2ffa40a2e7
| [w16.md](lane-notes/w16.md) | 88 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.2ffa40a2e7.js 8032ff1350626abb61185e3b65fc8b44ac516f9e53ee13d3cde82a5293ceb5aa absent"

BASEFILE_10 = "package.json d6952d50d32b40ac490f75348b0a5c547c71ccb882827769257a40ddf7931e79"
WHOLEFILE_10 = "package.json d6952d50d32b40ac490f75348b0a5c547c71ccb882827769257a40ddf7931e79 92954a5dec3d738f81096cfae7c3ac1804617e6ab8855b56379d0054860e8c3a"

REMOVED_BY_LANDING = r"""
  "version": "84.0.0",
"""
