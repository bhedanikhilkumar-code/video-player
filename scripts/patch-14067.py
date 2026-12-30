# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md bf3c97c054925e5b41ba9dbe6fc277cc6357267c3196c9ff1011ebac4b42f290"
HUNKS_0 = "rounds/NUMBERS.md 1 703"
WHOLEFILE_1 = "scripts/land.py fe31c157ebbcfdd92e660377e8ca57d358b5822574594c2793ff0b71bd78b41e f13efd6667e15a1353f2c50639274a597bff5c2e36f978f14fbaecb9f8641459"
HUNKS_1 = "scripts/land.py 2 1494"
WHOLEFILE_2 = "tests/round14067-relink-drop.test.cjs absent 94c2b6125c5dbb5f9923b225d67fd183de3563a62d87c117c9d7a260b6dcd031"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index b1edce27b..6e67ac834 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2355,3 +2355,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14061 | w3-storage | 2026-12-25 | Round 14061 (w3-storage): a damaged notes store is copied before a note replaces it |
 | 14070 | w11 | 2026-12-25 | Round 14070: fifteen Hindi rows name the queue क्यू while Gujarati says कतार |
 | 14072 | w14 | 2026-12-25 | Round 14072 (w14): a wording wait that times out says which sentence it waited for |
+| 14067 | w4 | 2026-12-25 | Round 14067 (w4): a bundle the relink renamed is not a file the landing dropped |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 9e3696f56..400b03099 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -396,6 +396,23 @@ def still_present(tree_paths, deleted):
     return [d for d in (deleted or ()) if d in present]
 
 
+BUNDLE_SLOT = re.compile(r'^(app-\d+)\.[0-9a-f]+\.js$')
+
+
+def relinked_away(path, present):
+    """Whether this path is a bundle the relink renamed: the commit carries the same app-N slot under another hash.
+
+    Round 14067 (w4), from main and w12's 14032: a re-apply relinks the bundle, so the name in the plan is not the name in
+    the commit. The round's bundle IS in the commit - it is the hash that changed - and calling that a dropped file aborted a
+    correct landing twice on the same round.
+    """
+    m = BUNDLE_SLOT.match(path or '')
+    if not m:
+        return False
+    slot = m.group(1) + '.'
+    return any(p.startswith(slot) and p != path and BUNDLE_SLOT.match(p) for p in (present or ()))
+
+
 def absent_paths(tree_paths, files, deleted=()):
     """The paths a landing was handed that its own commit does not carry.
 
@@ -409,7 +426,8 @@ def absent_paths(tree_paths, files, deleted=()):
     """
     present = set(tree_paths or ())
     gone = set(deleted or ())
