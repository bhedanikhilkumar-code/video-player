# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 078192f788770f9c5f23ea8c3c5415590e21ad45d59a3f69095c7e61fd2f2765 e36784a3378f125b79620ae613c1b550b240a87fef12a04df3c8ca512d91363f"
HUNKS_0 = "index.html 2 1739"
WHOLEFILE_1 = "app-1.5a9d69d54e.js absent 9cc398a1f5146fa20aad762d9f9be9fa7e056808914bfa176945dbefa90bedf1"
WHOLEFILE_2 = "scripts/bundles.manifest ea0033b5c4694fe0b5e58c77dc1921b3db209f58db1509eb1966a6f28a79b778 1971be60a5bb2e962abf4cbac6bbe76c7f9768dbf72d034f4e1f36f491395d7a"
BASEFILE_3 = "docs/lane-notes/w16.md acaf6c4678bf7ed07464a422470b848561479963c5dec46bfb1bda0f33a24606"
HUNKS_3 = "docs/lane-notes/w16.md 1 2290"
WHOLEFILE_4 = "docs/lane-notes.md afcadd2fd329603bf554401f344c770d91c13a12f7ca25ccb283c3d8236981ea 8dd93bd07413fe69dc03b9664b87d258f7b630dd14982865a0964009fc648ac5"
HUNKS_4 = "docs/lane-notes.md 1 1572"
WHOLEFILE_5 = "tests/round13987-the-settings-hint-answers-first.browser.cjs absent 80dc29051c596fd19dc9dd1661ef84f1d63c65df03052e576239080d293cd3a4"
WHOLEFILE_6 = "app-1.0e3ca0b5d8.js 488c877ce8be313dd870de5ec928efff3b39510d0e2d9c045a1b7fd7138131b6 absent"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 779ed8077..ebee23da9 100644
--- a/index.html
+++ b/index.html
@@ -4853,7 +4853,7 @@ window.vpEnterFs=function(v){var no=function(){try{window.toast(window.T("Full s
       </div>
       <div class="help-card">
         <h3 id="settingsH">Settings</h3>
-        <p class="hint" id="settingsHint">Everything the app remembers is stored on this device only - the volume, speed, theme, language, queue modes, the sleep timer and saver choices, and also your lists, what you watched recently, your watch stats and where you stopped.</p>
+        <p class="hint" id="settingsHint">Everything the app remembers stays on this device: your settings, lists, watch history and where you stopped.</p>
         <label class="dl-chk"><input type="checkbox" id="autoPauseChk"> <span id="autoPauseT">Pause when I leave this tab</span></label>
         <label class="dl-chk"><input type="checkbox" id="crossPauseChk"> <span id="crossPauseT">Pause when another tab plays</span></label>
         <label class="dl-chk"><input type="checkbox" id="warnCloseChk312"> <span id="warnCloseT312">Warn before closing while a video plays</span></label>
@@ -5190,7 +5190,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.0e3ca0b5d8.js"></script>
+<script src="app-1.5a9d69d54e.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 4dc7e6caf..c185fbdd0 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1440,3 +1440,25 @@ two apart.
 The two review sections in the player panel (ciReview500, ccReview501) are the other half of this subject and are NOT in this round:
 they sit behind "open a local file, then import an itinerary that matches it", and a guard that cannot open them cannot see their
 names. They need a driven import before anyone changes their headings.
+
+## The Settings card now answers first
+
+The card opened with 232 characters: a dash clause and nine enumerated items before it said the one thing a person opens that
+card to find out - whether what the app remembers leaves the device. It reads, in 109 characters:
+
+> Everything the app remembers stays on this device: your settings, lists, watch history and where you stopped.
+
+Every claim the old sentence made is still there; the enumeration is cut to what a person recognises. Nothing was added. "Nothing
+is sent anywhere" would have been a lie: the page loads YouTube embeds and calls the Return YouTube Dislike API.
+
+A sentence like this lives in three places, and they have to move together: the paragraph in `index.html`, the `I18N` row that
+translates by selector (`["#settingsHint", english, hindi]`), and the Gujarati map keyed by the same selector further down the
+bundle. Leaving the old key behind would be an orphan row; changing only the page would leave both translations pointing at a
+sentence nobody sees.
+
+The Hindi and Gujarati use the words the app already uses - सेटिंग / સેટિંગ, सूचियाँ / યાદીઓ, जहाँ छोड़ा था / જ્યાં છોડ્યું હતું,
+डिवाइस / ડિવાઇસ - rather than new ones, so the card does not read like a different app in another language.
+
+The guard measures the card as a person reads it: the sentence in the page, in the bundle, its length, and the rendered text in
+English, Hindi and Gujarati. It also runs a sentinel sentence that no row carries and requires it to come back in English, so a
+pass cannot come from a reading that cannot tell a translated sentence from an untranslated one.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index f0eebffd8..76c7d5fce 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 33 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 7 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 46 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 79 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 80 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 1 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 2 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuNWE5ZDY5ZDU0ZS5qcyA1YTlkNjlkNTRlCmFwcC0yLjI4NzM4OWQxOTQuanMgMjg3Mzg5ZDE5NAphcHAtMy5mNGQ3NjE3OWM0LmpzIGY0ZDc2MTc5YzQKYXBwLTQuYjM5NDNkMmUwZS5qcyBiMzk0M2QyZTBlCmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''LyogUm91bmQgQE5AICh3MTYsIGhlbHAgdGV4dCk6IHRoZSBTZXR0aW5ncyBjYXJkIGFuc3dlcnMgdGhlIHByaXZhY3kgcXVlc3Rpb24gZmlyc3QuCgogICBUaGUgY2FyZCBvcGVuZWQgd2l0aCAyMzIgY2hhcmFjdGVyczogYSBkYXNoIGNsYXVzZSBhbmQgbmluZSBlbnVtZXJhdGVkIGl0ZW1zIGJlZm9yZSBpdCBzYWlkIHRoZSBvbmUgdGhpbmcgYSBwZXJzb24gb3BlbnMKICAgdGhhdCBjYXJkIHRvIGZpbmQgb3V0IC0gd2hldGhlciB3aGF0IHRoZSBhcHAgcmVtZW1iZXJzIGxlYXZlcyB0aGUgZGV2aWNlLiBUaGUgc2VudGVuY2UgaXMgbm93IDEwOSBjaGFyYWN0ZXJzLCB0aGUgY2xhaW0gaXMKICAgaW4gaXRzIGZpcnN0IHNpeCB3b3JkcywgYW5kIGl0IGtlZXBzIGV2ZXJ5IGNsYWltIHRoZSBvbGQgb25lIG1hZGUuIE5vdGhpbmcgaXMgYWRkZWQ6IG5vICJub3RoaW5nIGlzIHNlbnQgYW55d2hlcmUiLCBiZWNhdXNlCiAgIHRoZSBhcHAgbG9hZHMgWW91VHViZSBlbWJlZHMgYW5kIGNhbGxzIHRoZSBkaXNsaWtlIEFQSS4KCiAgIFRoaXMgbWVhc3VyZXMgdGhlIGNhcmQgYXMgYSBwZXJzb24gcmVhZHMgaXQsIGluIHRoZSB0aHJlZSBsYW5ndWFnZXMgdGhlIGFwcCBzaGlwcywgYW5kIGl0IHByb3ZlcyBpdCBjYW4gdGVsbCBhbgogICB1bnRyYW5zbGF0ZWQgc2VudGVuY2UgZnJvbSBhIHRyYW5zbGF0ZWQgb25lIGJlZm9yZSBpdCByZXBvcnRzLiAqLwpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IE9MRCA9ICdFdmVyeXRoaW5nIHRoZSBhcHAgcmVtZW1iZXJzIGlzIHN0b3JlZCBvbiB0aGlzIGRldmljZSBvbmx5IC0gdGhlIHZvbHVtZSwgc3BlZWQsIHRoZW1lLCBsYW5ndWFnZSwgcXVldWUgbW9kZXMsIHRoZSBzbGVlcCB0aW1lciBhbmQgc2F2ZXIgY2hvaWNlcywgYW5kIGFsc28geW91ciBsaXN0cywgd2hhdCB5b3Ugd2F0Y2hlZCByZWNlbnRseSwgeW91ciB3YXRjaCBzdGF0cyBhbmQgd2hlcmUgeW91IHN0b3BwZWQuJzsKY29uc3QgRU4gPSAnRXZlcnl0aGluZyB0aGUgYXBwIHJlbWVtYmVycyBzdGF5cyBvbiB0aGlzIGRldmljZTogeW91ciBzZXR0aW5ncywgbGlzdHMsIHdhdGNoIGhpc3RvcnkgYW5kIHdoZXJlIHlvdSBzdG9wcGVkLic7CmNvbnN0IEhJID0gJ+CkkOCkqiDgpJzgpYsg4KSV4KWB4KSbIOCkr+CkvuCkpiDgpLDgpJbgpKTgpL4g4KS54KWIIOCkteCkuSDgpIfgpLjgpYAg4KSh4KS/4KS14KS+4KSH4KS4IOCkquCksCDgpLDgpLngpKTgpL4g4KS54KWIOiDgpIbgpKrgpJXgpYAg4KS44KWH4KSf4KS/4KSC4KSXLCDgpLjgpYLgpJrgpL/gpK/gpL7gpIEsIOCkueCkvuCksiDgpK7gpYfgpIIg4KSm4KWH4KSW4KS+IOCklOCksCDgpJzgpLngpL7gpIEg4KSG4KSq4KSo4KWHIOCkm+Cli+CkoeCkvOCkviDgpKXgpL4uJzsKY29uc3QgR1UgPSAn4KqP4KqqIOCqnOCrhyDgqpXgqoLgqogg4Kqv4Kq+4KqmIOCqsOCqvuCqluCrhyDgqpvgq4cg4Kqk4KuHIOCqhiDgqqHgqr/gqrXgqr7gqofgqrgg4Kqq4KqwIOCqnCDgqrDgqrngq4cg4Kqb4KuHOiDgqqTgqq7gqr7gqrDgq4Ag4Kq44KuH4Kqf4Kq/4KqC4KqXLCDgqq/gqr7gqqbgq4DgqpMsIOCqpOCqvuCqnOCrh+CqpOCqsOCqruCqvuCqgiDgqpzgq4vgqq/gq4fgqrLgqr4g4Kq14KuA4Kqh4Kq/4Kqv4KuLIOCqheCqqOCrhyDgqqTgqq7gq4cg4Kqc4KuN4Kqv4Kq+4KqCIOCqm+Cri+CqoeCrjeCqr+CrgeCqgiDgqrngqqTgq4HgqoIuJzsKCmNvbnN0IHJvb3QgPSBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKTsKY29uc3QgcGFnZSA9IGZzLnJlYWRGaWxlU3luYyhwYXRoLmpvaW4ocm9vdCwgJ2luZGV4Lmh0bWwnKSwgJ3V0ZjgnKTsKY29uc3QgYnVuZGxlcyA9IGZzLnJlYWRkaXJTeW5jKHJvb3QpLmZpbHRlcigoZikgPT4gL15hcHAtXGRcLlswLTlhLWZdK1wuanMkLy50ZXN0KGYpKTsKCi8vIHRoZSBzb3VyY2U6IHRoZSBwYWdlIGNhcnJpZXMgdGhlIG5ldyBzZW50ZW5jZSBhbmQgdGhlIG9sZCBvbmUgaXMgZ29uZSBmcm9tIHRoZSBwYWdlIGFuZCBmcm9tIGV2ZXJ5IGJ1bmRsZQphc3NlcnQuZXF1YWwocGFnZS5zcGxpdChFTikubGVuZ3RoIC0gMSwgMSwgJ3RoZSBwYWdlIGNhcnJpZXMgdGhlIG5ldyBTZXR0aW5ncyBoaW50IG9uY2UnKTsKYXNzZXJ0LmVxdWFsKHBhZ2UuaW5jbHVkZXMoT0xEKSwgZmFsc2UsICd0aGUgb2xkIDIzMi1jaGFyYWN0ZXIgc2VudGVuY2UgaXMgZ29uZSBmcm9tIHRoZSBwYWdlJyk7CmZvciAoY29uc3QgYiBvZiBidW5kbGVzKSB7CiAgY29uc3Qgc3JjID0gZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihyb290LCBiKSwgJ3V0ZjgnKTsKICBhc3NlcnQuZXF1YWwoc3JjLmluY2x1ZGVzKE9MRCksIGZhbHNlLCBiICsgJyBjYXJyaWVzIG5vIGNvcHkgb2YgdGhlIG9sZCBzZW50ZW5jZScpOwp9CmFzc2VydC5vayhFTi5sZW5ndGggPCAxMzAsICd0aGUgbmV3IHNlbnRlbmNlIGlzIHVuZGVyIDEzMCBjaGFyYWN0ZXJzLCBpdCBpcyAnICsgRU4ubGVuZ3RoKTsKYXNzZXJ0Lm9rKE9MRC5sZW5ndGggLSBFTi5sZW5ndGggPiAxMDAsICdhbmQgaXQgaXMgbW9yZSB0aGFuIDEwMCBjaGFyYWN0ZXJzIHNob3J0ZXIgdGhhbiB0aGUgc2VudGVuY2UgaXQgcmVwbGFjZWQ6ICcgKyBPTEQubGVuZ3RoICsgJyAtPiAnICsgRU4ubGVuZ3RoKTsKCnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBlcnJvcnMgfSkgPT4gewogIGNvbnN0IHJlYWQgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IChkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjc2V0dGluZ3NIaW50JykgfHwge30pLnRleHRDb250ZW50IHx8ICcobm8gY2FyZCknKTsKICBjb25zdCBzaG93biA9IGF3YWl0IHJlYWQoKTsKICBhc3NlcnQuZXF1YWwoc2hvd24sIEVOLCAndGhlIGNhcmQgc2F5cyB0aGUgbmV3IHNlbnRlbmNlJyk7CgogIC8vIHRoZSByZWFkaW5nIGNhbiB0ZWxsIGFuIHVudHJhbnNsYXRlZCBzZW50ZW5jZSBmcm9tIGEgdHJhbnNsYXRlZCBvbmUsIGJlZm9yZSBpdCBpcyB1c2VkIHRvIHJlcG9ydAogIGNvbnN0IHNlbnRpbmVsID0gJ3cxNiBzZW50aW5lbCAtIG5vIHJvdyBjYXJyaWVzIHRoaXMgc2VudGVuY2UnOwogIGFzc2VydC5lcXVhbChhd2FpdCBwLmV2YWx1YXRlKChrKSA9PiB3aW5kb3cuVChrKSwgc2VudGluZWwpLCBzZW50aW5lbCwKICAgICdhIHNlbnRlbmNlIG5vIHJvdyBjYXJyaWVzIGNvbWVzIGJhY2sgaW4gRW5nbGlzaCwgc28gYSBwYXNzIGJlbG93IG1lYW5zIHNvbWV0aGluZycpOwoKICBjb25zdCB3YW50ID0geyBoaTogSEksIGd1OiBHVSB9OwogIGZvciAoY29uc3QgbGcgb2YgWydoaScsICdndSddKSB7CiAgICBhd2FpdCBwLmxvY2F0b3IoJyNsYW5nQnRuJykuY2xpY2soKTsKICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKChsKSA9PiBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQubGFuZyA9PT0gbCAmJiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjbGFuZ0J0bicpLmdldEF0dHJpYnV0ZSgnYXJpYS1idXN5JykgPT09ICdmYWxzZScsIGxnLCB7IHRpbWVvdXQ6IDE1MDAwIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogICAgYXNzZXJ0LmVxdWFsKGF3YWl0IHJlYWQoKSwgd2FudFtsZ10sICd0aGUgY2FyZCBzYXlzIHRoZSAnICsgbGcgKyAnIHNlbnRlbmNlIGEgcGVyc29uIHJlYWRpbmcgdGhhdCBsYW5ndWFnZSBnZXRzJyk7CiAgfQogIGFzc2VydC5kZWVwRXF1YWwoZXJyb3JzLCBbXSk7CiAgY29uc29sZS5sb2coJ1BBU1MgdGhlIFNldHRpbmdzIGNhcmQgYW5zd2VycyBmaXJzdDogJyArIE9MRC5sZW5ndGggKyAnIC0+ICcgKyBFTi5sZW5ndGggKyAnIGNoYXJhY3RlcnMsIGFuZCBpdCByZWFkcyBpbiBFbmdsaXNoLCBIaW5kaSBhbmQgR3VqYXJhdGknKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13987-the-settings-hint-answers-first.browser.cjs') or '.', exist_ok=True)
io.open('tests/round13987-the-settings-hint-answers-first.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
        <p class="hint" id="settingsHint">Everything the app remembers is stored on this device only - the volume, speed, theme, language, queue modes, the sleep timer and saver choices, and also your lists, what you watched recently, your watch stats and where you stopped.</p>
<script src="app-1.0e3ca0b5d8.js"></script>
app-1.0e3ca0b5d8.js 0e3ca0b5d8
| [w16.md](lane-notes/w16.md) | 79 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

BASEFILE_7 = "rounds/NUMBERS.md 7825d32ad991d69fd688d467b388b8ea2ee0d426aaaac6b0090cabc16a69540e"
WHOLEFILE_7 = "rounds/NUMBERS.md 7825d32ad991d69fd688d467b388b8ea2ee0d426aaaac6b0090cabc16a69540e 7825d32ad991d69fd688d467b388b8ea2ee0d426aaaac6b0090cabc16a69540e"

BASEFILE_8 = "package.json 690ca4a04b924479dec0c6d8dabcf8e43272ebc6eaa922d0e44258cab26ab01c"
WHOLEFILE_8 = "package.json 690ca4a04b924479dec0c6d8dabcf8e43272ebc6eaa922d0e44258cab26ab01c c0e16a8ae1df57c5358f4a3f1fa846f5116913d070df0d2e76595954d48b13a6"

REMOVED_BY_LANDING = r"""
  "version": "73.4.0",
"""
