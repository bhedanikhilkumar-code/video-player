# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 5b0b9e586d18a55d068a45c1f705eaf0fde1006c0ffaa0d65901d9f341a0137b 82ad4ad29ebadea2475e74bc2c72f3864a29ac93f72539307af757ae8a693b83"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.e420c1c450.js absent 173e16d12ffe3d0a6798f8a51595dca6f757e07e0ab4778abba665c0083d371c"
WHOLEFILE_2 = "scripts/bundles.manifest a759840565798e8e2a14f6683258e3504c43e1f12668e06b0db81e7f3ca47a33 bd1576bf9b06573049517ef322d53d7ae1827fe252b808723be8a3b5e72b678a"
WHOLEFILE_3 = "tests/round14609-a-wrong-shaped-offline-links-restore-points-and-palette-pins-store-is-copied-and-reported.browser.cjs absent d6caf7a72536908da8665662f9ec4834402b1da7e2bb3a9244601c39871216cd"
BASEFILE_4 = "docs/lane-notes/w16.md 1f943e73709e9c2f57abe1f21d89d7c446c98e76118836e10c861a87045c2197"
HUNKS_4 = "docs/lane-notes/w16.md 1 2129"
WHOLEFILE_5 = "docs/lane-notes.md 13fa8bfdd109f7517fd0a1b36e0c2a28e45137bed07856b3afb1311d2ccd4d36 8c92b066d5be907640a4a1c4eec44536787a80f776ff42e27e4a5420d0bf1b24"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md 0ac6d1fbf135f629c724c8c0c2a17636a53923e3a9b1290ac919ae93657247ad"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 09d2210cb..330167e24 100644
--- a/index.html
+++ b/index.html
@@ -5258,7 +5258,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.a537c9c458.js"></script>
+<script src="app-1.e420c1c450.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index fef4c9b01..e4cdae3dd 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1966,3 +1966,22 @@ corrupt-store registry.
 The guard names all three stores: for each one the exact bytes are copied, the rest of the device storage is untouched
 and the app starts from a map of its own. It also holds that an array is damage, that a healthy store is still read with
 no copy and no notice, and that the notice is not repeated on the next load.
