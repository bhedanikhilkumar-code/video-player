# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 149c39655e43ffcf19cffa3731ad6552623c1f7a1fe538f291f45668103cca13 5efe2218f48b395b9547a91aec363bfbac1e4d62de429c16d0ce50b90844ee1d"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.a2cfa647ef.js absent 4144648556d336f991c292f52640c6fc8c32e5866664617c712dc73958cffb95"
WHOLEFILE_2 = "scripts/bundles.manifest 6c35043623f9c171770de743c6b1588af85b522bf95eac10de9a69473989386b 47d6deed04a22ff1522ca280c04235a52cb119d5832ae1245660030dbfb3dcd8"
WHOLEFILE_3 = "tests/round14510-a-wrong-shaped-tags-search-history-and-saved-searches-store-is-copied-and-reported.browser.cjs absent cdf4ec7fd6e871f8068afdfa6a4e018f2727f197ede48ae784f70c769195b396"
BASEFILE_4 = "docs/lane-notes/w16.md 54975691327eaf0f0553cd63068f0d164c352b34ba92a00bcf39b6ce691e1f0e"
HUNKS_4 = "docs/lane-notes/w16.md 1 1983"
WHOLEFILE_5 = "docs/lane-notes.md 23c5ede3995a182ec6c43d25e9db3f2af2f0ba59562ade7dbc6741d6723df8c3 48509f98fe93afd4a7f9e87ab5038f9559db608e540d11872f28b7ccf827666b"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md 6e2452b38e4d3185dc636761367b7e0dfa08380bb54805c98b8a03f1caf80c84"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 8f7874aa5..dae9f9270 100644
--- a/index.html
+++ b/index.html
@@ -5258,7 +5258,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.ab27c7ee06.js"></script>
+<script src="app-1.a2cfa647ef.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 968cc3a71..7b799d54d 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1892,3 +1892,21 @@ sentence from the corrupt-store registry.
 The guard holds the durable facts rather than the sentence's timing: the exact bytes are copied, the app boots, it starts
 from a chapters map of its own, the rest of the device storage is untouched, the notice is not repeated on the next
 load, and a healthy store is still read with its set kept and raises no notice.
