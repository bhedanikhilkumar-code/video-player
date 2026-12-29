# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 9424a2116183306eb3fc17b2bb642cd602cd69a02b9b4dc2187bce978999fef3"
HUNKS_0 = "rounds/NUMBERS.md 1 633"
WHOLEFILE_1 = "scripts/land.py bc294805990a4ad48c0bc5f49810b8b55cd80cca778b078d91fd01af2592ff38 415f96eea3265e55a82ca148399ccc511f5b8e268e023a55f91c7837cee1602f"
HUNKS_1 = "scripts/land.py 2 4181"
WHOLEFILE_2 = "tests/round14068-files-drop.test.cjs absent 6c73e5494249ff53675d2eb86da496f46d47b2d7cdc2252f8dff48d8727b94c5"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 46d9eafbe..d67b0f72a 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2365,3 +2365,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14065 | w9-notes | 2026-12-25 | Round 14065 (w9): the refused-store sentence is said once |
 | 14066 | downloader | 2026-12-25 | Round 14066 (downloader): the link panel's controls are in the feature finder |
 | 14083 | w19 | 2026-12-25 | Round 14083: clearing the download history asks first |
+| 14068 | w4 | 2026-12-25 | Round 14068 (w4): a tooling round may drop a files entry without a version |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 959aebcb8..e4c8b5248 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -2705,6 +2705,40 @@ def version_in_tree(root):
         return None
 
 
+def package_json_only_drops_a_files_entry(root, base):
+    """Whether this tree's package.json differs from the base's only by dropping entries from "files".
+
+    Round 14068 (w4), from main and w20's _redirects fix: a tooling round may need to take an entry OUT of "files" - the field
+    that decides what gets published - and that is not a version. The refusal exists because declaring package.json used to mean
+    cutting a version for a change nobody can see; a diff that leaves the version line (and every other key) alone does not.
+
+    Everything is compared, not sampled: the two bodies with "files" removed must be equal, and "files" may only shrink by removal.
+    A bump, an added entry, a reordered or reformatted key - anything that makes the two bodies differ - is not this case.
+    """
+    try:
+        with open(os.path.join(root, 'package.json'), encoding='utf-8') as fh:
+            now = json.load(fh)
+    except (OSError, ValueError):
+        return False
+    was_raw = subprocess.run(['git', 'show', '%s:package.json' % base], cwd=root, capture_output=True, text=True)
+    if was_raw.returncode != 0:
+        return False
+    try:
+        was = json.loads(was_raw.stdout)
+    except ValueError:
+        return False
+    if not isinstance(now, dict) or not isinstance(was, dict):
+        return False
+    now_files, was_files = now.get('files'), was.get('files')
+    if not isinstance(now_files, list) or not isinstance(was_files, list):
+        return False
+    if len(now_files) >= len(was_files):
+        return False
+    if not set(now_files).issubset(set(was_files)):
+        return False
+    return ({k: v for k, v in now.items() if k != 'files'} == {k: v for k, v in was.items() if k != 'files'})
+
+
 def version_at_base(root, base):
     """The version package.json carried at the base this landing was written against."""
     if not base:
@@ -2895,10 +2929,19 @@ def check_version_step(root, base, fix=False):
     want_file = (want[1:] if want.startswith('v') else want) + '.0'
     if _DECLARES_VERSION:
         if _TOOLING:
