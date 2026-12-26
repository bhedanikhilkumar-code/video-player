# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html eea95dd2c3d33c39d4f2dfe4e838f5fd6344f0c783219a0c89ddafe4c1e0585c a722bdedc9ecee8e378f355e8383ae7f21e2eb0f205da523da6b41fd0675d493"
HUNKS_0 = "index.html 1 677"
WHOLEFILE_1 = "app-1.7834bc291f.js absent 1c10382485b8f3443d13c4ec57b0d329c18523c21e7c9f35f9b2927b782870f2"
WHOLEFILE_2 = "scripts/bundles.manifest 76940ce320dcdad283e31bc7fd2da169c4e3e3750f0139f5fa4725bdab692ef5 9871713af82b355e836a06c69fc89ea849263677c9b888e7c19caf70ad9761c1"
WHOLEFILE_3 = "tests/round14477-a-wrong-shaped-chapters-store-is-copied-and-reported.browser.cjs absent 8bcf0b2c896f9a786df8785cb97c8f46be219093448a99b1d68ead7cc8dbe4ad"
BASEFILE_4 = "docs/lane-notes/w16.md e2e49ab2a3b39dedd79b9a1a1a2605a7813d9e401a3e521e1da21c261b7af78f"
HUNKS_4 = "docs/lane-notes/w16.md 1 1885"
WHOLEFILE_5 = "docs/lane-notes.md cbbd1dc9577e8fb9d0822d90ee7f6640fee16c64f852b3422c2bd47778db3294 5320066e10978828d35b95a338ba1c0cc1fbac28446583c98626959071940de4"
HUNKS_5 = "docs/lane-notes.md 1 1576"
BASEFILE_6 = "rounds/NUMBERS.md 913789df6a5c84690846e81c1e37816215681529cbe735053440c40fc679518a"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index b2cbad87a..e9e6847bf 100644
--- a/index.html
+++ b/index.html
@@ -5258,7 +5258,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.7e2494503b.js"></script>
+<script src="app-1.7834bc291f.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index ad9a45ae7..968cc3a71 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1875,3 +1875,20 @@ from the corrupt-store registry.
 The guard holds the durable facts rather than the sentence's timing: the exact bytes are copied, the app boots, it starts
 from a settings object of its own, the rest of the device storage is untouched, the notice is not repeated on the next
 load, and a healthy store is still read, left byte-for-byte alone, and raises no notice.