+
+## Tags, search history and saved searches of the wrong shape are copied and reported at boot
+
+The library got this rule in 14370, the settings store in 14409, the player controls in 14434 and the chapters store in
+14477; these three stores had the same gap. Measured with the page at 390x844: with `vp-tags.v1`, `vp-search-hist.v1` or
+`vp-saved-searches.v1` set to `"just a string"` - or to `[1,2,3]` - the app booted with every tag, past search and saved
+search gone, wrote no console error, and said nothing. A store that does not parse at all behaves better: copy under
+`vp-corrupt-<key>`, one sentence, an empty map.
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
index ca951f167..914de7cc9 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -43,7 +43,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 64 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 102 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 103 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 14 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuYTJjZmE2NDdlZi5qcyBhMmNmYTY0N2VmCmFwcC0yLjQ4MDhlMTBmYWIuanMgNDgwOGUxMGZhYgphcHAtMy4yZTBhNGJhOTM2LmpzIDJlMGE0YmE5MzYKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhlIHNhbWUgZ2FwIGluIHRocmVlIG1vcmUgc3RvcmVzOiB2cC10YWdzLnYxICh2aWRlbyB0YWdzKSwgdnAtc2VhcmNoLWhpc3QudjEgKHRoZSBzZWFyY2ggaGlzdG9yeSkgYW5kCi8vIHZwLXNhdmVkLXNlYXJjaGVzLnYxIChzYXZlZCBzZWFyY2hlcykgZWFjaCBwYXJzZSBhcyBKU09OIGJ1dCBhcmUgcmVhZCBhcyAibm90aGluZyBzYXZlZCB5ZXQiIHdoZW4gdGhleSBob2xkCi8vIGFueXRoaW5nIGJ1dCBhIHBsYWluIG9iamVjdCAtIGV2ZXJ5IHRhZywgcGFzdCBzZWFyY2ggYW5kIHNhdmVkIHNlYXJjaCB2YW5pc2hlZCBmcm9tIHRoZSBhcHAgd2l0aCBubyB3b3JkIC0KLy8gd2hpbGUgYSBzdG9yZSB0aGF0IGRvZXMgbm90IHBhcnNlIGF0IGFsbCBrZXB0IGEgY29weSBhbmQgc2FpZCBzby4gVGhlIGJvb3Qgc2NhbiBub3cgdHJlYXRzIHRob3NlIHRocmVlIGFzCi8vIGRhbWFnZSB0b286IGJ5dGVzIGNvcGllZCB1bmRlciB2cC1jb3JydXB0LTxrZXk+LCBrZXkgZHJvcHBlZCwgYW4gZW1wdHkgbWFwIGluIGl0cyBwbGFjZSwgYW5kIHRoZSBvbmUgc2VudGVuY2UKLy8gZnJvbSB0aGUgY29ycnVwdC1zdG9yZSByZWdpc3RyeS4gVGhlIGd1YXJkIGhvbGRzIHRoZSBkdXJhYmxlIGZhY3RzLCBub3QgdGhlIHNlbnRlbmNlJ3MgdGltaW5nLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgY29uc3QgS0VZUyA9IFsndnAtdGFncy52MScsICd2cC1zZWFyY2gtaGlzdC52MScsICd2cC1zYXZlZC1zZWFyY2hlcy52MSddOwogIGNvbnN0IGJvb3RXaXRoID0gYXN5bmMgKGtleSwgcmF3KSA9PiB7CiAgICBhd2FpdCBwLmV2YWx1YXRlKChbaywgdl0pID0+IHsKICAgICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcm9iZS1zZW50aW5lbCcsICdrZWVwJyk7CiAgICAgIGlmICh2ICE9PSBudWxsKSBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShrLCB2KTsKICAgIH0sIFtrZXksIHJhd10pOwogICAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDIwMDAwIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICAgIHJldHVybiBwLmV2YWx1YXRlKChrKSA9PiAoewogICAgICBjb3B5OiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtY29ycnVwdC0nICsgayksCiAgICAgIHNlbnRpbmVsOiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtcHJvYmUtc2VudGluZWwnKSwKICAgICAgdG9hc3Q6IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpIHx8IHt9KS50ZXh0Q29udGVudCA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykudGV4dENvbnRlbnQucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpLnNsaWNlKDAsIDkwKSA6ICcnLAogICAgfSksIGtleSk7CiAgfTsKICBjb25zdCBzaGFwZU9rID0gKGspID0+IHAuZXZhbHVhdGUoKGtleSkgPT4gewogICAgY29uc3QgcmF3ID0gbG9jYWxTdG9yYWdlLmdldEl0ZW0oa2V5KTsKICAgIGlmIChyYXcgPT09IG51bGwpIHJldHVybiB0cnVlOwogICAgdHJ5IHsgY29uc3QgdiA9IEpTT04ucGFyc2UocmF3KTsgcmV0dXJuICEhdiAmJiB0eXBlb2YgdiA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkodik7IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIGZhbHNlOyB9CiAgfSwgayk7CgogIGF3YWl0IGJvb3QoKTsKCiAgLy8gMS4gQSBzdHJpbmcgd2hlcmUgZWFjaCBvZiB0aGUgdGhyZWUgbWFwcyBzaG91bGQgYmUuCiAgZm9yIChjb25zdCBrIG9mIEtFWVMpIHsKICAgIGNvbnN0IHIgPSBhd2FpdCBib290V2l0aChrLCAnImp1c3QgYSBzdHJpbmciJyk7CiAgICBhc3NlcnQuZXF1YWwoci5jb3B5LCAnImp1c3QgYSBzdHJpbmciJywgJ3RoZSB1bnJlYWRhYmxlIGJ5dGVzIG9mICcgKyBrICsgJyBhcmUga2VwdCB1bmRlciB2cC1jb3JydXB0LScgKyBrICsgJywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShyLmNvcHkpKTsKICAgIGFzc2VydC5lcXVhbChyLnNlbnRpbmVsLCAna2VlcCcsICd0aGUgcmVzdCBvZiB0aGUgZGV2aWNlIHN0b3JhZ2UgaXMgdW50b3VjaGVkIGZvciAnICsgayk7CiAgICBhc3NlcnQub2soYXdhaXQgc2hhcGVPayhrKSwgJ3RoZSBhcHAgc3RhcnRzIGZyb20gYSBtYXAgb2YgaXRzIG93biBmb3IgJyArIGsgKyAnIHJhdGhlciB0aGFuIHRoZSB1bnJlYWRhYmxlIHZhbHVlJyk7CiAgfQoKICAvLyAyLiBBbiBhcnJheSBpcyBub3QgYSBtYXAgZWl0aGVyIC0gb25lIG9mIHRoZSB0aHJlZSwgdG8gaG9sZCB0aGUgcnVsZSByYXRoZXIgdGhhbiB0aGUgY291bnQuCiAgY29uc3QgYXNBcnJheSA9IGF3YWl0IGJvb3RXaXRoKCd2cC10YWdzLnYxJywgJ1sxLDIsM10nKTsKICBhc3NlcnQuZXF1YWwoYXNBcnJheS5jb3B5LCAnWzEsMiwzXScsICdhbiBhcnJheSBvZiB0YWdzIGlzIGtlcHQgYXMgZGFtYWdlIHRvbywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhc0FycmF5LmNvcHkpKTsKCiAgLy8gMy4gQSBoZWFsdGh5IHN0b3JlIGlzIHN0aWxsIHJlYWQsIGlzIG5vdCBjb3BpZWQsIGFuZCByYWlzZXMgbm8gbm90aWNlLgogIGNvbnN0IGdvb2QgPSBhd2FpdCBib290V2l0aCgndnAtdGFncy52MScsIEpTT04uc3RyaW5naWZ5KHsgJ3Byb2JlLm1wNCc6IFsnb25lJ10gfSkpOwogIGFzc2VydC5lcXVhbChnb29kLmNvcHksIG51bGwsICdhIHJlYWRhYmxlIHN0b3JlIGlzIG5vdCBjb3BpZWQsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoZ29vZC5jb3B5KSk7CiAgYXNzZXJ0Lm9rKCEvdGFnc3xzZWFyY2ggaGlzdG9yeXxzYXZlZCBzZWFyY2gvaS50ZXN0KGdvb2QudG9hc3QpLCAnYW5kIHJhaXNlcyBubyBub3RpY2UsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoZ29vZC50b2FzdCkpOwoKICAvLyA0LiBUaGUgbm90aWNlIGlzIGEgb25lLW9mZiwgbm90IGEgbGluZSBvbiBldmVyeSBsb2FkLgogIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICBjb25zdCBhZ2FpbiA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykgfHwge30pLnRleHRDb250ZW50IHx8ICcnKTsKICBhc3NlcnQub2soIS90YWdzfHNlYXJjaCBoaXN0b3J5fHNhdmVkIHNlYXJjaC9pLnRlc3QoYWdhaW4pLCAndGhlIG5vdGljZSBpcyBzYWlkIG9uY2UsIG5vdCBvbiBldmVyeSBsb2FkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFnYWluLnNsaWNlKDAsIDYwKSkpOwoKICBjb25zb2xlLmxvZygnUEFTUyBhIHdyb25nLXNoYXBlZCB0YWdzLCBzZWFyY2gtaGlzdG9yeSBvciBzYXZlZC1zZWFyY2hlcyBzdG9yZSBpcyBjb3BpZWQgYW5kIGRyb3BwZWQ7IGEgaGVhbHRoeSBvbmUgaXMgbGVmdCBhbG9uZScpOwp9KTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14510-a-wrong-shaped-tags-search-history-and-saved-searches-store-is-copied-and-reported.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14510-a-wrong-shaped-tags-search-history-and-saved-searches-store-is-copied-and-reported.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.ab27c7ee06.js"></script>
app-1.ab27c7ee06.js ab27c7ee06
| [w16.md](lane-notes/w16.md) | 102 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.ab27c7ee06.js 95e2b1f9ffc3882aeb2edbd936e275cf7964699e2c90ba4cc6d9f45536911988 absent"

BASEFILE_10 = "package.json 84d5b0f22cfb58774d604a5652e5b8d4639c5d608797274c66a73c8db34584a8"
WHOLEFILE_10 = "package.json 84d5b0f22cfb58774d604a5652e5b8d4639c5d608797274c66a73c8db34584a8 1fad7ea4bbdbb2ed53da3c4e3af9b4c0d542122fa59ecd68f2ab54d1fc1d6b08"

REMOVED_BY_LANDING = r"""
  "version": "100.7.0",
"""
