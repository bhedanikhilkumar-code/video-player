# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "docs/lane-notes/launching.md 5f4c9f039e815e5cbb06d63a93dd763304a0eca7d7dd08de6ff1cc4a1c380aca"
HUNKS_0 = "docs/lane-notes/launching.md 1 1466"
WHOLEFILE_1 = "docs/lane-notes.md 4e3d841cd32f3d18fa3dea872b48f6449e850bf0b42c1d5926220b10a3de2f6c ad2d8bfb67a07fe20426e5ed17882237ff2d844b3af9063718bfba0a3581b13a"
HUNKS_1 = "docs/lane-notes.md 2 3059"
WHOLEFILE_2 = "tests/round14182-unsigned-tags-are-named.test.cjs absent 7d69ac778c19d6a77c013b8c875e571b4e8f11d10cd7531ad453394d5005034d"
WHOLEFILE_3 = "scripts/land.py 8e157b0a3c10001a3ea6d39acc4db5baf2d8bb1db7a4728b91eae4a7ebf69bb7 9aafdcdc8218d49b1e7ced8e39d1ad896f3dee52fd802e65eb6eceda7fad2045"
HUNKS_3 = "scripts/land.py 1 884"
BASEFILE_4 = "rounds/NUMBERS.md 17e505d9a132ae9c3c54885fcae866a10eae08089a001690fc817d7970dc0ada"
HUNKS_4 = "rounds/NUMBERS.md 1 641"
HUNK_0 = r"""
diff --git a/docs/lane-notes/launching.md b/docs/lane-notes/launching.md
index 40f065781..6b4fcd256 100644
--- a/docs/lane-notes/launching.md
+++ b/docs/lane-notes/launching.md
@@ -754,3 +754,14 @@ The row now names both, in English, Hindi and Gujarati, and no key changes.
 Two readings of this came before the right one, both from the toast queue: a toast that is already on screen queues the
 next one, so a probe that presses a key straight after loading a file reads the previous note and calls the key dead. Wait
 for the toast to leave the screen before pressing, then watch the node.
+
+## Tags cut unsigned, and why
+
+Two versions on main are annotated tags that are **unsigned**: v83.1 (round 14138) and v83.9 (round 14172). Both were cut on a
+box that has no signing key, so the landing fell back to the annotated tag through the API - the fallback release-version.mjs
+allows, on a commit that is Verified. They are listed here because a release trail that does not say this reads as if every tag
+had been signed, and the next lane inherits the assumption rather than the fact.
+
+The rule going forward is unchanged: **every new version is cut signed**, by a lane whose box holds the key. A lane with no
+signing key does not declare a version - it lands as tooling, or it leaves the version to a lane that can sign. The landing says
+so out loud when it cannot sign ("the tag X is cut unsigned", with the reason), so this list cannot grow silently.
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 415381d62..0e365bc4b 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -39,7 +39,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [queue.md](lane-notes/queue.md) | 19 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, what this lane ruled out, and two rules it paid for. |
 | [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 128 | The moment list and the markers a person adds, the notes text, and the lyric lines: what each surface promises, the instrument notes for driving these cards, and the clear that claimed a clear over words the store still held. The note's 600 limit and the three instrument lessons that cost rounds before they landed. |
 
-| [launching.md](lane-notes/launching.md) | 35 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
+| [launching.md](lane-notes/launching.md) | 36 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
 | [stacks.md](lane-notes/stacks.md) | 9 | Stacks: two rounds in one landing - the shapes that landed, and the three gates that stopped the fleet's first lane stack. |
 | [timers.md](lane-notes/timers.md) | 48 | The timers and reminders: the sleep timer, the break reminder, the Take a break chip, the stall watch and the snooze - what each one does when the time it promises arrives. |
 | [w16.md](lane-notes/w16.md) | 88 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
@@ -49,7 +49,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w31.md](lane-notes/w31.md) | 1 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 2 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
 | [w28.md](lane-notes/w28.md) | 1 | Playback settings truth: whether the Speed card reaches the file that is playing, what the local speed setter owns, and the four card controls that wrote the preference themselves. |
-The rows above sum to 2505 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
+The rows above sum to 2506 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
 `awk -F'|' '/^\| \[/{gsub(/ /,"",$3); s+=$3} END {print s}' docs/lane-notes.md`. A row's number is meant to be the
 number of `## ` headings in its file, `grep -c '^## ' docs/lane-notes/<file>`, and a lane that appends a section
 raises its row and this total with it. Whether each row still matches its file is a separate check, and this line
"""
HUNK_3 = r"""
diff --git a/scripts/land.py b/scripts/land.py
index f42d1c594..f14fdb3f6 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -10095,7 +10095,7 @@ def main():
                     help='do not run the node guards that name a file this landing touches. They cost a few seconds '
                          'each and catch the rot the gate does not: a guard that names a file you changed and no longer '
                          'passes.')
-    ap.add_argument('--commits', metavar='JSON',
+    ap.add_argument('--commits', metavar='PLAN_FILE',
                     help='a JSON list of {message_file, files}: commit this round as one commit per entry, in order, under one gate, one sample and one merge')
     ap.add_argument('--stack', action='store_true',
                     help='land several rounds as one stack: a separate commit per round on one branch, one gate, one pull '
"""
HUNK_4 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 77af255af..452bdf952 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2445,3 +2445,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14175 | w14 | 2026-12-25 | Round 14175 (w14): two waits name the row they waited for |
 | 14176 | w14 | 2026-12-25 | Round 14176 (w14): the note and toast waits say which note they waited for |
 | 14174 | w6 | 2026-12-25 | Round 14174 (w6): the caps that were still typed read their constants |
