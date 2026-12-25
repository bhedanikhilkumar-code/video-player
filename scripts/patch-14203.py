# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 3fa2dc98ca383762980dbe82389abab9fc3bfd97e7e0905ea6dd4605d65ab3dc ca3de4c197d4969c8737eb06812967e147b33dbdda5108518dcba2f826989983"
HUNKS_0 = "index.html 3 3293"
WHOLEFILE_1 = "app-1.f215e5ae56.js absent 64ca4124039b915ba3156949271bcdf2e25a0cfe2bd6684cc5d24034fe92d5be"
WHOLEFILE_2 = "scripts/bundles.manifest 1cc81b5e14f3ad6fa094dd43cd4a45ddbe4d5609cf6334cd6f5b81ae556b6c04 0b40085c802ff4cb2670de961449dc5ac5506b0558ebdb73709ff7ac226d145c"
WHOLEFILE_3 = "tests/round14203-three-more-fields-are-named-by-their-labels.browser.cjs absent 773c491766f1da046c01c457bb2f09db7b77ea81790b22057ff8b285b5136bb0"
BASEFILE_4 = "docs/lane-notes/w16.md 4c498929a5e0b066a8e41b844e44e01ca6197c25d6bec4834e44d27e5b26d5ce"
HUNKS_4 = "docs/lane-notes/w16.md 1 1932"
WHOLEFILE_5 = "docs/lane-notes.md d068bf8b99b6728ed618a89d079c0f96acc16610a9d303c4d280434b85b96d03 7df9ae452cbd439fcba18f46b0afde078fa891be7324156ffb478196df0e2a57"
HUNKS_5 = "docs/lane-notes.md 1 1572"
BASEFILE_6 = "rounds/NUMBERS.md 902134a7b4cf94b25f3710dcb6ac2e40716b683e22f5e3472f8c374facb8a36f"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 66eada928..2f396a7d3 100644
--- a/index.html
+++ b/index.html
@@ -4655,8 +4655,8 @@ window.vpEnterFs=function(v){var no=function(){try{window.toast(window.T("Full s
           </ul>
           <div class="row" id="scCopyRow" style="margin-top:8px;flex-wrap:wrap;align-items:center;gap:8px"><button class="chip" id="scCopyBtn" type="button">Copy the list</button><span class="hint" id="scCopyMsg" role="status"></span></div>
           <div class="row" id="xkRow280" style="margin-top:8px;flex-wrap:wrap;align-items:center;gap:8px">
-            <span class="label" id="xkLab280">Your own keys</span>
-            <select id="xkAct280" aria-label="Pick an action for your own key"></select>
+            <label class="label" id="xkLab280" for="xkAct280">Your own keys</label>
+            <select id="xkAct280"></select>
             <button class="chip" id="xkSet280" type="button">Set key</button>
           </div>
           <p class="hint" id="xkHint280">Give an action an extra key of your own. A key you pick is yours: if the app already uses it, your action takes over until you remove the binding. Your keys work like the built-in ones: click outside the video first.</p>
@@ -5067,7 +5067,7 @@ window.vpEnterFs=function(v){var no=function(){try{window.toast(window.T("Full s
         <div class="row"><button class="chip" id="binEmpty" type="button" hidden>Empty bin</button> <button class="chip" id="binClose" type="button">Close</button></div>
       </div>
       <div class="pl-paste" id="selPanel" hidden>
-        <div class="row"><select class="chip" id="selSrc"><option value="fav">Favourites</option><option value="later">Watch later</option></select> <span class="hint" id="selInfo" role="status"></span></div>
+        <div class="row"><span class="hint" style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:2px"><label class="hint" for="selSrc" id="selSrcL">Which list</label><select class="chip" id="selSrc"><option value="fav">Favourites</option><option value="later">Watch later</option></select></span> <span class="hint" id="selInfo" role="status"></span></div>
         <div class="row"><button class="chip" id="selAll" type="button">Select all</button> <button class="chip" id="selNone" type="button">Select none</button> <button class="chip" id="selQueue" type="button">Add to queue</button> <button class="chip" id="selMove" type="button">Move to the other list</button> <button class="chip" id="selRemove" type="button">Remove</button> <button class="chip" id="selDone" type="button">Close</button></div>
       </div>
       <p class="hint" id="plMsg" role="status">Add videos to the queue, give it a name, and save it.</p>
@@ -5235,7 +5235,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.eb85e2e1e3.js"></script>
+<script src="app-1.f215e5ae56.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 8fc1e4be2..408d7b0b4 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1649,3 +1649,24 @@ words they reuse.
 The guard checks all three selects in all three languages: the name a field gets is its label's text, that text is not the
 option list, and it changes with the app language. Reverting the bundle half of the change - putting the option-list names
 back - turns it red.
+
+## Three more fields are named by their labels, not by their options
+
+The same seam as round 14165, three fields it left behind:
+
+- `#selSrc`, the move-selection panel's list picker: named "Favourites / Watch later", which is its own option list joined
+  with slashes, and it had no visible label.
+- `#circuitPick421`, the circuit card's loop picker: named "Choose a saved loop", which is the placeholder option's text -
+  the field's name was one of its own options.
+- `#xkAct280`, the own-keys action picker: named "Pick an action for your own key" while the visible label right beside it
+  reads "Your own keys". The words on screen were not in the name at all, so a voice-control user reading the label had
+  nothing to say.
+
+Each now has a visible label wired with `for`/`id` - "Which list" (the row round 14165 added) and "Saved loop" (new) - and
+the paint functions set those labels through `T()`, so they follow the app language. The option-list and placeholder names
+are gone. `#xkAct280`'s visible span is a real `<label for>` now, and the sweep that renamed it names it with the words on
+screen, so the name and the label say the same thing in all three languages.
+
+The guard reads each field's name from its label in English, Hindi and Gujarati and refuses a name that is the option list,
+the placeholder, or a sentence the visible label does not contain. Reverting the bundle half - putting the option-list name
+back - turns it red.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 02056fef1..9fcd28fcd 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 9 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 49 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 89 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 90 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 9 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuZjIxNWU1YWU1Ni5qcyBmMjE1ZTVhZTU2CmFwcC0yLjUwYTFmZGYxNWUuanMgNTBhMWZkZjE1ZQphcHAtMy5mZTM3MDhkYzU4LmpzIGZlMzcwOGRjNTgKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhyZWUgZmllbGRzIHdlcmUgbmFtZWQgYnkgc29tZXRoaW5nIG90aGVyIHRoYW4gd2hhdCBpcyBvbiBzY3JlZW46ICNzZWxTcmMgYnkgaXRzIG93biBvcHRpb24gbGlzdCAoIkZhdm91cml0ZXMgLyBXYXRjaAovLyBsYXRlciIpLCAjY2lyY3VpdFBpY2s0MjEgYnkgaXRzIHBsYWNlaG9sZGVyIG9wdGlvbiAoIkNob29zZSBhIHNhdmVkIGxvb3AiKSwgYW5kICN4a0FjdDI4MCBieSBhIHNlbnRlbmNlIHRoYXQgc2hhcmVzIG5vCi8vIHdvcmRzIHdpdGggdGhlIGxhYmVsIGJlc2lkZSBpdCAoIlBpY2sgYW4gYWN0aW9uIGZvciB5b3VyIG93biBrZXkiIHdoaWxlIHRoZSBwYWdlIHJlYWRzICJZb3VyIG93biBrZXlzIikuIEVhY2ggbm93IGhhcyBhCi8vIHZpc2libGUgbGFiZWwgd2lyZWQgd2l0aCBmb3IvaWQsIGFuZCB0aGF0IGxhYmVsIGlzIHRoZSBuYW1lLiBUaGlzIGd1YXJkIHJlYWRzIHRoZSBuYW1lIHRoZSBmaWVsZCBnZXRzIC0gaXRzIGFzc29jaWF0ZWQKLy8gbGFiZWwsIHdoaWNoIGlzIHdoYXQgYSBzY3JlZW4gcmVhZGVyIGFubm91bmNlcyAtIGluIEVuZ2xpc2gsIEhpbmRpIGFuZCBHdWphcmF0aSwgYW5kIHJlZnVzZXMgYSBuYW1lIHRoYXQgaXMgdGhlIG9wdGlvbgovLyBsaXN0LCB0aGUgcGxhY2Vob2xkZXIsIG9yIHRoYXQgZG9lcyBub3QgY29udGFpbiB0aGUgd29yZHMgb24gc2NyZWVuLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGNvbnN0IEZJRUxEUyA9IFtbJ3NlbFNyYycsICdzZWxTcmNMJywgJ3NlbEJ0biddLCBbJ2NpcmN1aXRQaWNrNDIxJywgJ2NpcmN1aXRQaWNrTDQyMScsICcnXSwgWyd4a0FjdDI4MCcsICd4a0xhYjI4MCcsICcnXV07CgogIGNvbnN0IHJldmVhbCA9IGFzeW5jIChpZCwgYnRuKSA9PiB7CiAgICBpZiAoYnRuKSBhd2FpdCBwLmV2YWx1YXRlKChiKSA9PiB7IGNvbnN0IGVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoYik7IGlmIChlbCAmJiBlbC5nZXRBdHRyaWJ1dGUoJ2FyaWEtZXhwYW5kZWQnKSAhPT0gJ3RydWUnKSBlbC5jbGljaygpOyB9LCBidG4pOwogICAgYXdhaXQgcC5ldmFsdWF0ZSgoaSkgPT4gewogICAgICBsZXQgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpKTsKICAgICAgaWYgKCFlbCkgcmV0dXJuOwogICAgICBsZXQgbiA9IGVsOwogICAgICAvLyBUaGUgY2lyY3VpdCBjYXJkIGxpdmVzIGluc2lkZSB0aGUgcGxheWVyJ3MgY29udHJvbCBzdHJpcCwgd2hpY2ggdGhlIGFwcCBoaWRlcyB1bnRpbCBhIHZpZGVvIGlzIGxvYWRlZC4gUmV2ZWFsaW5nCiAgICAgIC8vIHRoZSBhbmNlc3RvcnMgaXMgd2hhdCBsb2FkaW5nIGEgdmlkZW8gZG9lcywgYW5kIGl0IGlzIHRoZSBvbmx5IHdheSB0byBzZWUgd2hldGhlciB0aGUgbGFiZWwgcmVhbGx5IHJlbmRlcnMuCiAgICAgIHdoaWxlIChuICYmIG4gIT09IGRvY3VtZW50LmJvZHkpIHsKICAgICAgICBpZiAobi50YWdOYW1lID09PSAnREVUQUlMUycpIG4ub3BlbiA9IHRydWU7CiAgICAgICAgaWYgKG4uaGlkZGVuKSBuLmhpZGRlbiA9IGZhbHNlOwogICAgICAgIG4gPSBuLnBhcmVudEVsZW1lbnQ7CiAgICAgIH0KICAgIH0sIGlkKTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMjAwKTsKICB9OwogIGNvbnN0IHJlYWRPbmUgPSAoaWQsIGxpZCkgPT4gcC5ldmFsdWF0ZSgoW2ksIGxdKSA9PiB7CiAgICBjb25zdCBlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGkpLCBsYWIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChsKTsKICAgIHJldHVybiB7CiAgICAgIGV4aXN0czogISFlbCwKICAgICAgbGFiZWw6IGxhYiA/IChsYWIudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKSA6ICcnLAogICAgICBsYWJlbFRhZzogbGFiID8gbGFiLnRhZ05hbWUudG9Mb3dlckNhc2UoKSA6ICcnLAogICAgICBsYWJlbEZvcjogbGFiID8gbGFiLmdldEF0dHJpYnV0ZSgnZm9yJykgOiBudWxsLAogICAgICBsYWJlbFNob3duOiAhIShsYWIgJiYgbGFiLmdldENsaWVudFJlY3RzKCkubGVuZ3RoKSwKICAgICAgYXJpYTogZWwgPyBlbC5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnKSA6IG51bGwsCiAgICAgIG5hbWU6IGVsICYmIGVsLmxhYmVscyAmJiBlbC5sYWJlbHNbMF0gPyAoZWwubGFiZWxzWzBdLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkgOiAnJywKICAgICAgb3B0czogZWwgPyBbLi4uZWwub3B0aW9uc10ubWFwKChvKSA9PiAoby50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpKSA6IFtdLAogICAgICBzaG93bjogISEoZWwgJiYgZWwuZ2V0Q2xpZW50UmVjdHMoKS5sZW5ndGgpLAogICAgfTsKICB9LCBbaWQsIGxpZF0pOwoKICBjb25zdCBzZWVuID0ge307CiAgZm9yIChjb25zdCBsYW5nIG9mIFsnZW4nLCAnaGknLCAnZ3UnXSkgewogICAgaWYgKGxhbmcgIT09ICdlbicpIHsKICAgICAgYXdhaXQgcC5ldmFsdWF0ZSgobCkgPT4geyBjb25zdCBrID0gJ3ZwLXByZWZzLnYxJzsgY29uc3QgcHJlZnMgPSBKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKGspIHx8ICd7fScpOyBwcmVmcy5sYW5nID0gbDsgbG9jYWxTdG9yYWdlLnNldEl0ZW0oaywgSlNPTi5zdHJpbmdpZnkocHJlZnMpKTsgfSwgbGFuZyk7CiAgICAgIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDEyMDAwMCB9KTsKICAgIH0KICAgIGZvciAoY29uc3QgW2lkLCBsaWQsIGJ0bl0gb2YgRklFTERTKSB7CiAgICAgIGF3YWl0IHJldmVhbChpZCwgYnRuKTsKICAgICAgY29uc3QgciA9IGF3YWl0IHJlYWRPbmUoaWQsIGxpZCk7CiAgICAgIGFzc2VydC5vayhyLmV4aXN0cywgaWQgKyAnIGlzIG9uIHRoZSBwYWdlICgnICsgbGFuZyArICcpJyk7CiAgICAgIC8vIEFuIGFyaWEtbGFiZWwgbWF5IHN0YW5kIGluIGZyb250IG9mIHRoZSBsYWJlbCAodGhlIG93bi1rZXlzIHN3ZWVwIGtlZXBzIG9uZSBzbyB0aGUgdGV4dCBmb2xsb3dzIHRoZSBhcHAKICAgICAgLy8gbGFuZ3VhZ2UpLCBidXQgaXQgbXVzdCBzYXkgZXhhY3RseSB3aGF0IHRoZSB2aXNpYmxlIGxhYmVsIHNheXMgLSBhbnl0aGluZyBlbHNlIGlzIGEgc2Vjb25kIG5hbWUgb24gc2NyZWVuLgogICAgICBpZiAoci5hcmlhICE9PSBudWxsKSBhc3NlcnQuZXF1YWwoci5hcmlhLCByLmxhYmVsLCBpZCArICc6IHRoZSBhcmlhLWxhYmVsIHNheXMgd2hhdCB0aGUgdmlzaWJsZSBsYWJlbCBzYXlzICgnICsgbGFuZyArICcpJyk7CiAgICAgIGFzc2VydC5vayhyLmxhYmVsLCBpZCArICcgaGFzIGEgdmlzaWJsZSBsYWJlbCAoJyArIGxhbmcgKyAnKScpOwogICAgICBhc3NlcnQub2soci5sYWJlbFNob3duLCBpZCArICIncyBsYWJlbCBpcyByZW5kZXJlZCwgc28gaXRzIHRleHQgaXMgdGhlIG5hbWUgKCIgKyBsYW5nICsgJyknKTsKICAgICAgYXNzZXJ0LmVxdWFsKHIubGFiZWxGb3IsIGlkLCAidGhlIGxhYmVsIHBvaW50cyBhdCB0aGUgZmllbGQgaXQgbmFtZXMgKCIgKyBsYW5nICsgJyknKTsKICAgICAgYXNzZXJ0LmVxdWFsKHIubmFtZSwgci5sYWJlbCwgaWQgKyAnOiB0aGUgbmFtZSBhIHNjcmVlbiByZWFkZXIgZ2V0cyBpcyBpdHMgbGFiZWwgdGV4dCAoJyArIGxhbmcgKyAnKScpOwogICAgICBjb25zdCBqb2luZWQgPSByLm9wdHMuam9pbignIC8gJyk7CiAgICAgIGFzc2VydC5vayhyLm5hbWUgIT09IGpvaW5lZCwgaWQgKyAnOiB0aGUgbmFtZSBpcyBub3QgaXRzIG9wdGlvbiBsaXN0ICgnICsgbGFuZyArICcpJyk7CiAgICAgIGZvciAoY29uc3QgbyBvZiByLm9wdHMpIHsKICAgICAgICBpZiAoby5sZW5ndGggPiAzKSBhc3NlcnQubm90RXF1YWwoci5uYW1lLCBvLCBpZCArICc6IHRoZSBuYW1lIGlzIG5vdCBvbmUgb2YgaXRzIG93biBvcHRpb25zLCAiJyArIG8gKyAnIiAoJyArIGxhbmcgKyAnKScpOwogICAgICB9CiAgICAgIHNlZW5bbGFuZ10gPSAoc2VlbltsYW5nXSB8fCBbXSkuY29uY2F0KGlkICsgJz0nICsgSlNPTi5zdHJpbmdpZnkoci5uYW1lKSk7CiAgICB9CiAgfQogIGFzc2VydC5ub3RFcXVhbChzZWVuLmhpWzBdLCBzZWVuLmVuWzBdLCAndGhlIGxhYmVsIGZvbGxvd3MgdGhlIGFwcCBsYW5ndWFnZSBpbnRvIEhpbmRpOiAnICsgSlNPTi5zdHJpbmdpZnkoc2Vlbi5lbikgKyAnIHZzICcgKyBKU09OLnN0cmluZ2lmeShzZWVuLmhpKSk7CiAgYXNzZXJ0Lm5vdEVxdWFsKHNlZW4uZ3VbMF0sIHNlZW4uZW5bMF0sICd0aGUgbGFiZWwgZm9sbG93cyB0aGUgYXBwIGxhbmd1YWdlIGludG8gR3VqYXJhdGk6ICcgKyBKU09OLnN0cmluZ2lmeShzZWVuLmVuKSArICcgdnMgJyArIEpTT04uc3RyaW5naWZ5KHNlZW4uZ3UpKTsKICBjb25zb2xlLmxvZygnbmFtZXMgJyArIEpTT04uc3RyaW5naWZ5KHNlZW4pKTsKICBjb25zb2xlLmxvZygnUEFTUyB0aGUgdGhyZWUgZmllbGRzIGFyZSBuYW1lZCBieSB0aGVpciB2aXNpYmxlIGxhYmVscywgaW4gRW5nbGlzaCwgSGluZGkgYW5kIEd1amFyYXRpJyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14203-three-more-fields-are-named-by-their-labels.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14203-three-more-fields-are-named-by-their-labels.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
            <select id="xkAct280" aria-label="Pick an action for your own key"></select>
            <span class="label" id="xkLab280">Your own keys</span>
        <div class="row"><select class="chip" id="selSrc"><option value="fav">Favourites</option><option value="later">Watch later</option></select> <span class="hint" id="selInfo" role="status"></span></div>
<script src="app-1.eb85e2e1e3.js"></script>
app-1.eb85e2e1e3.js eb85e2e1e3
| [w16.md](lane-notes/w16.md) | 89 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.eb85e2e1e3.js 0711135c5b77b6847383cf447bba031e1ba0a8009c7bd1846b3e36edcfe6fd9b absent"

BASEFILE_10 = "package.json bfe919355f0843bb68ec325d1324258078f166078747bd3246ed5ecfe29120eb"
WHOLEFILE_10 = "package.json bfe919355f0843bb68ec325d1324258078f166078747bd3246ed5ecfe29120eb 7e9e826966a8b2666491af9df23572d1a16c1d53a43be50c99cb6ff3428918f0"

REMOVED_BY_LANDING = r"""
  "version": "85.1.0",
"""
