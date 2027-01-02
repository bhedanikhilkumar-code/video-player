# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 2559bd4bab28217e90cb66dc148555531a839e46d7ebc89f6e12dbc610f73080 574275a815be729cf7281239f996dec4adf3ce061013d06b11e6663e21021fde"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.b1ce738ea2.js absent 27f668c5999e15e374162f0277ab392da66e4c0186aa2db226f0d82d9c7a7b7f"
WHOLEFILE_2 = "scripts/bundles.manifest b03de9ba0efaaf8ec8bea5ee7724dee157caa55ae6b8941a9d23aa045ae00d18 71a66a77461adaa1cf58db84efb9673332f5b5811d152c7b7a5744ae8d5ce7d7"
WHOLEFILE_3 = "tests/round14661-a-wrong-shaped-old-subtitle-offsets-written-srt-and-lock-state-store-is-copied-and-reported.browser.cjs absent c21b8226093bbfc4773a5c7b0c8137bbc7e5592c13249a54f68c15929d6f0ea8"
BASEFILE_4 = "docs/lane-notes/w16.md c28a76b96809bb15cf581922741d2f788f52f58a98c73d590f86c3de0f641234"
HUNKS_4 = "docs/lane-notes/w16.md 1 1966"
WHOLEFILE_5 = "docs/lane-notes.md 6aaa0a63f2c4490dacd5fe7ed8c86446dd4c38fc22c4e2fd73cd3533b4e5494a 7a2e75a306de8bb50cf371b1f4810a6253b821f1e94466f8c335054efe7d4101"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md e8cdc73fdf6600cea28bf347fcf62c274760fe62a7ac0a718b5649c794a90fb5"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index a823cabb7..c815e823e 100644
--- a/index.html
+++ b/index.html
@@ -5258,7 +5258,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.aef322ec6a.js"></script>
+<script src="app-1.b1ce738ea2.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index bd186cd4f..13461b983 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -2022,3 +2022,21 @@ corrupt-store registry.
 The guard names all three stores: for each one the exact bytes are copied, the rest of the device storage is untouched
 and the app starts from a map of its own. It also holds that an array is damage, that a healthy store is still read with
 no copy and no notice, and that the notice is not repeated on the next load.
