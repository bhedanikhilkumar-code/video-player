# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "app-1.7584b2268f.js absent 19ec4aab32efd64312677bfa49094ae1c8aaf617db90c74799d01ac78b0a64c1"
WHOLEFILE_1 = "app-1.cd4fdbe35a.js 1d9f1ba7334cc67e17e1131b7ee023b549fcb42aab85a78dd093867de4cf53e6 absent"
WHOLEFILE_2 = "index.html 216b6f21efeba5d959bd033611de826a28b0c384c633e9cca2544c630968da1e 380be1a9f50f2ad360779da86b5a71abf39008ec859124464d8658134a93ea07"
HUNKS_2 = "index.html 1 677"
WHOLEFILE_3 = "scripts/bundles.manifest 3cd5c4fb1bfc6553c6f45d4a7d8e211a0c09ecd1979a37a8ebea0757371c3d43 12bdb4e750e8b0d7b9c37e6794743df34e59a59ec879bfeeb3c8068888e5d9b6"
WHOLEFILE_4 = "sw.js c43ca7e02306b7be1bd22531f3ff1cdcdd057c05fdf824c407a614d8bb21d2e7 0efc1ae66b81aed2c5d501b43311fc13d70ba3c2ecd58017691ef6333545c5b0"
HUNKS_4 = "sw.js 1 602"
WHOLEFILE_5 = "tests/round14779-the-remembered-line-follows-the-memory-switch.browser.cjs absent a2d552f11d7161ddd0c671497d62f3f868c66d38a3b603611c872997f2b96d45"
BASEFILE_6 = "docs/lane-notes/queue.md b9feddb5f665b5eca73423044cd91f41acaacf1f652b9fe2fecd94a48c7622aa"
HUNKS_6 = "docs/lane-notes/queue.md 1 1988"
WHOLEFILE_7 = "docs/lane-notes.md 3db0b4f5cfe598a1442d1ac502a98f460e6ec281aaab5edef4c4178020784699 3406382081a907e43801ca9840b6b9e9c33892ddffafc0d12bb1ed1f88c9ac6f"
HUNKS_7 = "docs/lane-notes.md 1 1963"
BASEFILE_8 = "rounds/NUMBERS.md de69c85157062fdcb7dc98eb6ed5f6263517e5b360f987f6f23bb25eb1e77ebb"
HUNK_2 = r"""
diff --git a/index.html b/index.html
index da48b203f..fe815d40d 100644
--- a/index.html
+++ b/index.html
@@ -5276,7 +5276,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.cd4fdbe35a.js"></script>
+<script src="app-1.7584b2268f.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
HUNK_4 = r"""
diff --git a/sw.js b/sw.js
index 5d0ad8273..eea9086a1 100644
--- a/sw.js
+++ b/sw.js
@@ -1,5 +1,5 @@
 // Offline app shell is saved during install, before the first lost connection.
-var CACHE = "vp-shell-v33";
+var CACHE = "vp-shell-v34";
 // Round 13185 (worker 14): when this device took the copy it is running. The moment lives in the shell cache itself, beside
 // the copy, so it survives the worker being restarted by the browser; only a NEW build rewrites it, and every navigation
 // hands the current value to the open pages so a page that was loaded before the record existed learns it too.
"""
HUNK_6 = r"""
diff --git a/docs/lane-notes/queue.md b/docs/lane-notes/queue.md
index 6a254b3ab..d11820651 100644
--- a/docs/lane-notes/queue.md
+++ b/docs/lane-notes/queue.md
@@ -638,3 +638,11 @@ Measured on the tip (2026-12-27, app-1.app-1.7884f32611.js): one video open, per
 The fix is in the one writer, not in the handlers: every remembered value for a video goes through vmemRec (speed, CC, volume, quality, intro and outro), and it now redraws the line after it saves. The quality path already redrew by hand; the volume, CC and speed paths did not.
 
 The guard changes the remembered values through the app's own controls (the volume slider twice, the CC chip on and off), reads the line each time, and reloads to check the line still names what the store holds. Red on the base at the first change.
