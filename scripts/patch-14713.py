# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 440b76db736d019b662b4360950c752398b57a085698096df215cf5a711eb8a1 c586539520f36a57defd03fd283cb9040739349da6f926d46e23936640e4be14"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.f30318b9e1.js absent 35efe362646a2b300338b625de7bb4fa5d1017ac0bd1ef3f01fbaf246536cfd2"
WHOLEFILE_2 = "scripts/bundles.manifest e8dd30c14c0254908234d275d7c4e89311cdf435c992269a29bafe78d93709e8 57116bfcda907bd0fabfb7dc7817065bc6d8e84587c1f9e94de1e10f2a42b740"
WHOLEFILE_3 = "tests/round14713-a-wrong-shaped-activity-goal-cheer-and-reminder-report-store-is-copied-and-reported.browser.cjs absent b9f129bd90e66d2ba39dd45313eed5e25f133dc82dcaf285bd1b80983216d613"
BASEFILE_4 = "docs/lane-notes/w16.md 7fa6c59af404e86608f5758d14e70baec759fb30e5079bef867c7d7250b0816a"
HUNKS_4 = "docs/lane-notes/w16.md 1 2256"
WHOLEFILE_5 = "docs/lane-notes.md e5d2b8ea9c01c99999d2400b3948a0aac648720802abe6c3e4199af8eb7c324e 53bebd0a8077616890d07ae7d7e8f1027f3f3c08ba27df348f9d507cd0f5546e"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md d42dda9cb811eab723995d7dedae5839ab214ee5ad079e1e5d2c83947aece85a"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index bd206506f..3f4722503 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.49d4bd7849.js"></script>
+<script src="app-1.f30318b9e1.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index ca6de4bad..ed79cd909 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -2068,3 +2068,24 @@ the card, in all three builders (the toast, the boot note and the card line), wi
 
 The guard boots from a damaged store and reads the notice: it must name the storage card's way back and must no longer
 send the person to a backup. Proven red on the base, where the sentence says "Import a backup to bring it back.".
