# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 3d6998188d5a364f45f3f8244cf1f5d8e025eccc02c1a2d0655653a1c55fae5e 0bc5ace5e81570bf841efeb9e05d6f46b78a6922d9390792d7f99b69f9152aaf"
HUNKS_0 = "index.html 1 570"
WHOLEFILE_1 = "app-3.4b461f1a05.js absent ccb5653ad597862979d07966a23a56df9c41b8bc3368f1c81195b2f3c364d15c"
WHOLEFILE_2 = "scripts/bundles.manifest f09ec4ac87ad7c7d07ce9a9a45efbb1bc69dfea2719ef4adff04dcdf13cec89f 2c4ef854346c43d37b3d26538fff4fd0aec00970a649ee69095b01982c3f50ce"
WHOLEFILE_3 = "tests/round14328-the-local-file-quality-note-speaks-the-page-language.browser.cjs absent f55e85c9a98b6ad1b5b0af383be7c068067848b1296d7ba3d838bedd3f1b5840"
BASEFILE_4 = "docs/lane-notes/w16.md 2b6ae6d9a0ae5ef70af06ad6ddb96af2d285e9a592667327b82d8106feba6418"
HUNKS_4 = "docs/lane-notes/w16.md 1 2148"
WHOLEFILE_5 = "docs/lane-notes.md 3df2ec4809a66ced5c65778a9a643d139eb5f35771076e82c62679bb22a91fc9 8c0bdc093727d23f690a209ef4b9d0229b34c4e836667137b402b9acf382505e"
HUNKS_5 = "docs/lane-notes.md 1 1573"
BASEFILE_6 = "rounds/NUMBERS.md 7c0fbddfc4dcf1e2ed35fe7a36b4d0b98241bd41ffb144e1a5c1417239517cab"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 4926e6a86..3fc17f537 100644
--- a/index.html
+++ b/index.html
@@ -5444,7 +5444,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
 })();
 </script>
 <script src="app-2.8a94e804b2.js"></script>