+| 14182 | w4 | 2026-12-25 | Round 14182 (w4): the release trail names the tags that were cut unsigned, and why |
"""
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDIwCi8vIFJvdW5kIDE0MTgyICh3NCksIHRvb2xpbmc6IHRoZSByZWxlYXNlIHRyYWlsIG5hbWVzIHRoZSB0YWdzIHRoYXQgd2VyZSBjdXQgdW5zaWduZWQsIHdpdGggdGhlIHJlYXNvbiwgYW5kIHRoZSBydWxlIGZvciB0aGUgbmV4dCBvbmUuCi8vCi8vIG1haW4ncyBmaW5kOiB2ODMuMSAoMTQxMzgpIGFuZCB2ODMuOSAoMTQxNzIpIGFyZSBhbm5vdGF0ZWQgdGFncyB0aGF0IGFyZSB1bnNpZ25lZCwgYmVjYXVzZSB0aGUgYm94IHRoZXkgd2VyZSBjdXQgb24gaGFzIG5vIHNpZ25pbmcKLy8ga2V5LiBOb3RoaW5nIGluIHRoZSB0cmVlIHNhaWQgc28sIHNvIHRoZSByZWxlYXNlIHRyYWlsIHJlYWQgYXMgaWYgZXZlcnkgdGFnIGhhZCBiZWVuIHNpZ25lZC4gVGhpcyBndWFyZCByZWFkcyB0aGUgc2VjdGlvbiB0aGF0Ci8vIHNheXMgaXQgYW5kIGNoZWNrcyBpdCBhZ2FpbnN0IHRoZSB0YWdzIHRoYXQgYXJlIGFjdHVhbGx5IG9uIG9yaWdpbjogZXZlcnkgdmVyc2lvbiB0aGUgc2VjdGlvbiBsaXN0cyBpcyBhIHJlYWwgdmVyc2lvbiB0YWcsIGFuZAovLyB0aGUgc2VjdGlvbiBzdGF0ZXMgdGhlIHJlYXNvbiBhbmQgdGhlIHJ1bGUgdGhhdCB0aGUgbmV4dCB2ZXJzaW9uIGlzIGN1dCBzaWduZWQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCB7IGV4ZWNTeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLnJlc29sdmUocHJvY2Vzcy5hcmd2WzJdIHx8IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKY29uc3QgRE9DID0gcGF0aC5qb2luKFJPT1QsICdkb2NzJywgJ2xhbmUtbm90ZXMnLCAnbGF1bmNoaW5nLm1kJyk7CmNvbnN0IHRleHQgPSBmcy5yZWFkRmlsZVN5bmMoRE9DLCAndXRmOCcpOwoKLy8gQS4gVGhlIHNlY3Rpb24gZXhpc3RzIGFuZCBuYW1lcyB0aGUgdHdvIHRhZ3Mgd2l0aCB0aGUgcmVhc29uLCBpbiB0aGUgcmVhc29uJ3Mgb3duIHdvcmRzLgpjb25zdCBzZWN0aW9uID0gKHRleHQuc3BsaXQoL14jKyAvbSkuZmluZCgocykgPT4gL2N1dCB1bnNpZ25lZC9pLnRlc3QocykgJiYgL3Y4M1wuLy50ZXN0KHMpKSB8fCAnJyk7CmFzc2VydC5vayhzZWN0aW9uLCAnZG9jcy9sYW5lLW5vdGVzL2xhdW5jaGluZy5tZCBuYW1lcyBubyB1bnNpZ25lZCB0YWcgd2l0aCBpdHMgcmVhc29uJyk7CmZvciAoY29uc3QgdGFnIG9mIFsndjgzLjEnLCAndjgzLjknXSkgewogIGFzc2VydC5tYXRjaChzZWN0aW9uLCBuZXcgUmVnRXhwKHRhZy5yZXBsYWNlKCcuJywgJ1xcLicpKSwgJ3RoZSBzZWN0aW9uIGRvZXMgbm90IG5hbWUgJyArIHRhZyk7Cn0KYXNzZXJ0Lm1hdGNoKHNlY3Rpb24sIC9ubyBzaWduaW5nIGtleS9pLCAndGhlIHNlY3Rpb24gZG9lcyBub3Qgc2F5IHdoeSB0aGUgdGFncyBhcmUgdW5zaWduZWQnKTsKLy8gQi4gVGhlIHJ1bGUgZm9yIHRoZSBuZXh0IHZlcnNpb24sIHNvIHRoZSBsaXN0IGlzIGEgcmVjb3JkIGFuZCBub3QgYSBwZXJtaXNzaW9uLgphc3NlcnQubWF0Y2goc2VjdGlvbiwgL3NpZ25lZC9pLCAndGhlIHNlY3Rpb24gZG9lcyBub3Qgc2F5IHRoYXQgdGhlIG5leHQgdmVyc2lvbiBpcyBjdXQgc2lnbmVkJyk7Ci8vIEMuIEV2ZXJ5IHZlcnNpb24gdGhlIHNlY3Rpb24gbGlzdHMgaXMgYSByZWFsIHRhZyBvbiBvcmlnaW4gLSBhIGxpc3Qgb2YgdGFncyB0aGF0IGRvIG5vdCBleGlzdCBpcyBhIHN0b3J5LCBub3QgYSByZWNvcmQuCmNvbnN0IGxpc3RlZCA9IEFycmF5LmZyb20obmV3IFNldCgoc2VjdGlvbi5tYXRjaCgvdlxkK1wuXGQrL2cpIHx8IFtdKSkpOwphc3NlcnQub2sobGlzdGVkLmxlbmd0aCA+PSAyLCAndGhlIHNlY3Rpb24gbGlzdHMgZmV3ZXIgdGhhbiB0d28gdmVyc2lvbnM6ICcgKyBKU09OLnN0cmluZ2lmeShsaXN0ZWQpKTsKbGV0IHRhZ3MgPSBuZXcgU2V0KCk7CnRyeSB7CiAgY29uc3Qgb3V0ID0gZXhlY1N5bmMoJ2dpdCBscy1yZW1vdGUgLS10YWdzIG9yaWdpbicsIHsgY3dkOiBST09ULCBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiA2MDAwMCB9KTsKICB0YWdzID0gbmV3IFNldChvdXQuc3BsaXQoJ1xuJykubWFwKChsKSA9PiAobC5zcGxpdCgncmVmcy90YWdzLycpWzFdIHx8ICcnKS5yZXBsYWNlKCdee30nLCAnJykudHJpbSgpKS5maWx0ZXIoQm9vbGVhbikpOwp9IGNhdGNoIChlKSB7CiAgY29uc29sZS5lcnJvcigndGhlIGd1YXJkIGNvdWxkIG5vdCByZWFkIHRoZSB0YWdzIG9uIG9yaWdpbjogJyArIFN0cmluZyhlLm1lc3NhZ2UgfHwgZSkuc2xpY2UoMCwgMjAwKSk7CiAgcHJvY2Vzcy5leGl0KDEpOwp9CmNvbnN0IGFic2VudCA9IGxpc3RlZC5maWx0ZXIoKHQpID0+ICF0YWdzLmhhcyh0KSk7CmFzc2VydC5kZWVwRXF1YWwoYWJzZW50LCBbXSwgJ3RoZSBzZWN0aW9uIG5hbWVzIHZlcnNpb25zIHRoYXQgYXJlIG5vdCB0YWdzIG9uIG9yaWdpbjogJyArIEpTT04uc3RyaW5naWZ5KGFic2VudCkpOwoKLy8gRC4gVGhlIGZsYWcncyBoZWxwIG5hbWVzIGEgZmlsZSwgbm90IGEgSlNPTiBzdHJpbmc6IHRoZSBtZXRhdmFyIHNhaWQgSlNPTiBhbmQgYSBsYW5lIHJlYWQgaXQgYXMgInBhc3MgdGhlIEpTT04gaXRzZWxmIi4KY29uc3QgaGVscCA9IGV4ZWNTeW5jKCdweXRob24zIHNjcmlwdHMvbGFuZC5weSAtLWhlbHAnLCB7IGN3ZDogUk9PVCwgZW5jb2Rpbmc6ICd1dGY4JywgdGltZW91dDogMTIwMDAwIH0pOwphc3NlcnQubWF0Y2goaGVscCwgLy0tY29tbWl0cyBQTEFOX0ZJTEUvLCAndGhlIGhlbHAgc3RpbGwgbGFiZWxzIC0tY29tbWl0cyBhcyBKU09OLCB3aGljaCByZWFkcyBhcyAicGFzcyB0aGUgSlNPTiB0ZXh0IjogJyArCiAgKGhlbHAuc3BsaXQoJ1xuJykuZmlsdGVyKChsKSA9PiBsLmluY2x1ZGVzKCctLWNvbW1pdHMnKSkuam9pbignIHwgJykgfHwgJ25vIGxpbmUgbmFtZXMgLS1jb21taXRzJykpOwoKY29uc29sZS5sb2coJ1BBU1MgdGhlIHJlbGVhc2UgdHJhaWwgbmFtZXMgdjgzLjEgYW5kIHY4My45IGFzIGN1dCB1bnNpZ25lZCwgYW5kIHNheXMgd2h5Jyk7CmNvbnNvbGUubG9nKCdQQVNTIC0tY29tbWl0cyBuYW1lcyBhIHBsYW4gRklMRSBpbiBpdHMgaGVscCwgc28gYSBsYW5lIGNhbm5vdCByZWFkIGl0IGFzIEpTT04gdGV4dCcpOwpjb25zb2xlLmxvZygnUEFTUyB0aGUgc2VjdGlvbiBzdGF0ZXMgdGhhdCB0aGUgbmV4dCB2ZXJzaW9uIGlzIGN1dCBzaWduZWQnKTsKY29uc29sZS5sb2coJ1BBU1MgZXZlcnkgdmVyc2lvbiB0aGUgc2VjdGlvbiBsaXN0cyBpcyBhIHRhZyB0aGF0IGV4aXN0cyBvbiBvcmlnaW4gKCcgKyBsaXN0ZWQuam9pbignLCAnKSArICcpJyk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14182-unsigned-tags-are-named.test.cjs') or '.', exist_ok=True)
io.open('tests/round14182-unsigned-tags-are-named.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
    ap.add_argument('--commits', metavar='JSON',
The rows above sum to 2505 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
| [launching.md](lane-notes/launching.md) | 35 | Launching a landing and knowing it finished: the 120-second call cap, `VP_CALL_BUDGET`, the detached process question, and how a lane reads what its landing did. |
"""