+
+## The activity log, the goal celebration and the reminder report of the wrong shape are copied and reported at boot
+
+Twenty-four stores have this rule already (14370 through 14661), and the activity log has it in its own loader (round
+9436). The reminder report and the goal celebration had none, and the boot scan now covers all three in one pass before
+any of them is read. Measured with the page at 390x844: with `vp-activity.v1` set to `{"probe.mp4":1}`,
+`vp-remind517.v1` to `{"rows":[]}` or `vp-goal-cheer.v1` to `{"cheered":"2026-12-27"}` the
+app booted with the activity log, the goal celebration and the reminder report gone, wrote no console error, and said
+nothing. A store that does not parse at all behaves better: copy under `vp-corrupt-<key>`, one sentence, the store's
+own default.
+
+The boot scan that walks every `vp-` store treated only JSON that fails to parse as damage, so a value that parsed to the
+wrong shape sailed through and was read as "nothing saved yet". The three stores have two shapes between them - the
+activity log and the reminder report hold a JSON array, the goal celebration holds a raw key string - and the scan now
+treats a value of any other shape as damage: copy the raw bytes under `vp-corrupt-<key>`, drop the key, carry on with
+the store's own default, and let `announce9388` build the one sentence from the corrupt-store registry - the sentence
+that now names the storage card's way back.
+
+The guard names all three stores: for each one the exact bytes are copied, the rest of the device storage is untouched
+and the app starts from its own default. It also holds that each store's healthy shape is still read with no copy and no
+notice, and that the notice is not repeated on the next load.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index be9e1dc38..6811250b1 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -43,7 +43,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 64 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 112 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 113 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 24 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuZjMwMzE4YjllMS5qcyBmMzAzMThiOWUxCmFwcC0yLjJmNmM3NTBiNzYuanMgMmY2Yzc1MGI3NgphcHAtMy40Y2E3ZjM1N2QyLmpzIDRjYTdmMzU3ZDIKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhlIHNhbWUgZ2FwIGluIHRocmVlIG1vcmUgc3RvcmVzLCBlYWNoIHdpdGggYSBzaGFwZSBvZiBpdHMgb3duOiB2cC1hY3Rpdml0eS52MSAodGhlIGFjdGl2aXR5IGxvZykgYW5kCi8vIHZwLXJlbWluZDUxNy52MSAodGhlIHJlbWluZGVyIHJlcG9ydCkgaG9sZCBhIEpTT04gYXJyYXksIGFuZCB2cC1nb2FsLWNoZWVyLnYxICh0aGUgZ29hbCBjZWxlYnJhdGlvbikgaG9sZHMgYSByYXcga2V5Ci8vIHN0cmluZy4gQSB2YWx1ZSBvZiBhbnkgb3RoZXIgc2hhcGUgd2FzIHJlYWQgYXMgIm5vdGhpbmcgc2F2ZWQgeWV0IiAtIHRoZSBsb2csIHRoZSBjZWxlYnJhdGlvbiBhbmQgdGhlIHJlcG9ydCBnb25lCi8vIGZyb20gdGhlIGFwcCB3aXRoIG5vIHdvcmQgLSB3aGlsZSBhIHN0b3JlIHRoYXQgZG9lcyBub3QgcGFyc2UgYXQgYWxsIGtlcHQgYSBjb3B5IGFuZCBzYWlkIHNvLiBUaGUgYm9vdCBzY2FuIG5vdwovLyB0cmVhdHMgdGhvc2UgdGhyZWUgYXMgZGFtYWdlIHRvbzogYnl0ZXMgY29waWVkIHVuZGVyIHZwLWNvcnJ1cHQtPGtleT4sIGtleSBkcm9wcGVkLCB0aGUgc3RvcmUncyBvd24gZGVmYXVsdCBpbiBpdHMKLy8gcGxhY2UsIGFuZCB0aGUgb25lIHNlbnRlbmNlIGZyb20gdGhlIGNvcnJ1cHQtc3RvcmUgcmVnaXN0cnkuIFRoZSBndWFyZCBob2xkcyB0aGUgZHVyYWJsZSBmYWN0cywgbm90IHRoZSBzZW50ZW5jZSdzCi8vIHRpbWluZy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBhd2FpdCBwLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAzOTAsIGhlaWdodDogODQ0IH0pOwogIGNvbnN0IGJvb3RXaXRoID0gYXN5bmMgKGtleSwgcmF3KSA9PiB7CiAgICBhd2FpdCBwLmV2YWx1YXRlKChbaywgdl0pID0+IHsKICAgICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcm9iZS1zZW50aW5lbCcsICdrZWVwJyk7CiAgICAgIGlmICh2ICE9PSBudWxsKSBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShrLCB2KTsKICAgIH0sIFtrZXksIHJhd10pOwogICAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDIwMDAwIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICAgIHJldHVybiBwLmV2YWx1YXRlKChrKSA9PiAoewogICAgICBjb3B5OiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtY29ycnVwdC0nICsgayksCiAgICAgIHNlbnRpbmVsOiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtcHJvYmUtc2VudGluZWwnKSwKICAgICAgdG9hc3Q6IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpIHx8IHt9KS50ZXh0Q29udGVudCA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykudGV4dENvbnRlbnQucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpLnNsaWNlKDAsIDkwKSA6ICcnLAogICAgfSksIGtleSk7CiAgfTsKICBjb25zdCBzaGFwZU9rID0gKGspID0+IHAuZXZhbHVhdGUoKGtleSkgPT4gewogICAgY29uc3QgcmF3ID0gbG9jYWxTdG9yYWdlLmdldEl0ZW0oa2V5KTsKICAgIGlmIChyYXcgPT09IG51bGwpIHJldHVybiB0cnVlOwogICAgaWYgKGtleSA9PT0gJ3ZwLWdvYWwtY2hlZXIudjEnKSByZXR1cm4gcmF3LmluZGV4T2YoJzonKSA+IDA7CiAgICB0cnkgeyByZXR1cm4gQXJyYXkuaXNBcnJheShKU09OLnBhcnNlKHJhdykpOyB9IGNhdGNoIChlKSB7IHJldHVybiBmYWxzZTsgfQogIH0sIGspOwoKICBhd2FpdCBib290KCk7CgogIC8vIDEuIFRoZSB3cm9uZyBzaGFwZSBpbiBlYWNoIG9mIHRoZSB0aHJlZTogYW4gb2JqZWN0IHdoZXJlIGFuIGFycmF5IGJlbG9uZ3MsIGFuIG9iamVjdCB3aGVyZSB0aGUgcmF3IGtleSBzdHJpbmcgYmVsb25ncy4KICBjb25zdCBXUk9ORyA9IHsKICAgICd2cC1hY3Rpdml0eS52MSc6ICd7InByb2JlLm1wNCI6MX0nLAogICAgJ3ZwLXJlbWluZDUxNy52MSc6ICd7InJvd3MiOltdfScsCiAgICAndnAtZ29hbC1jaGVlci52MSc6ICd7ImNoZWVyZWQiOiIyMDI2LTEyLTI3In0nLAogIH07CiAgZm9yIChjb25zdCBrIG9mIE9iamVjdC5rZXlzKFdST05HKSkgewogICAgY29uc3QgciA9IGF3YWl0IGJvb3RXaXRoKGssIFdST05HW2tdKTsKICAgIGFzc2VydC5lcXVhbChyLmNvcHksIFdST05HW2tdLCAndGhlIHVucmVhZGFibGUgYnl0ZXMgb2YgJyArIGsgKyAnIGFyZSBrZXB0IHVuZGVyIHZwLWNvcnJ1cHQtJyArIGsgKyAnLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHIuY29weSkpOwogICAgYXNzZXJ0LmVxdWFsKHIuc2VudGluZWwsICdrZWVwJywgJ3RoZSByZXN0IG9mIHRoZSBkZXZpY2Ugc3RvcmFnZSBpcyB1bnRvdWNoZWQgZm9yICcgKyBrKTsKICAgIGFzc2VydC5vayhhd2FpdCBzaGFwZU9rKGspLCAndGhlIGFwcCBzdGFydHMgZnJvbSBpdHMgb3duIGRlZmF1bHQgZm9yICcgKyBrICsgJyByYXRoZXIgdGhhbiB0aGUgdW5yZWFkYWJsZSB2YWx1ZScpOwogIH0KCiAgLy8gMi4gRWFjaCBzdG9yZSdzIG93biBoZWFsdGh5IHNoYXBlIGlzIHJlYWQgYXMgaXQgYWx3YXlzIHdhczogYW4gYXJyYXkgb2Ygcm93cywgYW4gZW1wdHkgYXJyYXksIGEgcmF3IGtleSBzdHJpbmcuCiAgY29uc3QgSEVBTFRIWSA9IHsKICAgICd2cC1hY3Rpdml0eS52MSc6ICdbeyJpZCI6MX1dJywKICAgICd2cC1yZW1pbmQ1MTcudjEnOiAnW10nLAogICAgJ3ZwLWdvYWwtY2hlZXIudjEnOiAnMjAyNi0xMi0yNzpnb2FsJywKICB9OwogIGZvciAoY29uc3QgayBvZiBPYmplY3Qua2V5cyhIRUFMVEhZKSkgewogICAgY29uc3QgciA9IGF3YWl0IGJvb3RXaXRoKGssIEhFQUxUSFlba10pOwogICAgYXNzZXJ0LmVxdWFsKHIuY29weSwgbnVsbCwgJ2EgaGVhbHRoeSAnICsgayArICcgaXMgbm90IGNvcGllZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShyLmNvcHkpKTsKICAgIGFzc2VydC5vayghL3JlY292ZXJlZC9pLnRlc3Qoci50b2FzdCksICdhbmQgcmFpc2VzIG5vIG5vdGljZSBmb3IgJyArIGsgKyAnLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHIudG9hc3QpKTsKICB9CgogIC8vIDMuIFRoZSBub3RpY2UgaXMgYSBvbmUtb2ZmLCBub3QgYSBsaW5lIG9uIGV2ZXJ5IGxvYWQuCiAgYXdhaXQgYm9vdFdpdGgoJ3ZwLXJlbWluZDUxNy52MScsICd7InJvd3MiOltdfScpOwogIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICBjb25zdCBhZ2FpbiA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykgfHwge30pLnRleHRDb250ZW50IHx8ICcnKTsKICBhc3NlcnQub2soIS9yZWNvdmVyZWQvaS50ZXN0KGFnYWluKSwgJ3RoZSBub3RpY2UgaXMgc2FpZCBvbmNlLCBub3Qgb24gZXZlcnkgbG9hZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhZ2Fpbi5zbGljZSgwLCA2MCkpKTsKCiAgY29uc29sZS5sb2coJ1BBU1MgYSB3cm9uZy1zaGFwZWQgYWN0aXZpdHkgbG9nLCBnb2FsIGNlbGVicmF0aW9uIG9yIHJlbWluZGVyIHJlcG9ydCBpcyBjb3BpZWQgYW5kIGRyb3BwZWQ7IGVhY2ggc3RvcmVcJ3MgaGVhbHRoeSBzaGFwZSBpcyBsZWZ0IGFsb25lJyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14713-a-wrong-shaped-activity-goal-cheer-and-reminder-report-store-is-copied-and-reported.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14713-a-wrong-shaped-activity-goal-cheer-and-reminder-report-store-is-copied-and-reported.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.49d4bd7849.js"></script>
app-1.49d4bd7849.js 49d4bd7849
| [w16.md](lane-notes/w16.md) | 112 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.49d4bd7849.js 8aed87cc0e8e6944a28c95b943fdbb43ffaff3285abd441de737cdd8290c594c absent"
