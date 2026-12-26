# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 9240f557e1508deb3f2e580ec4cc41a0640a626faae1389e888039ac20f9ddf9 4627ebddf81a0f57d9dc7bc74bc71ba34ad2e5e4f86fa209b29d28418aa89034"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.02a953a8df.js absent ed399956e130a0ba2229ec1cea0a55d981a23ffa2f4caa7a84d8c7a57aade65d"
WHOLEFILE_2 = "scripts/bundles.manifest 5abc9f0b5c2f4d6430b0c54565190172070d635dbca5e6de01e9601cb5b08d0c d2f7703cb951395b891c302350e7253e0ad6cb2c279519591e6b08505de44905"
WHOLEFILE_3 = "tests/round14370-a-wrong-shaped-library-store-is-copied-and-reported.browser.cjs absent 5f705fd052345f58f1eabdfaec67e977a104dfe599cffe1f6e1f1aea2ed26231"
BASEFILE_4 = "docs/lane-notes/w16.md 317c2aecd9c6b015a56c700bf2c4460461994e50c2b3af495ae94aa71d49f78f"
HUNKS_4 = "docs/lane-notes/w16.md 1 2131"
WHOLEFILE_5 = "docs/lane-notes.md f8bea8f50a831453f0095abee5594c6dfce83d21a295cba255bc43a1c9ae3ef7 8109ed23997a5c5d0652d2fca45caf09fe078e64a1eb9f05958ca6b9c76c28e4"
HUNKS_5 = "docs/lane-notes.md 1 1574"
BASEFILE_6 = "rounds/NUMBERS.md 68b21314c9a2870b19abb6704050f9c145d3b786b1974df4226cd8ba290ac1d7"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 05f48f93d..ff9b78b42 100644
--- a/index.html
+++ b/index.html
@@ -5258,7 +5258,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.14aa991c94.js"></script>
+<script src="app-1.02a953a8df.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 14cff6d79..28df7cff0 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1822,3 +1822,22 @@ returns focus to the chip that opened it on Escape.
 Nothing here was broken. The pin exists because this is the shape a later change breaks quietly: one `tabindex="-1"` on a
 chip, or a dialog that forgets the opener. Giving any visible, enabled control `tabindex="-1"` in the page turns it red and
 names the control.