+
+## The offline links, the restore points and the palette picks of the wrong shape are copied and reported at boot
+
+Twelve stores have this rule already (library 14370, settings 14409, player controls 14434, chapters 14477,
+tags/search-history/saved-searches 14510, plan/review/today 14576, channel-map/scratch/control-use 14595,
+focus/flip/key-map 14603); these three had the same gap. Measured with the page at 390x844: with `vp-offline-links.v1`,
+`vp-restorepoints.v1` or `vp-pal-pins.v1` set to `"just a string"` - or to `[1,2,3]` - the app booted with the links
+saved while offline, the restore points and the palette picks gone, wrote no console error, and said nothing. A store
+that does not parse at all behaves better: copy under `vp-corrupt-<key>`, one sentence, an empty map.
+
+The boot scan that walks every `vp-` store treated only JSON that fails to parse as damage, so a value that parses to a
+string or an array sailed through and was read as "nothing saved yet". It now treats those three stores as damage when
+they are not a plain object, and sends them down the path that already exists: copy the raw bytes under
+`vp-corrupt-<key>`, drop the key, carry on with an empty map, and let `announce9388` build the one sentence from the
+corrupt-store registry.
+
+The guard names all three stores: for each one the exact bytes are copied, the rest of the device storage is untouched
+and the app starts from a map of its own. It also holds that an array is damage, that a healthy store is still read with
+no copy and no notice, and that the notice is not repeated on the next load.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index c8eb9766e..3f4bb7ac4 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -43,7 +43,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 64 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 106 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 107 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 15 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuZTQyMGMxYzQ1MC5qcyBlNDIwYzFjNDUwCmFwcC0yLjM5OTgyOGJkN2UuanMgMzk5ODI4YmQ3ZQphcHAtMy5jZWVkYmI2NzA4LmpzIGNlZWRiYjY3MDgKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhlIHNhbWUgZ2FwIGluIHRocmVlIG1vcmUgc3RvcmVzOiB2cC1vZmZsaW5lLWxpbmtzLnYxICh0aGUgbGlua3Mgc2F2ZWQgd2hpbGUgb2ZmbGluZSksIHZwLXJlc3RvcmVwb2ludHMudjEgKHRoZQovLyByZXN0b3JlIHBvaW50cykgYW5kIHZwLXBhbC1waW5zLnYxICh0aGUgcGFsZXR0ZSBwaWNrcykgZWFjaCBwYXJzZSBhcyBKU09OIGJ1dCBhcmUgcmVhZCBhcyAibm90aGluZyBzYXZlZCB5ZXQiIHdoZW4KLy8gdGhleSBob2xkIGFueXRoaW5nIGJ1dCBhIHBsYWluIG9iamVjdCAtIHRoZSBzYXZlZCBsaW5rcywgcmVzdG9yZSBwb2ludHMgYW5kIHBhbGV0dGUgcGlja3MgdmFuaXNoZWQgZnJvbSB0aGUgYXBwIHdpdGgKLy8gbm8gd29yZCAtIHdoaWxlIGEgc3RvcmUgdGhhdCBkb2VzIG5vdCBwYXJzZSBhdCBhbGwga2VwdCBhIGNvcHkgYW5kIHNhaWQgc28uIFRoZSBib290IHNjYW4gbm93IHRyZWF0cyB0aG9zZSB0aHJlZSBhcyBkYW1hZ2UgdG9vOiBieXRlcyBjb3BpZWQKLy8gdW5kZXIgdnAtY29ycnVwdC08a2V5Piwga2V5IGRyb3BwZWQsIGFuIGVtcHR5IG1hcCBpbiBpdHMgcGxhY2UsIGFuZCB0aGUgb25lIHNlbnRlbmNlIGZyb20gdGhlIGNvcnJ1cHQtc3RvcmUKLy8gcmVnaXN0cnkuIFRoZSBndWFyZCBob2xkcyB0aGUgZHVyYWJsZSBmYWN0cywgbm90IHRoZSBzZW50ZW5jZSdzIHRpbWluZy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBhd2FpdCBwLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAzOTAsIGhlaWdodDogODQ0IH0pOwogIGNvbnN0IEtFWVMgPSBbJ3ZwLW9mZmxpbmUtbGlua3MudjEnLCAndnAtcmVzdG9yZXBvaW50cy52MScsICd2cC1wYWwtcGlucy52MSddOwogIGNvbnN0IGJvb3RXaXRoID0gYXN5bmMgKGtleSwgcmF3KSA9PiB7CiAgICBhd2FpdCBwLmV2YWx1YXRlKChbaywgdl0pID0+IHsKICAgICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcm9iZS1zZW50aW5lbCcsICdrZWVwJyk7CiAgICAgIGlmICh2ICE9PSBudWxsKSBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShrLCB2KTsKICAgIH0sIFtrZXksIHJhd10pOwogICAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDIwMDAwIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICAgIHJldHVybiBwLmV2YWx1YXRlKChrKSA9PiAoewogICAgICBjb3B5OiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtY29ycnVwdC0nICsgayksCiAgICAgIHNlbnRpbmVsOiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtcHJvYmUtc2VudGluZWwnKSwKICAgICAgdG9hc3Q6IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpIHx8IHt9KS50ZXh0Q29udGVudCA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykudGV4dENvbnRlbnQucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpLnNsaWNlKDAsIDkwKSA6ICcnLAogICAgfSksIGtleSk7CiAgfTsKICBjb25zdCBzaGFwZU9rID0gKGspID0+IHAuZXZhbHVhdGUoKGtleSkgPT4gewogICAgY29uc3QgcmF3ID0gbG9jYWxTdG9yYWdlLmdldEl0ZW0oa2V5KTsKICAgIGlmIChyYXcgPT09IG51bGwpIHJldHVybiB0cnVlOwogICAgdHJ5IHsgY29uc3QgdiA9IEpTT04ucGFyc2UocmF3KTsgcmV0dXJuICEhdiAmJiB0eXBlb2YgdiA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkodik7IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIGZhbHNlOyB9CiAgfSwgayk7CgogIGF3YWl0IGJvb3QoKTsKCiAgLy8gMS4gQSBzdHJpbmcgd2hlcmUgZWFjaCBvZiB0aGUgdGhyZWUgbWFwcyBzaG91bGQgYmUuCiAgZm9yIChjb25zdCBrIG9mIEtFWVMpIHsKICAgIGNvbnN0IHIgPSBhd2FpdCBib290V2l0aChrLCAnImp1c3QgYSBzdHJpbmciJyk7CiAgICBhc3NlcnQuZXF1YWwoci5jb3B5LCAnImp1c3QgYSBzdHJpbmciJywgJ3RoZSB1bnJlYWRhYmxlIGJ5dGVzIG9mICcgKyBrICsgJyBhcmUga2VwdCB1bmRlciB2cC1jb3JydXB0LScgKyBrICsgJywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShyLmNvcHkpKTsKICAgIGFzc2VydC5lcXVhbChyLnNlbnRpbmVsLCAna2VlcCcsICd0aGUgcmVzdCBvZiB0aGUgZGV2aWNlIHN0b3JhZ2UgaXMgdW50b3VjaGVkIGZvciAnICsgayk7CiAgICBhc3NlcnQub2soYXdhaXQgc2hhcGVPayhrKSwgJ3RoZSBhcHAgc3RhcnRzIGZyb20gYSBtYXAgb2YgaXRzIG93biBmb3IgJyArIGsgKyAnIHJhdGhlciB0aGFuIHRoZSB1bnJlYWRhYmxlIHZhbHVlJyk7CiAgfQoKICAvLyAyLiBBbiBhcnJheSBpcyBub3QgYSBtYXAgZWl0aGVyIC0gb25lIG9mIHRoZSB0aHJlZSwgdG8gaG9sZCB0aGUgcnVsZSByYXRoZXIgdGhhbiB0aGUgY291bnQuCiAgY29uc3QgYXNBcnJheSA9IGF3YWl0IGJvb3RXaXRoKCd2cC1vZmZsaW5lLWxpbmtzLnYxJywgJ1sxLDIsM10nKTsKICBhc3NlcnQuZXF1YWwoYXNBcnJheS5jb3B5LCAnWzEsMiwzXScsICdhbiBhcnJheSBvZiBvZmZsaW5lIGxpbmtzIGlzIGtlcHQgYXMgZGFtYWdlIHRvbywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhc0FycmF5LmNvcHkpKTsKCiAgLy8gMy4gQSBoZWFsdGh5IHN0b3JlIGlzIHN0aWxsIHJlYWQsIGlzIG5vdCBjb3BpZWQsIGFuZCByYWlzZXMgbm8gbm90aWNlLgogIGNvbnN0IGdvb2QgPSBhd2FpdCBib290V2l0aCgndnAtb2ZmbGluZS1saW5rcy52MScsIEpTT04uc3RyaW5naWZ5KHsgJ3Byb2JlLm1wNCc6ICdodHRwczovL2V4YW1wbGUuaW52YWxpZC94JyB9KSk7CiAgYXNzZXJ0LmVxdWFsKGdvb2QuY29weSwgbnVsbCwgJ2EgcmVhZGFibGUgc3RvcmUgaXMgbm90IGNvcGllZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShnb29kLmNvcHkpKTsKICBhc3NlcnQub2soIS9yZWNvdmVyZWQvaS50ZXN0KGdvb2QudG9hc3QpLCAnYW5kIHJhaXNlcyBubyBub3RpY2UsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoZ29vZC50b2FzdCkpOwoKICAvLyA0LiBUaGUgbm90aWNlIGlzIGEgb25lLW9mZiwgbm90IGEgbGluZSBvbiBldmVyeSBsb2FkLgogIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICBjb25zdCBhZ2FpbiA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykgfHwge30pLnRleHRDb250ZW50IHx8ICcnKTsKICBhc3NlcnQub2soIS9yZWNvdmVyZWQvaS50ZXN0KGFnYWluKSwgJ3RoZSBub3RpY2UgaXMgc2FpZCBvbmNlLCBub3Qgb24gZXZlcnkgbG9hZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhZ2Fpbi5zbGljZSgwLCA2MCkpKTsKCiAgY29uc29sZS5sb2coJ1BBU1MgYSB3cm9uZy1zaGFwZWQgb2ZmbGluZS1saW5rcywgcmVzdG9yZS1wb2ludHMgb3IgcGFsZXR0ZS1waW5zIHN0b3JlIGlzIGNvcGllZCBhbmQgZHJvcHBlZDsgYSBoZWFsdGh5IG9uZSBpcyBsZWZ0IGFsb25lJyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14609-a-wrong-shaped-offline-links-restore-points-and-palette-pins-store-is-copied-and-reported.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14609-a-wrong-shaped-offline-links-restore-points-and-palette-pins-store-is-copied-and-reported.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.a537c9c458.js"></script>
app-1.a537c9c458.js a537c9c458
| [w16.md](lane-notes/w16.md) | 106 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.a537c9c458.js 5a40ed00805b1ef81ae72e2fafb67f402f00c54213a174a2649bf9b3daa63507 absent"