-<script src="app-3.fe3708dc58.js"></script>
+<script src="app-3.4b461f1a05.js"></script>
 <script>
 /* Picture-in-Picture for local files, where the browser allows it. The YouTube iframe cannot be
    detached into PiP by another site (browser security), so YouTube videos keep using YouTube's own
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w16.md b/docs/lane-notes/w16.md
index 0c7feeafe..fdf99dc6d 100644
--- a/docs/lane-notes/w16.md
+++ b/docs/lane-notes/w16.md
@@ -1768,3 +1768,21 @@ An earlier attempt at this surface tried to fix a nameless dialog and was abando
 set `aria-label`, so the palette was named all along, and the guard - written to require the dialog's name to equal its
 visible title - caught that the moment it ran. The lesson is the one this lane keeps meeting: the source reading narrows the
 field, and only the run says whether there is a defect.
+
+## The local-file quality note speaks the page language
+
+Measured on the page at 390x844 with the page in Hindi, playing a video from the device: the quality card steps aside for the
+file (`paintLocalCards13997()`), and the note that takes its place read "Quality choices are only for YouTube videos." in
+English. The sentence is static markup in index.html, the paint only unhid it, and the translation table has had both
+languages for that exact sentence all along - nothing ever asked it. Gujarati is the same.
+
+The note now writes its sentence through `T()` every time the paint runs, and the paint is registered in the relabel list so
+a language switch while the note is showing repaints it instead of leaving the old language on screen.
+
+How the seam was swept, and the trap in it: the page was scanned in Hindi and Gujarati across rest, the Search palette, the
+downloader's error and bad-URL states, queue and history, share and help sheets, playback, the mini player and a running
+sleep timer, and every one of those was already translated. The static half - every `T("...")` string compared against the
+translation table - is what has to be read carefully: keys arrive in the table both as `"English": ["hi", "gu"]` literals and
+as `TR_MSG["English"] = [...]` assignments, and a diff that only knows the first form reported 69 missing strings where 26
+were real. Even then a missing entry is only a lead, not a defect: the sentence above was in the table and still reached the
+screen in English, because the element carrying it never asked for a translation.
"""
HUNK_5 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 1dd4cc08d..710991aed 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -42,7 +42,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 9 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 54 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
-| [w16.md](lane-notes/w16.md) | 95 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
+| [w16.md](lane-notes/w16.md) | 96 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
 | [w22.md](lane-notes/w22.md) | 12 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
F2 = base64.b64decode(r'''YXBwLTEuZWE1MzIwMjM2MS5qcyBlYTUzMjAyMzYxCmFwcC0yLjhhOTRlODA0YjIuanMgOGE5NGU4MDRiMgphcHAtMy40YjQ2MWYxYTA1LmpzIDRiNDYxZjFhMDUKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''Ly8gT24gYSBIaW5kaSBvciBHdWphcmF0aSBwYWdlLCBsb2FkaW5nIGEgdmlkZW8gZnJvbSB0aGUgZGV2aWNlIGxlYXZlcyBvbmUgRW5nbGlzaCBzZW50ZW5jZSBvbiBzY3JlZW46IHRoZSBxdWFsaXR5IGNhcmQKLy8gc3RlcHMgYXNpZGUgZm9yIHRoZSBmaWxlIGFuZCAjcWxMb2NhbE5vdGUgdGFrZXMgaXRzIHBsYWNlLCBhbmQgdGhhdCBub3RlJ3Mgc2VudGVuY2Ugd2FzIHRoZSBsaXRlcmFsIG1hcmt1cCBpbiBpbmRleC5odG1sIC0KLy8gIlF1YWxpdHkgY2hvaWNlcyBhcmUgb25seSBmb3IgWW91VHViZSB2aWRlb3MuIiAtIGJlY2F1c2UgcGFpbnRMb2NhbENhcmRzMTM5OTcoKSBvbmx5IHVuaGlkIGl0IGFuZCBuZXZlciB3cm90ZSBpdHMgdGV4dC4KLy8gVGhlIHRyYW5zbGF0aW9uIHRhYmxlIGhhcyBoYWQgYm90aCBsYW5ndWFnZXMgZm9yIHRoYXQgc2VudGVuY2UgYWxsIGFsb25nOyBub3RoaW5nIGV2ZXIgYXNrZWQgaXQuIFRoaXMgZ3VhcmQgbG9hZHMgYSByZWFsCi8vIGZpbGUgaW4gZWFjaCBsYW5ndWFnZSwgcmVxdWlyZXMgdGhlIG5vdGUgdG8gYmUgdmlzaWJsZSwgYW5kIHJlcXVpcmVzIGl0IHRvIGNhcnJ5IG5vIEVuZ2xpc2ggc2VudGVuY2UuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgY29uc3Qgbm90ZSA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdxbExvY2FsTm90ZScpOwogICAgaWYgKCFuKSByZXR1cm4gbnVsbDsKICAgIGNvbnN0IHIgPSBuLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpOwogICAgcmV0dXJuIHsgdGV4dDogKG4udGV4dENvbnRlbnQgfHwgJycpLnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKSwgaGlkZGVuOiBuLmhpZGRlbiwgc2hvd246ICEhbi5nZXRDbGllbnRSZWN0cygpLmxlbmd0aCwKICAgICAgdzogTWF0aC5yb3VuZChyLndpZHRoKSwgaDogTWF0aC5yb3VuZChyLmhlaWdodCksIHJvbGU6IG4uZ2V0QXR0cmlidXRlKCdyb2xlJykgfTsKICB9KTsKICAvLyBBbiBFbmdsaXNoIHNlbnRlbmNlIGlzIGEgcnVuIG9mIHR3byBvciBtb3JlIEFTQ0lJIHdvcmRzLiBBIHNpbmdsZSBib3Jyb3dlZCB3b3JkICgiWW91VHViZSIpIGlzIG5vdCB3aGF0IHRoaXMgaXMgYWJvdXQuCiAgY29uc3QgZW5nbGlzaFdvcmRzID0gKHQpID0+ICh0Lm1hdGNoKC9bQS1aYS16XXsyLH0vZykgfHwgW10pLmxlbmd0aDsKCiAgZm9yIChjb25zdCBsYW5nIG9mIFsnaGknLCAnZ3UnXSkgewogICAgYXdhaXQgYm9vdCgpOwogICAgYXdhaXQgcC5ldmFsdWF0ZSgobCkgPT4geyBjb25zdCBrID0gJ3ZwLXByZWZzLnYxJzsgY29uc3QgcHJlZnMgPSBKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKGspIHx8ICd7fScpOyBwcmVmcy5sYW5nID0gbDsgbG9jYWxTdG9yYWdlLnNldEl0ZW0oaywgSlNPTi5zdHJpbmdpZnkocHJlZnMpKTsgfSwgbGFuZyk7CiAgICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogMTIwMDAwIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMjAwKTsKICAgIGF3YWl0IHAuc2V0SW5wdXRGaWxlcygnI2xwRmlsZScsICcvdG1wL3Byb2JlLm1wNCcpOwogICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4geyBjb25zdCBuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3FsTG9jYWxOb3RlJyk7IHJldHVybiAhIShuICYmICFuLmhpZGRlbik7IH0sIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDgwMCk7CiAgICBjb25zdCBzID0gYXdhaXQgbm90ZSgpOwogICAgYXNzZXJ0Lm9rKHMsICd0aGUgbG9jYWwtZmlsZSBub3RlIGlzIG9uIHRoZSBwYWdlICgnICsgbGFuZyArICcpJyk7CiAgICBhc3NlcnQuZXF1YWwocy5oaWRkZW4sIGZhbHNlLCAndGhlIG5vdGUgaXMgc2hvd24gb25jZSBhIGRldmljZSBmaWxlIGlzIHBsYXlpbmcgKCcgKyBsYW5nICsgJyknKTsKICAgIGFzc2VydC5vayhzLnNob3duICYmIHMuaCA+IDAsICd0aGUgbm90ZSBpcyB2aXNpYmxlIG9uIHNjcmVlbiAoJyArIGxhbmcgKyAnKScpOwogICAgYXNzZXJ0Lm9rKHMudGV4dC5sZW5ndGggPiAwLCAndGhlIG5vdGUgaGFzIGEgc2VudGVuY2UgKCcgKyBsYW5nICsgJyknKTsKICAgIGFzc2VydC5vayhlbmdsaXNoV29yZHMocy50ZXh0KSA8PSAxLAogICAgICAndGhlIG5vdGUgaXMgaW4gdGhlIHBhZ2UgbGFuZ3VhZ2UsIG5vdCBFbmdsaXNoICgnICsgbGFuZyArICcpIC0gZ290ICcgKyBKU09OLnN0cmluZ2lmeShzLnRleHQpKTsKICAgIGNvbnNvbGUubG9nKGxhbmcgKyAnIG5vdGU9JyArIEpTT04uc3RyaW5naWZ5KHMudGV4dCkpOwogIH0KICBjb25zb2xlLmxvZygnUEFTUyB0aGUgbG9jYWwtZmlsZSBxdWFsaXR5IG5vdGUgc3BlYWtzIHRoZSBwYWdlIGxhbmd1YWdlLCBpbiBIaW5kaSBhbmQgR3VqYXJhdGknKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14328-the-local-file-quality-note-speaks-the-page-language.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14328-the-local-file-quality-note-speaks-the-page-language.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
<script src="app-3.fe3708dc58.js"></script>
app-3.fe3708dc58.js fe3708dc58
| [w16.md](lane-notes/w16.md) | 95 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
"""

# The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE.
WHOLEFILE_9 = "app-3.fe3708dc58.js 4bbd3d0b47d5d1a3bf6c8754ee4e11028266e60be1c93fa31c76eb27b18b2c7d absent"

BASEFILE_10 = "package.json 9206221eb90a24016cbe44f9f8e8f982c3f59e21adee1d6bbad00c72a6a3a7e1"
WHOLEFILE_10 = "package.json 9206221eb90a24016cbe44f9f8e8f982c3f59e21adee1d6bbad00c72a6a3a7e1 ba728fcbb93b915efdb0d241ab45d4c1c8fb8bfd472dceed96284768000dd119"

REMOVED_BY_LANDING = r"""
  "version": "89.6.0",
"""