+
+## The older subtitle offsets, the written .srt files and the lock state of the wrong shape are copied and reported at boot
+
+Twenty-one stores have this rule already (14370 through 14645); these three had the same gap. Measured with the page at
+390x844: with `vp-suboff314.v1`, `vp-srtwritten.v1` or `vp-lock288.v1` set to `"just a string"` - or to `[1,2,3]` - the app
+booted with the older subtitle offsets, the record of the .srt files it wrote and the lock state gone, wrote no console
+error, and said nothing. A store that does not parse at all behaves better: copy under `vp-corrupt-<key>`, one sentence,
+an empty map.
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
index e57ef2702..fff53c403 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -43,7 +43,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 64 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 109 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 110 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 20 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuYjFjZTczOGVhMi5qcyBiMWNlNzM4ZWEyCmFwcC0yLjM5OTgyOGJkN2UuanMgMzk5ODI4YmQ3ZQphcHAtMy43YWRjMDMzOThiLmpzIDdhZGMwMzM5OGIKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhlIHNhbWUgZ2FwIGluIHRocmVlIG1vcmUgc3RvcmVzOiB2cC1zdWJvZmYzMTQudjEgKHRoZSBvbGRlciBzdWJ0aXRsZSBvZmZzZXRzKSwgdnAtc3J0d3JpdHRlbi52MSAodGhlIC5zcnQgZmlsZXMgdGhlCi8vIGFwcCB3cm90ZSkgYW5kIHZwLWxvY2syODgudjEgKHRoZSBsb2NrIHN0YXRlKSBlYWNoIHBhcnNlIGFzIEpTT04gYnV0IGFyZSByZWFkIGFzICJub3RoaW5nIHNhdmVkIHlldCIgd2hlbiB0aGV5IGhvbGQKLy8gYW55dGhpbmcgYnV0IGEgcGxhaW4gb2JqZWN0IC0gdGhlIG9sZGVyIG9mZnNldHMsIHRoZSByZWNvcmQgb2Ygd3JpdHRlbiAuc3J0IGZpbGVzIGFuZCB0aGUgbG9jayBzdGF0ZSB2YW5pc2hlZCBmcm9tIHRoZQovLyBhcHAgd2l0aCBubyB3b3JkIC0gd2hpbGUgYSBzdG9yZSB0aGF0IGRvZXMgbm90IHBhcnNlIGF0IGFsbCBrZXB0IGEgY29weSBhbmQgc2FpZCBzby4gVGhlIGJvb3Qgc2NhbiBub3cgdHJlYXRzIHRob3NlIHRocmVlIGFzIGRhbWFnZSB0b286IGJ5dGVzIGNvcGllZAovLyB1bmRlciB2cC1jb3JydXB0LTxrZXk+LCBrZXkgZHJvcHBlZCwgYW4gZW1wdHkgbWFwIGluIGl0cyBwbGFjZSwgYW5kIHRoZSBvbmUgc2VudGVuY2UgZnJvbSB0aGUgY29ycnVwdC1zdG9yZQovLyByZWdpc3RyeS4gVGhlIGd1YXJkIGhvbGRzIHRoZSBkdXJhYmxlIGZhY3RzLCBub3QgdGhlIHNlbnRlbmNlJ3MgdGltaW5nLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgY29uc3QgS0VZUyA9IFsndnAtc3Vib2ZmMzE0LnYxJywgJ3ZwLXNydHdyaXR0ZW4udjEnLCAndnAtbG9jazI4OC52MSddOwogIGNvbnN0IGJvb3RXaXRoID0gYXN5bmMgKGtleSwgcmF3KSA9PiB7CiAgICBhd2FpdCBwLmV2YWx1YXRlKChbaywgdl0pID0+IHsKICAgICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcm9iZS1zZW50aW5lbCcsICdrZWVwJyk7CiAgICAgIGlmICh2ICE9PSBudWxsKSBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShrLCB2KTsKICAgIH0sIFtrZXksIHJhd10pOwogICAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDIwMDAwIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICAgIHJldHVybiBwLmV2YWx1YXRlKChrKSA9PiAoewogICAgICBjb3B5OiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtY29ycnVwdC0nICsgayksCiAgICAgIHNlbnRpbmVsOiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtcHJvYmUtc2VudGluZWwnKSwKICAgICAgdG9hc3Q6IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpIHx8IHt9KS50ZXh0Q29udGVudCA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykudGV4dENvbnRlbnQucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpLnNsaWNlKDAsIDkwKSA6ICcnLAogICAgfSksIGtleSk7CiAgfTsKICBjb25zdCBzaGFwZU9rID0gKGspID0+IHAuZXZhbHVhdGUoKGtleSkgPT4gewogICAgY29uc3QgcmF3ID0gbG9jYWxTdG9yYWdlLmdldEl0ZW0oa2V5KTsKICAgIGlmIChyYXcgPT09IG51bGwpIHJldHVybiB0cnVlOwogICAgdHJ5IHsgY29uc3QgdiA9IEpTT04ucGFyc2UocmF3KTsgcmV0dXJuICEhdiAmJiB0eXBlb2YgdiA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkodik7IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIGZhbHNlOyB9CiAgfSwgayk7CgogIGF3YWl0IGJvb3QoKTsKCiAgLy8gMS4gQSBzdHJpbmcgd2hlcmUgZWFjaCBvZiB0aGUgdGhyZWUgbWFwcyBzaG91bGQgYmUuCiAgZm9yIChjb25zdCBrIG9mIEtFWVMpIHsKICAgIGNvbnN0IHIgPSBhd2FpdCBib290V2l0aChrLCAnImp1c3QgYSBzdHJpbmciJyk7CiAgICBhc3NlcnQuZXF1YWwoci5jb3B5LCAnImp1c3QgYSBzdHJpbmciJywgJ3RoZSB1bnJlYWRhYmxlIGJ5dGVzIG9mICcgKyBrICsgJyBhcmUga2VwdCB1bmRlciB2cC1jb3JydXB0LScgKyBrICsgJywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShyLmNvcHkpKTsKICAgIGFzc2VydC5lcXVhbChyLnNlbnRpbmVsLCAna2VlcCcsICd0aGUgcmVzdCBvZiB0aGUgZGV2aWNlIHN0b3JhZ2UgaXMgdW50b3VjaGVkIGZvciAnICsgayk7CiAgICBhc3NlcnQub2soYXdhaXQgc2hhcGVPayhrKSwgJ3RoZSBhcHAgc3RhcnRzIGZyb20gYSBtYXAgb2YgaXRzIG93biBmb3IgJyArIGsgKyAnIHJhdGhlciB0aGFuIHRoZSB1bnJlYWRhYmxlIHZhbHVlJyk7CiAgfQoKICAvLyAyLiBBbiBhcnJheSBpcyBub3QgYSBtYXAgZWl0aGVyIC0gb25lIG9mIHRoZSB0aHJlZSwgdG8gaG9sZCB0aGUgcnVsZSByYXRoZXIgdGhhbiB0aGUgY291bnQuCiAgY29uc3QgYXNBcnJheSA9IGF3YWl0IGJvb3RXaXRoKCd2cC1zdWJvZmYzMTQudjEnLCAnWzEsMiwzXScpOwogIGFzc2VydC5lcXVhbChhc0FycmF5LmNvcHksICdbMSwyLDNdJywgJ2FuIGFycmF5IG9mIHN1YnRpdGxlIG9mZnNldHMgaXMga2VwdCBhcyBkYW1hZ2UgdG9vLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFzQXJyYXkuY29weSkpOwoKICAvLyAzLiBBIGhlYWx0aHkgc3RvcmUgaXMgc3RpbGwgcmVhZCwgaXMgbm90IGNvcGllZCwgYW5kIHJhaXNlcyBubyBub3RpY2UuCiAgY29uc3QgZ29vZCA9IGF3YWl0IGJvb3RXaXRoKCd2cC1zdWJvZmYzMTQudjEnLCBKU09OLnN0cmluZ2lmeSh7ICdwcm9iZS5tcDQnOiAwLjUgfSkpOwogIGFzc2VydC5lcXVhbChnb29kLmNvcHksIG51bGwsICdhIHJlYWRhYmxlIHN0b3JlIGlzIG5vdCBjb3BpZWQsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoZ29vZC5jb3B5KSk7CiAgYXNzZXJ0Lm9rKCEvcmVjb3ZlcmVkL2kudGVzdChnb29kLnRvYXN0KSwgJ2FuZCByYWlzZXMgbm8gbm90aWNlLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGdvb2QudG9hc3QpKTsKCiAgLy8gNC4gVGhlIG5vdGljZSBpcyBhIG9uZS1vZmYsIG5vdCBhIGxpbmUgb24gZXZlcnkgbG9hZC4KICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDIwMDAwIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTUwMCk7CiAgY29uc3QgYWdhaW4gPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpIHx8IHt9KS50ZXh0Q29udGVudCB8fCAnJyk7CiAgYXNzZXJ0Lm9rKCEvcmVjb3ZlcmVkL2kudGVzdChhZ2FpbiksICd0aGUgbm90aWNlIGlzIHNhaWQgb25jZSwgbm90IG9uIGV2ZXJ5IGxvYWQsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoYWdhaW4uc2xpY2UoMCwgNjApKSk7CgogIGNvbnNvbGUubG9nKCdQQVNTIGEgd3Jvbmctc2hhcGVkIG9sZC1zdWJ0aXRsZS1vZmZzZXQsIHdyaXR0ZW4tc3J0IG9yIGxvY2stc3RhdGUgc3RvcmUgaXMgY29waWVkIGFuZCBkcm9wcGVkOyBhIGhlYWx0aHkgb25lIGlzIGxlZnQgYWxvbmUnKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14661-a-wrong-shaped-old-subtitle-offsets-written-srt-and-lock-state-store-is-copied-and-reported.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14661-a-wrong-shaped-old-subtitle-offsets-written-srt-and-lock-state-store-is-copied-and-reported.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.aef322ec6a.js"></script>
app-1.aef322ec6a.js aef322ec6a
| [w16.md](lane-notes/w16.md) | 109 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.aef322ec6a.js c847a2e7d56aa217a019407b882b37e740f40158a2292983f63eec9aef95f78d absent"