-    return [f for f in (files or ()) if f not in present and f not in gone]
+    return [f for f in (files or ())
+            if f not in present and f not in gone and not relinked_away(f, present)]
 
 
 def commit_tree_paths(tree_sha, tok):
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDIwCi8vIFJvdW5kIDE0MDY3ICh3NCksIHRvb2xpbmc6IGEgYnVuZGxlIHRoZSByZWxpbmsgcmVuYW1lZCBpcyBub3QgYSBmaWxlIHRoZSBsYW5kaW5nIGRyb3BwZWQuCi8vCi8vIG1haW4ncyBmaW5kLCBmcm9tIHcxMidzIDE0MDMyOiB0aGUgbWVyZ2UtY29uZmxpY3QgcGF0aCByZS1hcHBsaWVzIHRoZSByb3VuZCwgdGhlIHJlLWFwcGx5IHJlbGlua3MgdGhlIGJ1bmRsZSwgYW5kIHRoZSBjb21taXQKLy8gdGhlbiBjYXJyaWVzIGFwcC0xLjxuZXc+LmpzIHdoaWxlIHRoZSBwbGFuIG5hbWVkIGFwcC0xLjxvbGQ+LmpzLiBhYnNlbnRfcGF0aHMoKSByZXBvcnRlZCB0aGUgcm91bmQncyBvd24gYnVuZGxlIGFzIG1pc3NpbmcgYW5kCi8vIGEgY29ycmVjdCBsYW5kaW5nIGFib3J0ZWQuIFRoaXMgZHJpdmVzIGFic2VudF9wYXRocyAtIHRoZSBjaGVjayB0aGUgcG9zdC1jb21taXQgc3RlcCBjYWxscyAtIHdpdGggdGhlIHJlbmFtZWQgYnVuZGxlLCB3aXRoIGEKLy8gZmlsZSB0aGF0IGlzIHJlYWxseSBtaXNzaW5nLCBhbmQgd2l0aCB0aGUgQUNDRVBUIGNhc2Ugd2hlcmUgZXZlcnl0aGluZyB0aGUgcGxhbiBuYW1lZCBpcyBpbiB0aGUgY29tbWl0Lgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgeyBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCBST09UID0gcGF0aC5yZXNvbHZlKHByb2Nlc3MuYXJndlsyXSB8fCBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7CmNvbnN0IExBTkQgPSBwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpOwoKY29uc3QgRFJJVkVSID0gU3RyaW5nLnJhd2AKaW1wb3J0IGltcG9ydGxpYi51dGlsLCBqc29uLCBzeXMKCnNwZWMgPSBpbXBvcnRsaWIudXRpbC5zcGVjX2Zyb21fZmlsZV9sb2NhdGlvbignbGFuZCcsIHN5cy5hcmd2WzFdKQpsYW5kID0gaW1wb3J0bGliLnV0aWwubW9kdWxlX2Zyb21fc3BlYyhzcGVjKQpzcGVjLmxvYWRlci5leGVjX21vZHVsZShsYW5kKQoKb3V0ID0geydoYXNfaGVscGVyJzogaGFzYXR0cihsYW5kLCAncmVsaW5rZWRfYXdheScpIGFuZCBoYXNhdHRyKGxhbmQsICdhYnNlbnRfcGF0aHMnKX0KaWYgb3V0WydoYXNfaGVscGVyJ106CiAgICB0cmVlID0gWydpbmRleC5odG1sJywgJ2FwcC0xLjliZDQ3YzM5MWMuanMnLCAnYXBwLTIuN2QzMzZjNDFhOC5qcycsICdyb3VuZHMvTlVNQkVSUy5tZCddCiAgICBvdXRbJ3JlbGlua2VkJ10gPSBsYW5kLmFic2VudF9wYXRocyh0cmVlLCBbJ2luZGV4Lmh0bWwnLCAnYXBwLTEuMmJiY2FhMzgxYy5qcycsICdyb3VuZHMvTlVNQkVSUy5tZCddKQogICAgb3V0WydyZWFsbHlfbWlzc2luZyddID0gbGFuZC5hYnNlbnRfcGF0aHModHJlZSwgWydpbmRleC5odG1sJywgJ2RvY3MvZ29uZS5tZCddKQogICAgb3V0WydhbGxfcHJlc2VudCddID0gbGFuZC5hYnNlbnRfcGF0aHModHJlZSwgWydpbmRleC5odG1sJywgJ2FwcC0xLjliZDQ3YzM5MWMuanMnXSkKICAgIG91dFsncmVuYW1lZF9vdGhlcl9zbG90J10gPSBsYW5kLmFic2VudF9wYXRocyh0cmVlLCBbJ2FwcC0zLmFhYWFhYWFhYWEuanMnXSkKICAgIG91dFsnZGVsZXRlZF9vayddID0gbGFuZC5hYnNlbnRfcGF0aHModHJlZSwgWydhcHAtMS4yYmJjYWEzODFjLmpzJ10sIFsnYXBwLTEuMmJiY2FhMzgxYy5qcyddKQplbHNlOgogICAgb3V0LnVwZGF0ZSh7J3JlbGlua2VkJzogTm9uZSwgJ3JlYWxseV9taXNzaW5nJzogTm9uZSwgJ2FsbF9wcmVzZW50JzogTm9uZSwKICAgICAgICAgICAgICAgICdyZW5hbWVkX290aGVyX3Nsb3QnOiBOb25lLCAnZGVsZXRlZF9vayc6IE5vbmV9KQpwcmludChqc29uLmR1bXBzKG91dCkpCmA7Cgpjb25zdCBydW4gPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1CJywgJy1jJywgRFJJVkVSLCBMQU5EXSwgeyBjd2Q6IFJPT1QsIGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDYwMDAwIH0pOwppZiAocnVuLnN0YXR1cyAhPT0gMCkgewogIGNvbnNvbGUubG9nKCdGQUlMIHRoZSBwb3N0LWNvbW1pdCBjaGVjayBjb3VsZCBub3QgYmUgZHJpdmVuIDo6ICcgKyAoKHJ1bi5zdGRlcnIgfHwgJycpICsgKHJ1bi5zdGRvdXQgfHwgJycpKS5zcGxpdCgnXG4nKS5maWx0ZXIoQm9vbGVhbikuc2xpY2UoLTMpLmpvaW4oJyB8ICcpKTsKICBwcm9jZXNzLmV4aXQoMSk7Cn0KY29uc3QgciA9IEpTT04ucGFyc2UocnVuLnN0ZG91dC50cmltKCkuc3BsaXQoJ1xuJykuZmlsdGVyKChsKSA9PiBsLnRyaW0oKS5zdGFydHNXaXRoKCd7JykpLnBvcCgpKTsKbGV0IGZhaWxlZCA9IDA7CmNvbnN0IGNoZWNrID0gKG5hbWUsIGZuKSA9PiB7IHRyeSB7IGZuKCk7IGNvbnNvbGUubG9nKCdQQVNTICcgKyBuYW1lKTsgfSBjYXRjaCAoZSkgeyBmYWlsZWQrKzsgY29uc29sZS5sb2coJ0ZBSUwgJyArIG5hbWUgKyAnIDo6ICcgKyBlLm1lc3NhZ2UpOyB9IH07CgpjaGVjaygnYSBidW5kbGUgdGhlIHJlbGluayByZW5hbWVkIGlzIG5vdCBhIGRyb3BwZWQgZmlsZScsICgpID0+IHsKICBhc3NlcnQuZXF1YWwoci5oYXNfaGVscGVyLCB0cnVlLCAndGhlIGxhbmRpbmcgaGFzIG5vIHJlbGlua2VkX2F3YXknKTsKICBhc3NlcnQuZGVlcEVxdWFsKHIucmVsaW5rZWQsIFtdLCAnaXQgc3RpbGwgY2FsbHMgdGhlIHJvdW5kXCdzIG93biBidW5kbGUgbWlzc2luZzogJyArIEpTT04uc3RyaW5naWZ5KHIucmVsaW5rZWQpKTsKfSk7CgpjaGVjaygnYSBmaWxlIHRoYXQgaXMgcmVhbGx5IG1pc3NpbmcgaXMgc3RpbGwgbmFtZWQnLCAoKSA9PiB7CiAgYXNzZXJ0LmRlZXBFcXVhbChyLnJlYWxseV9taXNzaW5nLCBbJ2RvY3MvZ29uZS5tZCddLCAnaXQgYW5zd2VyZWQgJyArIEpTT04uc3RyaW5naWZ5KHIucmVhbGx5X21pc3NpbmcpKTsKfSk7CgpjaGVjaygnYSBidW5kbGUgdW5kZXIgYW5vdGhlciBzbG90IGlzIHN0aWxsIG5hbWVkJywgKCkgPT4gewogIGFzc2VydC5kZWVwRXF1YWwoci5yZW5hbWVkX290aGVyX3Nsb3QsIFsnYXBwLTMuYWFhYWFhYWFhYS5qcyddLCAnaXQgYW5zd2VyZWQgJyArIEpTT04uc3RyaW5naWZ5KHIucmVuYW1lZF9vdGhlcl9zbG90KSk7Cn0pOwoKY2hlY2soJ2EgY29tbWl0IHRoYXQgY2FycmllcyBldmVyeXRoaW5nIHRoZSBwbGFuIG5hbWVkIEFDQ0VQVFMnLCAoKSA9PiB7CiAgYXNzZXJ0LmRlZXBFcXVhbChyLmFsbF9wcmVzZW50LCBbXSwgJ2l0IGFuc3dlcmVkICcgKyBKU09OLnN0cmluZ2lmeShyLmFsbF9wcmVzZW50KSk7Cn0pOwoKY2hlY2soJ2EgcGF0aCB0aGUgcm91bmQgZGVsZXRlcyBpcyBub3QgbWlzc2luZycsICgpID0+IHsKICBhc3NlcnQuZGVlcEVxdWFsKHIuZGVsZXRlZF9vaywgW10sICdpdCBhbnN3ZXJlZCAnICsgSlNPTi5zdHJpbmdpZnkoci5kZWxldGVkX29rKSk7Cn0pOwoKaWYgKGZhaWxlZCkgeyBjb25zb2xlLmxvZygnRkFJTEVEICcgKyBmYWlsZWQgKyAnIGNoZWNrKHMpJyk7IHByb2Nlc3MuZXhpdCgxKTsgfQo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14067-relink-drop.test.cjs') or '.', exist_ok=True)
io.open('tests/round14067-relink-drop.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
    return [f for f in (files or ()) if f not in present and f not in gone]
"""