+
+## A chapters store of the wrong shape is copied and reported at boot
+
+The library got this rule in 14370, the settings store in 14409 and the player controls in 14434; the chapters store had
+the same gap. Measured with the page at 390x844: with `vp-chapters.v1` set to `"just a string"` - or to `[1,2,3]` - the
+app booted with every saved chapter set gone, wrote no console error, and said nothing. A store that does not parse at
+all behaves better: copy under `vp-corrupt-<key>`, one sentence, an empty map.
+
+The boot scan that walks every `vp-` store treated only JSON that fails to parse as damage, so a value that parses to a
+string or an array sailed through and was read as "no chapters yet". It now treats a `vp-chapters.v1` that is not a plain
+object as damage too, and sends it down the path that already exists: copy the raw bytes under
+`vp-corrupt-vp-chapters.v1`, drop the key, carry on with an empty chapter map, and let `announce9388` build the one
+sentence from the corrupt-store registry.
+
+The guard holds the durable facts rather than the sentence's timing: the exact bytes are copied, the app boots, it starts
+from a chapters map of its own, the rest of the device storage is untouched, the notice is not repeated on the next
+load, and a healthy store is still read with its set kept and raises no notice.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index ac947a7c9..6d95f4d38 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -43,7 +43,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 10 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 60 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 101 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 102 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 14 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuNzgzNGJjMjkxZi5qcyA3ODM0YmMyOTFmCmFwcC0yLjNlOThhN2VkNTEuanMgM2U5OGE3ZWQ1MQphcHAtMy5hMzU2MDFlZDE5LmpzIGEzNTYwMWVkMTkKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gVGhlIGZvdXJ0aCBzdG9yZSB3aXRoIHRoZSBzYW1lIGdhcDogYSB2cC1jaGFwdGVycy52MSAoIkNoYXB0ZXJzIikgdGhhdCBwYXJzZXMgYXMgSlNPTiBidXQgaXMgbm90IGEgcGxhaW4gb2JqZWN0IHdhcyByZWFkCi8vIGFzICJubyBzYXZlZCBjaGFwdGVycyB5ZXQiIC0gZXZlcnkgc2F2ZWQgY2hhcHRlciBzZXQgdmFuaXNoZWQgZnJvbSB0aGUgYXBwIHdpdGggbm8gd29yZCAtIHdoaWxlIGEgc3RvcmUgdGhhdCBkb2VzIG5vdAovLyBwYXJzZSBhdCBhbGwga2VwdCBhIGNvcHkgYW5kIHNhaWQgc28uIFRoZSBib290IHNjYW4gbm93IHRyZWF0cyBhIHZwLWNoYXB0ZXJzLnYxIHRoYXQgaXMgbm90IGEgcGxhaW4gb2JqZWN0IGFzIGRhbWFnZQovLyB0b286IGJ5dGVzIGNvcGllZCB1bmRlciB2cC1jb3JydXB0LXZwLWNoYXB0ZXJzLnYxLCBrZXkgZHJvcHBlZCwgYW4gZW1wdHkgbWFwIGluIGl0cyBwbGFjZSwgYW5kIHRoZSBvbmUgc2VudGVuY2UgZnJvbSB0aGUKLy8gY29ycnVwdC1zdG9yZSByZWdpc3RyeS4gVGhlIGd1YXJkIGhvbGRzIHRoZSBkdXJhYmxlIGZhY3RzLCBub3QgdGhlIHNlbnRlbmNlJ3MgdGltaW5nLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgY29uc3QgYm9vdFdpdGggPSBhc3luYyAobHBSYXcpID0+IHsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKHYpID0+IHsKICAgICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcm9iZS1zZW50aW5lbCcsICdrZWVwJyk7CiAgICAgIGlmICh2ICE9PSBudWxsKSBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtY2hhcHRlcnMudjEnLCB2KTsKICAgIH0sIGxwUmF3KTsKICAgIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiAyMDAwMCB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMjAwMCk7CiAgICByZXR1cm4gcC5ldmFsdWF0ZSgoKSA9PiAoewogICAgICBjb3B5OiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtY29ycnVwdC12cC1jaGFwdGVycy52MScpLAogICAgICBscDogbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWNoYXB0ZXJzLnYxJyksCiAgICAgIHNlbnRpbmVsOiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtcHJvYmUtc2VudGluZWwnKSwKICAgICAgdG9hc3Q6IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpIHx8IHt9KS50ZXh0Q29udGVudCA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykudGV4dENvbnRlbnQucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpLnNsaWNlKDAsIDcwKSA6ICcnLAogICAgfSkpOwogIH07CgogIGF3YWl0IGJvb3QoKTsKCiAgLy8gMS4gQSBzdHJpbmcgd2hlcmUgdGhlIGNoYXB0ZXJzIG1hcCBzaG91bGQgYmUuCiAgY29uc3QgYXNTdHJpbmcgPSBhd2FpdCBib290V2l0aCgnImp1c3QgYSBzdHJpbmciJyk7CiAgYXNzZXJ0LmVxdWFsKGFzU3RyaW5nLmNvcHksICcianVzdCBhIHN0cmluZyInLCAndGhlIHVucmVhZGFibGUgY2hhcHRlcnMgYnl0ZXMgYXJlIGtlcHQgdW5kZXIgdnAtY29ycnVwdC12cC1jaGFwdGVycy52MSwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhc1N0cmluZy5jb3B5KSk7CiAgYXNzZXJ0LmVxdWFsKGFzU3RyaW5nLnNlbnRpbmVsLCAna2VlcCcsICd0aGUgcmVzdCBvZiB0aGUgZGV2aWNlIHN0b3JhZ2UgaXMgdW50b3VjaGVkJyk7CiAgY29uc3QgZGVmYXVsdHMgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgcmF3ID0gbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWNoYXB0ZXJzLnYxJyk7IGlmIChyYXcgPT09IG51bGwpIHJldHVybiB0cnVlOyB0cnkgeyBjb25zdCB2ID0gSlNPTi5wYXJzZShyYXcpOyByZXR1cm4gISF2ICYmIHR5cGVvZiB2ID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheSh2KTsgfSBjYXRjaCAoZSkgeyByZXR1cm4gZmFsc2U7IH0gfSk7CiAgYXNzZXJ0Lm9rKGRlZmF1bHRzLCAndGhlIGFwcCBzdGFydHMgZnJvbSBhIGNoYXB0ZXJzIG1hcCBvZiBpdHMgb3duIHJhdGhlciB0aGFuIHRoZSB1bnJlYWRhYmxlIHZhbHVlJyk7CgogIC8vIDIuIEFuIGFycmF5IGlzIG5vdCBhIGNoYXB0ZXJzIG1hcCBlaXRoZXIuCiAgY29uc3QgYXNBcnJheSA9IGF3YWl0IGJvb3RXaXRoKCdbMSwyLDNdJyk7CiAgYXNzZXJ0LmVxdWFsKGFzQXJyYXkuY29weSwgJ1sxLDIsM10nLCAnYW4gYXJyYXkgb2YgY2hhcHRlcnMgaXMga2VwdCBhcyBkYW1hZ2UgdG9vLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFzQXJyYXkuY29weSkpOwoKICAvLyAzLiBBIGhlYWx0aHkgc3RvcmUgaXMgc3RpbGwgcmVhZCwgd2l0aG91dCBhIHdvcmQsIGFuZCBpdHMgYnl0ZXMgYXJlIGxlZnQgYWxvbmUuCiAgY29uc3QgZ29vZCA9IEpTT04uc3RyaW5naWZ5KHsgJ3Byb2JlLWZpbGUubXA0JzogW3sgdDogMSwgdGl0bGU6ICdPbmUnIH1dIH0pOwogIGNvbnN0IGhlYWx0aHkgPSBhd2FpdCBib290V2l0aChnb29kKTsKICBhc3NlcnQuZXF1YWwoaGVhbHRoeS5jb3B5LCBudWxsLCAnYSByZWFkYWJsZSBjaGFwdGVycyBzdG9yZSBpcyBub3QgY29waWVkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGhlYWx0aHkuY29weSkpOwogIGFzc2VydC5vayghL2NoYXB0ZXJzfHNhdmVkL2kudGVzdChoZWFsdGh5LnRvYXN0KSwgJ2FuZCByYWlzZXMgbm8gbm90aWNlLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGhlYWx0aHkudG9hc3QpKTsKICBjb25zdCBrZXB0ID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IHRyeSB7IGNvbnN0IHYgPSBKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1jaGFwdGVycy52MScpIHx8ICdudWxsJyk7IHJldHVybiB2ICYmIHR5cGVvZiB2ID09PSAnb2JqZWN0JyA/IHYgOiBudWxsOyB9IGNhdGNoIChlKSB7IHJldHVybiBudWxsOyB9IH0pOwogIGFzc2VydC5vayhrZXB0ICYmIHR5cGVvZiBrZXB0ID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShrZXB0KSAmJiBPYmplY3Qua2V5cyhrZXB0KS5sZW5ndGggPT09IDEsICd0aGUgaGVhbHRoeSBzdG9yZSBrZWVwcyB0aGUgc2V0IGl0IGNhcnJpZWQsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoa2VwdCkpOwoKICAvLyA0LiBUaGUgbm90aWNlIGlzIGEgb25lLW9mZiwgbm90IGEgbGluZSBvbiBldmVyeSBsb2FkLgogIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgyMjAwKTsKICBjb25zdCBhZ2FpbiA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0JykgfHwge30pLnRleHRDb250ZW50IHx8ICcnKTsKICBhc3NlcnQub2soIS9jaGFwdGVycy9pLnRlc3QoYWdhaW4pLCAndGhlIG5vdGljZSBpcyBzYWlkIG9uY2UsIG5vdCBvbiBldmVyeSBsb2FkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFnYWluLnNsaWNlKDAsIDYwKSkpOwogIGNvbnNvbGUubG9nKCdQQVNTIGEgd3Jvbmctc2hhcGVkIGNoYXB0ZXJzIHN0b3JlIGlzIGNvcGllZCBhbmQgZHJvcHBlZDsgYSBoZWFsdGh5IG9uZSBpcyBsZWZ0IGFsb25lJyk7Cn0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14477-a-wrong-shaped-chapters-store-is-copied-and-reported.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14477-a-wrong-shaped-chapters-store-is-copied-and-reported.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-1.7e2494503b.js"></script>
app-1.7e2494503b.js 7e2494503b
| [w16.md](lane-notes/w16.md) | 101 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-1.7e2494503b.js ebb2ba2abce00885bea5a97ae26cd34fd71377dad1424c36a40a991685a98c4c absent"