+
+## round14779 - the remembered line kept naming a volume after the memory was switched off
+
+Measured on the tip (2026-12-27, app-1.app-1.cd4fdbe35a.js): per-video volume on, a video open, volume 40 - the line under the player read "Remembered for this video: vol 40%". Pressing the per-video volume chip said "Per-video volume off - one volume for every video." and the line went on saying "Remembered for this video: vol 40%" right beside it, through a volume change and two video switches, until the memory was turned on again. The switch turned the memory off and nothing redrew the line, so the card claimed a remembered volume the app would no longer apply.
+
+The fix is where the gate changes: the chip's own handler redraws the line on both paths, the way the per-video quality chip already does. With the memory off the line names no volume (and hides when it has nothing else to say); with it on again it names the volume in play.
+
+The guard presses the app's own chip twice and reads the line each time: on - names the remembered 40%; off - names no volume, and the toast says what off means; on again - names the volume the slider is on. Red on the base at the first press.
"""
HUNK_7 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 0375c835b..33e9d039a 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -37,7 +37,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 109 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
 | [w18.md](lane-notes/w18.md) | 30 | Multi-tab and data integrity: two tabs writing the same store, stale state in one tab, the backup round trip, and the storage card that did not follow another tab. |
-| [queue.md](lane-notes/queue.md) | 30 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
+| [queue.md](lane-notes/queue.md) | 31 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
 | [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 131 | The moment list and the markers a person adds, the notes text, and the lyric lines: what each surface promises, the instrument notes for driving these cards, and the clear that claimed a clear over words the store still held. The note's 600 limit and the three instrument lessons that cost rounds before they landed. |
 
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
"""
F3 = base64.b64decode(r'''YXBwLTEuNzU4NGIyMjY4Zi5qcyA3NTg0YjIyNjhmCmFwcC0yLjJmNmM3NTBiNzYuanMgMmY2Yzc1MGI3NgphcHAtMy4wODYwYjQyMGI3LmpzIDA4NjBiNDIwYjcKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F3)
F5 = base64.b64decode(r'''Ly8gR1VBUkQtQlVER0VUOiA5MCBzIC0gb25lIGJvb3QsIG9uZSB2aWRlbywgdHdvIGNoaXAgcHJlc3NlcyBvbiB0aGlzIGJveCBhdCAyMDI2LTEyLTI3IDAzOjF4LgovLyBSb3VuZCAxNDc3OSAobGFuZSBxdWV1ZSk6IHRoZSByZW1lbWJlcmVkIGxpbmUgZm9sbG93cyB0aGUgcGVyLXZpZGVvIHZvbHVtZSBzd2l0Y2guCi8vCi8vIE1lYXN1cmVkIG9uIHRoZSB0aXAgKDIwMjYtMTItMjcsIGFwcC0xLkJVTkRMRSk6IHBlci12aWRlbyB2b2x1bWUgb24sIHZpZGVvIG9wZW4sIHZvbHVtZSA0MCAtIHRoZSBsaW5lIHJlYWQKLy8gIlJlbWVtYmVyZWQgZm9yIHRoaXMgdmlkZW86IHZvbCA0MCUiLiBQcmVzc2luZyAjcHZWb2xCdG4gc2FpZCAiUGVyLXZpZGVvIHZvbHVtZSBvZmYgLSBvbmUgdm9sdW1lIGZvciBldmVyeSB2aWRlby4iCi8vIGFuZCB0aGUgbGluZSB3ZW50IG9uIHJlYWRpbmcgIlJlbWVtYmVyZWQgZm9yIHRoaXMgdmlkZW86IHZvbCA0MCUiIHJpZ2h0IGJlc2lkZSBpdDogdGhlIHN3aXRjaCB0dXJuZWQgdGhlIG1lbW9yeSBvZmYKLy8gYW5kIG5vdGhpbmcgcmVkcmV3IHRoZSBsaW5lLCBzbyB0aGUgY2FyZCBjbGFpbWVkIGEgcmVtZW1iZXJlZCB2b2x1bWUgdGhlIGFwcCB3b3VsZCBubyBsb25nZXIgYXBwbHkuIEl0IHN0YXllZCB3cm9uZwovLyB0aHJvdWdoIGEgdm9sdW1lIGNoYW5nZSBhbmQgdGhyb3VnaCB0d28gdmlkZW8gc3dpdGNoZXMgdW50aWwgdGhlIG1lbW9yeSB3YXMgdHVybmVkIG9uIGFnYWluLgovLwovLyBUaGUgZ3VhcmQgcHJlc3NlcyB0aGUgYXBwJ3Mgb3duIGNoaXAgYW5kIHJlYWRzIHRoZSBsaW5lOiB3aXRoIHRoZSBtZW1vcnkgb2ZmIHRoZSBsaW5lIG11c3QgbmFtZSBubyB2b2x1bWUsIGFuZCB3aXRoCi8vIGl0IG9uIGFnYWluIHRoZSBsaW5lIG11c3QgbmFtZSB0aGUgdm9sdW1lIHRoZSBzbGlkZXIgaXMgb24uCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBodHRwID0gcmVxdWlyZSgnbm9kZTpodHRwJyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7CmNvbnN0IHsgY2hyb21pdW0gfSA9ICgoKSA9PiB7CiAgY29uc3QgdHJpZXMgPSBbcHJvY2Vzcy5lbnYuVlBfUExBWVdSSUdIVCwgJ3BsYXl3cmlnaHQnLCAnL3RtcC9nYXRlZGVwcy9ub2RlX21vZHVsZXMvcGxheXdyaWdodCcsICcvdG1wL3Zici1mYXN0L25vZGVfbW9kdWxlcy9wbGF5d3JpZ2h0J10uZmlsdGVyKEJvb2xlYW4pOwogIGZvciAoY29uc3QgdCBvZiB0cmllcykgeyB0cnkgeyByZXR1cm4gcmVxdWlyZSh0KTsgfSBjYXRjaCAoZSkge30gfQogIHRocm93IG5ldyBFcnJvcigncGxheXdyaWdodCBub3QgZm91bmQgLSBzZXQgVlBfUExBWVdSSUdIVCB0byB0aGUgcGxheXdyaWdodCBwYWNrYWdlIHRoaXMgYm94IGhhcycpOwp9KSgpOwpjb25zdCByb290ID0gcHJvY2Vzcy5lbnYuVlBfUk9PVCB8fCBwYXRoLnJlc29sdmUoX19kaXJuYW1lLCAnLi4nKTsKCihhc3luYyAoKSA9PiB7CiAgY29uc3Qgc3J2ID0gaHR0cC5jcmVhdGVTZXJ2ZXIoKHEsIHIpID0+IHsKICAgIHRyeSB7CiAgICAgIGNvbnN0IGYgPSBwYXRoLmpvaW4ocm9vdCwgbmV3IFVSTChxLnVybCwgJ2h0dHA6Ly9sb2NhbCcpLnBhdGhuYW1lLnJlcGxhY2UoL15cLy8sICcnKSB8fCAnaW5kZXguaHRtbCcpOwogICAgICByLnNldEhlYWRlcignQ29udGVudC1UeXBlJywgZi5lbmRzV2l0aCgnLmh0bWwnKSA/ICd0ZXh0L2h0bWwnIDogZi5lbmRzV2l0aCgnLmpzJykgPyAnYXBwbGljYXRpb24vamF2YXNjcmlwdCcgOiAnYXBwbGljYXRpb24vb2N0ZXQtc3RyZWFtJyk7CiAgICAgIHIuZW5kKGZzLnJlYWRGaWxlU3luYyhmKSk7CiAgICB9IGNhdGNoIChlKSB7IHIud3JpdGVIZWFkKDQwNCk7IHIuZW5kKCk7IH0KICB9KTsKICBjb25zdCBvcmlnaW4gPSBhd2FpdCBuZXcgUHJvbWlzZSgocmVzLCByZWopID0+IHsgc3J2Lm9uY2UoJ2Vycm9yJywgcmVqKTsgc3J2Lmxpc3RlbigwLCAnMTI3LjAuMC4xJywgKCkgPT4gcmVzKCdodHRwOi8vMTI3LjAuMC4xOicgKyBzcnYuYWRkcmVzcygpLnBvcnQpKTsgfSk7CiAgY29uc3QgYnIgPSBhd2FpdCBjaHJvbWl1bS5sYXVuY2goeyBleGVjdXRhYmxlUGF0aDogJy91c3IvYmluL2dvb2dsZS1jaHJvbWUnLCBoZWFkbGVzczogdHJ1ZSwgYXJnczogWyctLW5vLXNhbmRib3gnLCAnLS1kaXNhYmxlLWdwdScsICctLWRpc2FibGUtZGV2LXNobS11c2FnZSddIH0pOwogIHRyeSB7CiAgICBjb25zdCBwID0gYXdhaXQgYnIubmV3UGFnZSh7IHZpZXdwb3J0OiB7IHdpZHRoOiAxMjgwLCBoZWlnaHQ6IDE0MDAgfSB9KTsgcC5zZXREZWZhdWx0VGltZW91dCgzMDAwMCk7CiAgICBjb25zdCBzbmFwID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgIGNvbnN0IGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndm1lbU5vdGUnKTsKICAgICAgY29uc3QgdiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2b2wnKTsKICAgICAgY29uc3QgdGV4dCA9IGUgJiYgIWUuaGlkZGVuID8gKGUudGV4dENvbnRlbnQgfHwgJycpLnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKSA6ICcnOwogICAgICBjb25zdCBtID0gL3ZvbCAoXGQrKSUvLmV4ZWModGV4dCk7CiAgICAgIHJldHVybiB7IHRleHQsIG5hbWVkOiBtID8gTnVtYmVyKG1bMV0pIDogbnVsbCwgc2xpZGVyOiB2ID8gTnVtYmVyKHYudmFsdWUpIDogbnVsbCwKICAgICAgICBjaGlwOiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3B2Vm9sQnRuJykgfHwge30pLmdldEF0dHJpYnV0ZSA/IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwdlZvbEJ0bicpLmdldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJykgOiBudWxsLAogICAgICAgIHRvYXN0OiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwVG9hc3QnKSB8fCB7fSkudGV4dENvbnRlbnQgfHwgJycgfTsKICAgIH0pOwoKICAgIGF3YWl0IHAuZ290byhvcmlnaW4gKyAnLycsIHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7IHNlc3Npb25TdG9yYWdlLmNsZWFyKCk7IGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXByZWZzLnYxJywgSlNPTi5zdHJpbmdpZnkoeyB2b2x1bWU6IDgwLCBwdlZvbDogdHJ1ZSB9KSk7CiAgICB9KTsKICAgIGF3YWl0IHAuZ290byhvcmlnaW4gKyAnLz92PWRRdzR3OVdnWGNRJmc9JyArIERhdGUubm93KCksIHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiA5MDAwMCB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTIwMCk7CiAgICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwdlZvbEJ0bicpOyBpZiAoZSAmJiBlLmdldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJykgIT09ICd0cnVlJykgZS5jbGljaygpOyB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNDAwKTsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZvbCcpOyBzLnZhbHVlID0gJzQwJzsgcy5kaXNwYXRjaEV2ZW50KG5ldyBFdmVudCgnaW5wdXQnLCB7IGJ1YmJsZXM6IHRydWUgfSkpOyB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoODAwKTsKICAgIGNvbnN0IG9uID0gYXdhaXQgc25hcCgpOwogICAgYXNzZXJ0LmVxdWFsKG9uLm5hbWVkLCA0MCwgJ3NldHVwOiB3aXRoIHRoZSBtZW1vcnkgb24gdGhlIGxpbmUgbmFtZXMgdGhlIHJlbWVtYmVyZWQgNDAlOiAnICsgSlNPTi5zdHJpbmdpZnkob24pKTsKCiAgICAvLyBtZW1vcnkgb2ZmIHRocm91Z2ggdGhlIGFwcCdzIG93biBjaGlwCiAgICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwdlZvbEJ0bicpLmNsaWNrKCkpOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwogICAgY29uc3Qgb2ZmID0gYXdhaXQgc25hcCgpOwogICAgYXNzZXJ0LmVxdWFsKG9mZi5jaGlwLCAnZmFsc2UnLCAndGhlIGNoaXAgaXMgb2ZmOiAnICsgSlNPTi5zdHJpbmdpZnkob2ZmKSk7CiAgICBhc3NlcnQubWF0Y2gob2ZmLnRvYXN0LCAvUGVyLXZpZGVvIHZvbHVtZSBvZmYvLCAnYW5kIHNheXMgd2hhdCB0aGF0IG1lYW5zOiAnICsgSlNPTi5zdHJpbmdpZnkob2ZmLnRvYXN0KSk7CiAgICBhc3NlcnQuZXF1YWwob2ZmLm5hbWVkLCBudWxsLCAnd2l0aCB0aGUgbWVtb3J5IG9mZiB0aGUgbGluZSBuYW1lcyBubyByZW1lbWJlcmVkIHZvbHVtZTogJyArIEpTT04uc3RyaW5naWZ5KG9mZikpOwoKICAgIC8vIGFuZCBiYWNrIG9uOiB0aGUgbGluZSBuYW1lcyB0aGUgdm9sdW1lIHRoZSBzbGlkZXIgaXMgb24KICAgIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3B2Vm9sQnRuJykuY2xpY2soKSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDkwMCk7CiAgICBjb25zdCBiYWNrID0gYXdhaXQgc25hcCgpOwogICAgYXNzZXJ0LmVxdWFsKGJhY2suY2hpcCwgJ3RydWUnLCAndGhlIGNoaXAgaXMgb24gYWdhaW46ICcgKyBKU09OLnN0cmluZ2lmeShiYWNrKSk7CiAgICBhc3NlcnQuZXF1YWwoYmFjay5uYW1lZCwgYmFjay5zbGlkZXIsICd3aXRoIHRoZSBtZW1vcnkgb24gdGhlIGxpbmUgbmFtZXMgdGhlIHZvbHVtZSBpbiBwbGF5OiAnICsgSlNPTi5zdHJpbmdpZnkoYmFjaykpOwogICAgY29uc29sZS5sb2coJ29rIC0gb2ZmICcgKyBKU09OLnN0cmluZ2lmeShvZmYudGV4dCkgKyAnIHwgYmFjayBvbiAnICsgSlNPTi5zdHJpbmdpZnkoYmFjay50ZXh0KSk7CiAgfSBmaW5hbGx5IHsgYXdhaXQgYnIuY2xvc2UoKTsgc3J2LmNsb3NlKCk7IH0KfSkoKS5jYXRjaCgoZSkgPT4geyBjb25zb2xlLmVycm9yKCdGQUlMICcgKyBlLm1lc3NhZ2UpOyBwcm9jZXNzLmV4aXQoMSk7IH0pOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14779-the-remembered-line-follows-the-memory-switch.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14779-the-remembered-line-follows-the-memory-switch.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
<script src="app-1.cd4fdbe35a.js"></script>
app-1.cd4fdbe35a.js cd4fdbe35a
var CACHE = "vp-shell-v33";
| [queue.md](lane-notes/queue.md) | 30 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
"""