+
+## A library store of the wrong shape is copied and reported at boot
+
+Measured with the page at 390x844: with `vp-library.v1` set to `"just a string"` - or to `{"queue":"not an array","fav":null}`
+- the app booted, showed an empty queue, favourites and history, wrote no console error, and said nothing at all. The bytes
+were still in the store (nothing overwrote them), but the person had no way to know their saved library had not been read.
+A store that does not parse at all behaves better: it keeps a copy under `vp-corrupt-<key>` and says "Could not read your
+saved Library. Starting fresh. A copy was kept."
+
+The reason was placement, not a missing rule: the library's damage check lived in `saveLibInner()`, so it only ran when the
+next save looked at the store - after the person had already seen an empty library, and only if they saved at all. The check
+now runs on the boot read as well, with the same rule the save path uses: keep the raw bytes under `vp-corrupt-vp-library.v1`
+when they are under 100 KB, say it once through `__vpCorruptNotice9389`, and carry on with an empty map.
+
+The other stores were checked too: a store that does not parse gives its own notice at boot for `vp-prefs.v1`, `vp-lp.v1`,
+`vp-dl-task.v1`, `vp-pal-pins.v1`, `vp-chapters.v1`, `vp-sections.v1`, `vp-grid.v1` and `vp-look.v1`. A store that parses to
+the wrong shape is silent for those keys as well, which is the same gap in each store's own reader - this round fixes the
+library, where the bytes are worth the most, and the rest are follow-ups rather than one shared helper, because each store
+validates its own shape.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 6cbf21697..d11f9a658 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 57 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 98 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 99 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 13 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuMDJhOTUzYThkZi5qcyAwMmE5NTNhOGRmCmFwcC0yLjhhOTRlODA0YjIuanMgOGE5NGU4MDRiMgphcHAtMy5hMzU2MDFlZDE5LmpzIGEzNTYwMWVkMTkKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gQSBzYXZlZCBsaWJyYXJ5IHRoYXQgcGFyc2VzIGFzIEpTT04gYnV0IGlzIHRoZSB3cm9uZyBzaGFwZSB1c2VkIHRvIGJlIHJlYWQgYXMgIm5vdGhpbmcgc2F2ZWQgeWV0IjogdGhlIGFwcCBvcGVuZWQgd2l0aCBhbgovLyBlbXB0eSBxdWV1ZSwgZmF2b3VyaXRlcyBhbmQgaGlzdG9yeSwgYW5kIHNhaWQgbm90aGluZyAtIHdoaWxlIGEgc3RvcmUgdGhhdCBkb2VzIG5vdCBwYXJzZSBhdCBhbGwga2VwdCBhIGNvcHkgYW5kIHRvbGQgdGhlCi8vIHBlcnNvbi4gTWVhc3VyZWQgd2l0aCB2cC1saWJyYXJ5LnYxIHNldCB0byAianVzdCBhIHN0cmluZyI6IGJvb3RzLCBubyB0b2FzdCwgdGhlIHN0b3JlIGxlZnQgYXMgaXQgd2FzLCB0aGUgbGlicmFyeSBlbXB0eS4KLy8gVGhlIGJvb3QgcmVhZCBub3cgYXBwbGllcyB0aGUgc2FtZSBydWxlIHRoZSBzYXZlIHBhdGggYWxyZWFkeSBoYWQ6IGtlZXAgdGhlIGJ5dGVzIHVuZGVyIHZwLWNvcnJ1cHQtPGtleT4sIHNheSBpdCBvbmNlLAovLyBjYXJyeSBvbiB3aXRoIGFuIGVtcHR5IG1hcC4gVGhpcyBndWFyZCBob2xkcyBib3RoIGhhbHZlczogdGhlIGRhbWFnZWQgc2hhcGUgaXMgcmVwb3J0ZWQgYW5kIGNvcGllZCwgYW5kIGEgZ29vZCBzdG9yZSBpcwovLyBzdGlsbCByZWFkIHdpdGhvdXQgYSB3b3JkLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgY29uc3QgYm9vdFdpdGggPSBhc3luYyAobGliUmF3KSA9PiB7CiAgICBhd2FpdCBwLmV2YWx1YXRlKCh2KSA9PiB7CiAgICAgIGxvY2FsU3RvcmFnZS5jbGVhcigpOwogICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJvYmUtc2VudGluZWwnLCAna2VlcCcpOwogICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJlZnMudjEnLCBKU09OLnN0cmluZ2lmeSh7IGxhbmc6ICdlbicsIHRoZW1lOiAnYXV0bycgfSkpOwogICAgICBpZiAodiAhPT0gbnVsbCkgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnLCB2KTsKICAgIH0sIGxpYlJhdyk7CiAgICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgICAvLyBUaGUgYm9vdCByYWlzZXMgaXRzIG93biB0aXBzLCBzbyB0aGUgbGlicmFyeSBub3RpY2UgaGFzIHRvIGJlIHdhaXRlZCBmb3IgcmF0aGVyIHRoYW4gcmVhZCBvbmNlLgogICAgbGV0IHRvYXN0VGV4dCA9ICcnOwogICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxNDsgaSsrKSB7CiAgICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNjAwKTsKICAgICAgdG9hc3RUZXh0ID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGNvbnN0IHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpOyByZXR1cm4gdCA/ICh0LnRleHRDb250ZW50IHx8ICcnKS5yZXBsYWNlKC9ccysvZywgJyAnKS50cmltKCkgOiAnJzsgfSk7CiAgICAgIGlmICgvbGlicmFyL2kudGVzdCh0b2FzdFRleHQpKSBicmVhazsKICAgIH0KICAgIHJldHVybiBwLmV2YWx1YXRlKChzZWVuKSA9PiB7CiAgICAgIGNvbnN0IHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpOwogICAgICByZXR1cm4gewogICAgICAgIHRvYXN0OiAvbGlicmFyL2kudGVzdChzZWVuKSA/IHNlZW4gOiAodCA/ICh0LnRleHRDb250ZW50IHx8ICcnKS5yZXBsYWNlKC9ccysvZywgJyAnKS50cmltKCkgOiAnJyksCiAgICAgICAgY29weTogbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWNvcnJ1cHQtdnAtbGlicmFyeS52MScpLAogICAgICAgIGxpYjogbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnKSwKICAgICAgICBzZW50aW5lbDogbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLXByb2JlLXNlbnRpbmVsJyksCiAgICAgIH07CiAgICB9LCB0b2FzdFRleHQpOwogIH07CgogIGF3YWl0IGJvb3QoKTsKCiAgLy8gMS4gQSBzdHJpbmcgd2hlcmUgdGhlIGxpYnJhcnkgb2JqZWN0IHNob3VsZCBiZS4KICBjb25zdCBhc1N0cmluZyA9IGF3YWl0IGJvb3RXaXRoKCcianVzdCBhIHN0cmluZyInKTsKICBhc3NlcnQub2soL2xpYnJhci9pLnRlc3QoYXNTdHJpbmcudG9hc3QpIHx8IGFzU3RyaW5nLmNvcHkgIT09IG51bGwsCiAgICAnYSBsaWJyYXJ5IHN0b3JlIG9mIHRoZSB3cm9uZyBzaGFwZSBpcyB0cmVhdGVkIGFzIGRhbWFnZSBhdCBib290LCBub3QgcmVhZCBhcyBhbiBlbXB0eSBsaWJyYXJ5IC0gZ290ICcgKyBKU09OLnN0cmluZ2lmeSh7IHRvYXN0OiBhc1N0cmluZy50b2FzdC5zbGljZSgwLCA2MCksIGNvcHk6IGFzU3RyaW5nLmNvcHkgfSkpOwogIGFzc2VydC5lcXVhbChhc1N0cmluZy5jb3B5LCAnImp1c3QgYSBzdHJpbmciJywgJ3RoZSB1bnJlYWRhYmxlIGJ5dGVzIGFyZSBrZXB0IHVuZGVyIHZwLWNvcnJ1cHQtdnAtbGlicmFyeS52MSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhc1N0cmluZy5jb3B5KSk7CiAgYXNzZXJ0LmVxdWFsKGFzU3RyaW5nLnNlbnRpbmVsLCAna2VlcCcsICd0aGUgcmVzdCBvZiB0aGUgZGV2aWNlIHN0b3JhZ2UgaXMgdW50b3VjaGVkJyk7CiAgY29uc3Qgc3RhcnRlZEVtcHR5ID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBsZXQgbGliID0gbnVsbDsKICAgIHRyeSB7IGxpYiA9IEpTT04ucGFyc2UobG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnKSB8fCAnbnVsbCcpOyB9IGNhdGNoIChlKSB7IHJldHVybiBmYWxzZTsgfQogICAgaWYgKCFsaWIpIHJldHVybiB0cnVlOwogICAgcmV0dXJuIFsncXVldWUnLCAnZmF2cycsICdsYXRlcicsICdoaXN0J10uZXZlcnkoKGYpID0+IEFycmF5LmlzQXJyYXkobGliW2ZdKSA/IGxpYltmXS5sZW5ndGggPT09IDAgOiB0cnVlKTsKICB9KTsKICBhc3NlcnQub2soc3RhcnRlZEVtcHR5LCAndGhlIGFwcCBzdGFydHMgZnJvbSBhbiBlbXB0eSBsaWJyYXJ5IG1hcCByYXRoZXIgdGhhbiB0aGUgdW5yZWFkYWJsZSB2YWx1ZScpOwogIC8vIFRoZSBub3RpY2UgaXMgYSBvbmUtb2ZmOiB0aGUgc2FtZSBzZXNzaW9uLCByZWxvYWRlZCBvbmNlIG1vcmUsIG11c3Qgbm90IHNheSBpdCBhZ2Fpbi4KICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDIwMDAwIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMjUwMCk7CiAgY29uc3QgYWdhaW4gPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0Jyk7IHJldHVybiB0ID8gKHQudGV4dENvbnRlbnQgfHwgJycpIDogJyc7IH0pOwogIGFzc2VydC5vayghL2xpYnJhci9pLnRlc3QoYWdhaW4pLCAndGhlIG5vdGljZSBpcyBzYWlkIG9uY2UsIG5vdCBvbiBldmVyeSBsb2FkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFnYWluLnNsaWNlKDAsIDYwKSkpOwoKICAvLyAyLiBBbiBvYmplY3Qgd2l0aCB0aGUgd3JvbmcgdHlwZXMgaW5zaWRlLgogIGNvbnN0IHdyb25nVHlwZXMgPSBhd2FpdCBib290V2l0aCgneyJxdWV1ZSI6Im5vdCBhbiBhcnJheSIsImZhdiI6bnVsbH0nKTsKICBhc3NlcnQub2soL2xpYnJhci9pLnRlc3Qod3JvbmdUeXBlcy50b2FzdCkgfHwgd3JvbmdUeXBlcy5jb3B5ICE9PSBudWxsLCAndGhlIHdyb25nLXR5cGVkIHN0b3JlIGlzIHRyZWF0ZWQgYXMgZGFtYWdlIHRvbywgZ290ICcgKyBKU09OLnN0cmluZ2lmeSh7IHRvYXN0OiB3cm9uZ1R5cGVzLnRvYXN0LnNsaWNlKDAsIDYwKSwgY29weTogd3JvbmdUeXBlcy5jb3B5IH0pKTsKICBhc3NlcnQuZXF1YWwod3JvbmdUeXBlcy5jb3B5LCAneyJxdWV1ZSI6Im5vdCBhbiBhcnJheSIsImZhdiI6bnVsbH0nLCAnYW5kIGl0cyBieXRlcyBhcmUga2VwdCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeSh3cm9uZ1R5cGVzLmNvcHkpKTsKCiAgLy8gMy4gQSBnb29kIHN0b3JlIGlzIHN0aWxsIHJlYWQgd2l0aG91dCBhIHdvcmQuCiAgY29uc3QgZ29vZCA9IEpTT04uc3RyaW5naWZ5KHsgcXVldWU6IFt7IGlkOiAnYWJjMTIzJywgdGl0bGU6ICdTYXZlZCB2aWRlbycgfV0sIGZhdnM6IFtdLCBsYXRlcjogW10sIGhpc3Q6IFtdIH0pOwogIGNvbnN0IGhlYWx0aHkgPSBhd2FpdCBib290V2l0aChnb29kKTsKICBhc3NlcnQub2soIS9saWJyYXIvaS50ZXN0KGhlYWx0aHkudG9hc3QpLCAnYSByZWFkYWJsZSBsaWJyYXJ5IHN0b3JlIHJhaXNlcyBubyBub3RpY2UsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoaGVhbHRoeS50b2FzdCkpOwogIGFzc2VydC5lcXVhbChoZWFsdGh5LmNvcHksIG51bGwsICdhbmQgbm90aGluZyBpcyBjb3BpZWQgZm9yIGl0Jyk7CiAgY29uc3Qgcm93cyA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI3F1ZXVlTGlzdCBsaSwgI3F1ZXVlTGlzdCAubGliLWl0ZW0nKS5sZW5ndGgpOwogIGFzc2VydC5vayhyb3dzID4gMCwgJ3RoZSBoZWFsdGh5IHN0b3JlIGlzIHN0aWxsIHJlYWQgaW50byB0aGUgcXVldWUsIGdvdCAnICsgcm93cyArICcgcm93KHMpJyk7CiAgY29uc29sZS5sb2coJ1BBU1MgYSB3cm9uZy1zaGFwZWQgbGlicmFyeSBzdG9yZSBpcyBjb3BpZWQgYW5kIHJlcG9ydGVkIGF0IGJvb3Q7IGEgZ29vZCBvbmUgaXMgcmVhZCB3aXRob3V0IGEgd29yZCcpOwp9KTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14370-a-wrong-shaped-library-store-is-copied-and-reported.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14370-a-wrong-shaped-library-store-is-copied-and-reported.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.14aa991c94.js"></script>
app-1.14aa991c94.js 14aa991c94
| [w16.md](lane-notes/w16.md) | 98 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.14aa991c94.js 5f0c836a66fb1180ff67bf782e311c73c2b77ea797d7938d46b6a8cb5121f373 absent"

BASEFILE_10 = "package.json a95b113a1fd34de168145da7fb6507190b0403fd4119476ac6d68431bf9a73aa"
WHOLEFILE_10 = "package.json a95b113a1fd34de168145da7fb6507190b0403fd4119476ac6d68431bf9a73aa 511d60e7230298d897746d4db35a1cb940e06e8825134d6feedb9baf8a12728f"

REMOVED_BY_LANDING = r"""
  "version": "90.4.0",
"""