-            stop(6, 'this round is declared tooling (--tooling) and it declares package.json anyway, so it would cut a version '
-                    'and a tag for a change nobody can see. The two cannot both be true: drop package.json from the round, or '
-                    'drop --tooling if the round really does change something a person using the player can see. Nothing was '
-                    'committed.')
+            # Round 14068 (w4), from main and w20's _redirects fix: one narrow exception. A tooling round that only takes
+            # entries OUT of "files" is not cutting a version - the field decides what is published, and a smaller list
+            # publishes less. Everything else still stops here.
+            if package_json_only_drops_a_files_entry(root, base):
+                print('land: this round is tooling and declares package.json, but the only change in it is an entry removed '
+                      'from "files" - the version line and every other key are the base\'s, so nothing is published for a '
+                      'change nobody can see')
+            else:
+                stop(6, 'this round is declared tooling (--tooling) and it declares package.json anyway, so it would cut a version '
+                        'and a tag for a change nobody can see. The two cannot both be true: drop package.json from the round, or '
+                        'drop --tooling if the round really does change something a person using the player can see. The one '
+                        'exception is a package.json whose only change is entries removed from "files", and this one is not that. '
+                        'Nothing was committed.')
         seen = player_source(_FILES)
         if not seen:
             stop(6, 'this landing declares package.json, so it would derive a version and cut a tag, but nothing in its changed '
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDIwCi8vIFJvdW5kIDE0MDY4ICh3NCksIHRvb2xpbmc6IGEgdG9vbGluZyByb3VuZCBtYXkgZGVjbGFyZSBwYWNrYWdlLmpzb24gd2hlbiBhbGwgaXQgZG9lcyBpcyBkcm9wIGFuIGVudHJ5IGZyb20gImZpbGVzIi4KLy8KLy8gbWFpbidzIGZpbmQsIGZyb20gdzIwJ3MgX3JlZGlyZWN0cyBmaXg6IHRoZSByb3VuZCBpcyB0b29saW5nIGFuZCBoYXMgdG8gdGFrZSBhbiBlbnRyeSBvdXQgb2YgcGFja2FnZS5qc29uJ3MgImZpbGVzIiBmaWVsZCwgYW5kCi8vIHRoZSBydWxlIHJlZnVzZXMgcGFja2FnZS5qc29uIGZyb20gYSB0b29saW5nIHJvdW5kIG91dHJpZ2h0LiBUaGlzIGRyaXZlcyB0aGUgcHJlZGljYXRlIHRoYXQgZ3JhbnRzIHRoZSBvbmUgZXhjZXB0aW9uLCBvbiByZWFsCi8vIGdpdCByZXBvc2l0b3JpZXM6IHRoZSBkcm9wIGlzIGFsbG93ZWQsIGFuZCBldmVyeSBvdGhlciB3YXkgb2YgdG91Y2hpbmcgcGFja2FnZS5qc29uIC0gYSBidW1wLCBhbiBhZGRlZCBlbnRyeSwgYW5vdGhlciBrZXkgLSBpcwovLyBzdGlsbCByZWZ1c2VkLiBUaGUgQUNDRVBUIGNhc2UgaXMgaGVyZSBiZWNhdXNlIGEgZ3VhcmQgdGhhdCBvbmx5IHNlZXMgcmVmdXNhbHMgY2Fubm90IHRlbGwgYSBuYXJyb3cgZXhjZXB0aW9uIGZyb20gYSB3aWRlIG9uZS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgc3Bhd25TeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwoKY29uc3QgUk9PVCA9IHBhdGgucmVzb2x2ZShwcm9jZXNzLmFyZ3ZbMl0gfHwgcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwpjb25zdCBMQU5EID0gcGF0aC5qb2luKFJPT1QsICdzY3JpcHRzJywgJ2xhbmQucHknKTsKCmNvbnN0IERSSVZFUiA9IFN0cmluZy5yYXdgCmltcG9ydCBpbXBvcnRsaWIudXRpbCwganNvbiwgb3MsIHN1YnByb2Nlc3MsIHN5cywgdGVtcGZpbGUKCnNwZWMgPSBpbXBvcnRsaWIudXRpbC5zcGVjX2Zyb21fZmlsZV9sb2NhdGlvbignbGFuZCcsIHN5cy5hcmd2WzFdKQpsYW5kID0gaW1wb3J0bGliLnV0aWwubW9kdWxlX2Zyb21fc3BlYyhzcGVjKQpzcGVjLmxvYWRlci5leGVjX21vZHVsZShsYW5kKQoKZGVmIHNoKCphLCBjd2Q9Tm9uZSk6CiAgICByZXR1cm4gc3VicHJvY2Vzcy5ydW4obGlzdChhKSwgY3dkPWN3ZCwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQoKQkFTRSA9IHsnbmFtZSc6ICd2aWRlby1wbGF5ZXInLCAndmVyc2lvbic6ICc3Ni4xLjAnLAogICAgICAgICdmaWxlcyc6IFsnaW5kZXguaHRtbCcsICdzdy5qcycsICdfcmVkaXJlY3RzJywgJ2FwcC0xLjliZDQ3YzM5MWMuanMnLCAnYXBwLTIuN2QzMzZjNDFhOC5qcyddLAogICAgICAgICdzY3JpcHRzJzogeyd0ZXN0JzogJ25vZGUgdGVzdHMvcnVuLmNqcyd9fQoKZGVmIHJlcG8obXV0YXRlKToKICAgIGQgPSB0ZW1wZmlsZS5ta2R0ZW1wKHByZWZpeD0ncm91bmQtZmlsZXNkcm9wLScpCiAgICBzaCgnZ2l0JywgJ2luaXQnLCAnLXEnLCBkKQogICAgZm9yIGssIHYgaW4gKCgndXNlci5lbWFpbCcsICdnQGV4YW1wbGUuaW52YWxpZCcpLCAoJ3VzZXIubmFtZScsICdnJykpOgogICAgICAgIHNoKCdnaXQnLCAnY29uZmlnJywgaywgdiwgY3dkPWQpCiAgICBib2R5ID0ganNvbi5sb2Fkcyhqc29uLmR1bXBzKEJBU0UpKQogICAgb3Blbihvcy5wYXRoLmpvaW4oZCwgJ3BhY2thZ2UuanNvbicpLCAndycpLndyaXRlKGpzb24uZHVtcHMoYm9keSwgaW5kZW50PTIpICsgJ1xuJykKICAgIHNoKCdnaXQnLCAnYWRkJywgJy1BJywgY3dkPWQpCiAgICBzaCgnZ2l0JywgJ2NvbW1pdCcsICctcW0nLCAnYmFzZScsIGN3ZD1kKQogICAgYmFzZSA9IHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnLCBjd2Q9ZCkuc3Rkb3V0LnN0cmlwKCkKICAgIGNoYW5nZWQgPSBqc29uLmxvYWRzKGpzb24uZHVtcHMoQkFTRSkpCiAgICBtdXRhdGUoY2hhbmdlZCkKICAgIG9wZW4ob3MucGF0aC5qb2luKGQsICdwYWNrYWdlLmpzb24nKSwgJ3cnKS53cml0ZShqc29uLmR1bXBzKGNoYW5nZWQsIGluZGVudD0yKSArICdcbicpCiAgICByZXR1cm4gZCwgYmFzZQoKZGVmIHZlcmRpY3QobXV0YXRlKToKICAgIGQsIGJhc2UgPSByZXBvKG11dGF0ZSkKICAgIHRyeToKICAgICAgICByZXR1cm4gbGFuZC5wYWNrYWdlX2pzb25fb25seV9kcm9wc19hX2ZpbGVzX2VudHJ5KGQsIGJhc2UpCiAgICBmaW5hbGx5OgogICAgICAgIHNoKCdybScsICctcmYnLCBkKQoKb3V0ID0geydoYXNfaGVscGVyJzogaGFzYXR0cihsYW5kLCAncGFja2FnZV9qc29uX29ubHlfZHJvcHNfYV9maWxlc19lbnRyeScpfQppZiBvdXRbJ2hhc19oZWxwZXInXToKICAgIGRlZiBkcm9wKGYpOgogICAgICAgIGRlZiBtKGJvZHkpOgogICAgICAgICAgICBib2R5WydmaWxlcyddID0gW3ggZm9yIHggaW4gYm9keVsnZmlsZXMnXSBpZiB4ICE9IGZdCiAgICAgICAgcmV0dXJuIG0KCiAgICBkZWYgZHJvcF90d28oYm9keSk6CiAgICAgICAgYm9keVsnZmlsZXMnXSA9IGJvZHlbJ2ZpbGVzJ11bOi0yXQoKICAgIGRlZiBidW1wKGJvZHkpOgogICAgICAgIGJvZHlbJ2ZpbGVzJ10gPSBib2R5WydmaWxlcyddWzotMV0KICAgICAgICBib2R5Wyd2ZXJzaW9uJ10gPSAnNzYuMi4wJwoKICAgIGRlZiBhZGQoYm9keSk6CiAgICAgICAgYm9keVsnZmlsZXMnXSA9IGJvZHlbJ2ZpbGVzJ10gKyBbJ2FwcC0zLm5ldy5qcyddCgogICAgZGVmIG90aGVyX2tleShib2R5KToKICAgICAgICBib2R5WydmaWxlcyddID0gYm9keVsnZmlsZXMnXVs6LTFdCiAgICAgICAgYm9keVsnc2NyaXB0cyddID0geyd0ZXN0JzogJ25vZGUgdGVzdHMvcnVuLWFsbC5janMnfQoKICAgIGRlZiBub3RoaW5nKGJvZHkpOgogICAgICAgIHBhc3MKCiAgICBvdXRbJ2Ryb3Bfb25lJ10gPSB2ZXJkaWN0KGRyb3AoJ19yZWRpcmVjdHMnKSkKICAgIG91dFsnZHJvcF90d28nXSA9IHZlcmRpY3QoZHJvcF90d28pCiAgICBvdXRbJ2J1bXBfdG9vJ10gPSB2ZXJkaWN0KGJ1bXApCiAgICBvdXRbJ2FkZF9vbmUnXSA9IHZlcmRpY3QoYWRkKQogICAgb3V0WydvdGhlcl9rZXknXSA9IHZlcmRpY3Qob3RoZXJfa2V5KQogICAgb3V0Wydub3RoaW5nJ10gPSB2ZXJkaWN0KG5vdGhpbmcpCmVsc2U6CiAgICBvdXQudXBkYXRlKHsnZHJvcF9vbmUnOiBOb25lLCAnZHJvcF90d28nOiBOb25lLCAnYnVtcF90b28nOiBOb25lLCAnYWRkX29uZSc6IE5vbmUsICdvdGhlcl9rZXknOiBOb25lLCAnbm90aGluZyc6IE5vbmV9KQpwcmludChqc29uLmR1bXBzKG91dCkpCmA7Cgpjb25zdCBydW4gPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1CJywgJy1jJywgRFJJVkVSLCBMQU5EXSwgeyBjd2Q6IFJPT1QsIGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDkwMDAwIH0pOwppZiAocnVuLnN0YXR1cyAhPT0gMCkgewogIGNvbnNvbGUubG9nKCdGQUlMIHRoZSBmaWxlcyBydWxlIGNvdWxkIG5vdCBiZSBkcml2ZW4gOjogJyArICgocnVuLnN0ZGVyciB8fCAnJykgKyAocnVuLnN0ZG91dCB8fCAnJykpLnNwbGl0KCdcbicpLmZpbHRlcihCb29sZWFuKS5zbGljZSgtMykuam9pbignIHwgJykpOwogIHByb2Nlc3MuZXhpdCgxKTsKfQpjb25zdCByID0gSlNPTi5wYXJzZShydW4uc3Rkb3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5maWx0ZXIoKGwpID0+IGwudHJpbSgpLnN0YXJ0c1dpdGgoJ3snKSkucG9wKCkpOwpsZXQgZmFpbGVkID0gMDsKY29uc3QgY2hlY2sgPSAobmFtZSwgZm4pID0+IHsgdHJ5IHsgZm4oKTsgY29uc29sZS5sb2coJ1BBU1MgJyArIG5hbWUpOyB9IGNhdGNoIChlKSB7IGZhaWxlZCsrOyBjb25zb2xlLmxvZygnRkFJTCAnICsgbmFtZSArICcgOjogJyArIGUubWVzc2FnZSk7IH0gfTsKCmNoZWNrKCdhIHRvb2xpbmcgcm91bmQgdGhhdCBvbmx5IGRyb3BzIGEgImZpbGVzIiBlbnRyeSBBQ0NFUFRTJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmhhc19oZWxwZXIsIHRydWUsICd0aGUgbGFuZGluZyBoYXMgbm8gcGFja2FnZV9qc29uX29ubHlfZHJvcHNfYV9maWxlc19lbnRyeScpOwogIGFzc2VydC5lcXVhbChyLmRyb3Bfb25lLCB0cnVlLCAnZHJvcHBpbmcgb25lIGVudHJ5IGFuc3dlcmVkICcgKyBKU09OLnN0cmluZ2lmeShyLmRyb3Bfb25lKSk7CiAgYXNzZXJ0LmVxdWFsKHIuZHJvcF90d28sIHRydWUsICdkcm9wcGluZyB0d28gZW50cmllcyBhbnN3ZXJlZCAnICsgSlNPTi5zdHJpbmdpZnkoci5kcm9wX3R3bykpOwp9KTsKCmNoZWNrKCdhIHZlcnNpb24gYnVtcCBhbG9uZ3NpZGUgdGhlIGRyb3AgaXMgc3RpbGwgcmVmdXNlZCcsICgpID0+IHsKICBhc3NlcnQuZXF1YWwoci5idW1wX3RvbywgZmFsc2UsICdhIGJ1bXAgYW5zd2VyZWQgJyArIEpTT04uc3RyaW5naWZ5KHIuYnVtcF90b28pKTsKfSk7CgpjaGVjaygnYW4gZW50cnkgQURERUQgdG8gImZpbGVzIiBpcyBzdGlsbCByZWZ1c2VkJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmFkZF9vbmUsIGZhbHNlLCAnYW4gYWRkZWQgZW50cnkgYW5zd2VyZWQgJyArIEpTT04uc3RyaW5naWZ5KHIuYWRkX29uZSkpOwp9KTsKCmNoZWNrKCdhbnkgb3RoZXIga2V5IGNoYW5nZWQgYWxvbmdzaWRlIHRoZSBkcm9wIGlzIHN0aWxsIHJlZnVzZWQnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIub3RoZXJfa2V5LCBmYWxzZSwgJ2EgY2hhbmdlZCBrZXkgYW5zd2VyZWQgJyArIEpTT04uc3RyaW5naWZ5KHIub3RoZXJfa2V5KSk7Cn0pOwoKY2hlY2soJ2EgcGFja2FnZS5qc29uIHRoYXQgZGlkIG5vdCBjaGFuZ2UgaXMgbm90IHRoaXMgY2FzZScsICgpID0+IHsKICBhc3NlcnQuZXF1YWwoci5ub3RoaW5nLCBmYWxzZSwgJ2FuIHVuY2hhbmdlZCBib2R5IGFuc3dlcmVkICcgKyBKU09OLnN0cmluZ2lmeShyLm5vdGhpbmcpKTsKfSk7CgppZiAoZmFpbGVkKSB7IGNvbnNvbGUubG9nKCdGQUlMRUQgJyArIGZhaWxlZCArICcgY2hlY2socyknKTsgcHJvY2Vzcy5leGl0KDEpOyB9Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14068-files-drop.test.cjs') or '.', exist_ok=True)
io.open('tests/round14068-files-drop.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
                    'and a tag for a change nobody can see. The two cannot both be true: drop package.json from the round, or '
                    'committed.')
                    'drop --tooling if the round really does change something a person using the player can see. Nothing was '
            stop(6, 'this round is declared tooling (--tooling) and it declares package.json anyway, so it would cut a version '
"""
