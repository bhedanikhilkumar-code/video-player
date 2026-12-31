# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 9a9a3726a5a54560c980297bd414de88ec388d4f8ca40a75bc8fcda6d01cddb7"
HUNKS_0 = "rounds/NUMBERS.md 1 676"
BASEFILE_1 = "scripts/land.py 599f1fac28b625b7bba70a28d38f3fe0315edc4054942c7bbd4384fdf508bdce"
HUNKS_1 = "scripts/land.py 1 2583"
WHOLEFILE_2 = "tests/round14077-tag-verify.test.cjs absent 712e6c1c963ed9a29a38851eda0dbbffe6ff3bd68d54c27d77aff75b4e436fa7"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 43a932592..5646ef9e0 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2382,3 +2382,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14091 | w17 | 2026-12-25 | Round 14091 (w17): the collapse button comes before the content it collapses |
 | 14084 | w9-notes | 2026-12-25 | Round 14084 (w9): the Search box opens on a first visit |
 | 14094 | w3-storage | 2026-12-25 | Round 14094 (w3-storage): a damaged prepared-pictures list is copied before the next prepare replaces it |
+| 14077 | w4 | 2026-12-25 | Round 14077 (w4): the landing asks GitHub whether its tag is verified |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 08ce1c961..27364e406 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -8198,9 +8198,44 @@ def signed_tag_push(tag, merge_sha, tok, root):
         print('land: the signed tag %s could not be pushed (%s), so it is cut unsigned'
               % (tag, (pushed.stderr or '').strip().splitlines()[-1][:160] if pushed.stderr else 'no reason given'))
         return False
+    # Round 14077 (w4), from main and the audit: the tag is pushed and locally signed - now ask the only party whose answer
+    # is the badge. Reporting only, because no box's key is known to be registered yet.
+    tag_verification_line(tok, tag, root)
     return True
 
 
+def tag_verification(tok, tag, root='.'):
+    """(verified, reason) as GitHub sees this tag, or (None, why it could not be read).
+
+    Round 14077 (w4), from main and the audit: a locally signed tag is not a verified one. `git verify-tag` with an
+    allowedSignersFile accepts any local key and prints a good signature; GitHub only shows a badge for a key registered on the
+    account, and v77.3 read unknown_key while the local check said good. This asks the place that decides, and answers in a shape
+    a caller can branch on rather than in a sentence.
+    """
+    out = subprocess.run(['git', '-C', root, 'rev-parse', 'refs/tags/%s' % tag], capture_output=True, text=True)
+    sha = (out.stdout or '').strip()
+    if out.returncode != 0 or not sha:
+        return None, 'the tag object could not be read locally'
+    try:
+        got = api('GET', '/repos/%s/git/tags/%s' % (REPO, sha), tok=tok, quiet=True)
+    except Exception as e:
+        return None, 'the tag could not be read from GitHub (%s)' % e
+    ver = (got or {}).get('verification') or {}
+    if 'verified' not in ver:
+        return None, 'GitHub answered without a verification block'
+    return bool(ver.get('verified')), (ver.get('reason') or 'no reason given')
+
+
+def tag_verification_line(tok, tag, root='.'):
+    """Print what GitHub says about this tag's signature. Reporting only: nothing here changes the landing's verdict."""
+    verified, reason = tag_verification(tok, tag, root)
+    if verified is None:
+        print('land: tag %s - %s, so its signature is not reported here' % (tag, reason))
+    else:
+        print('land: tag %s verified=%s reason=%s' % (tag, str(verified).lower(), reason))
+    return verified
+
+
 def record_needs_tag(tok, version, merge_sha, why):
     """Write the version this landing could not tag into the repository, not into a report.
 
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDIwCi8vIFJvdW5kIDE0MDc3ICh3NCksIHRvb2xpbmc6IHRoZSBsYW5kaW5nIGFza3MgR2l0SHViIHdoZXRoZXIgaXRzIHRhZyBpcyB2ZXJpZmllZCwgYW5kIHNheXMgd2hhdCBjYW1lIGJhY2suCi8vCi8vIG1haW4ncyBmaW5kLCBmcm9tIHRoZSBhdWRpdDogdjc3LjMgcmVhZCB1bmtub3duX2tleSBvbiBHaXRIdWIgd2hpbGUgdGhlIGxvY2FsIGNoZWNrIHNhaWQgZ29vZCwgdjc3LjIgd2FzIHVuc2lnbmVkLCB2NzcuMSB3YXMKLy8gdmFsaWQuIFRoaXMgZHJpdmVzIGxhbmQudGFnX3ZlcmlmaWNhdGlvbiB3aXRoIGEgc3R1YmJlZCBhcGkgb24gcmVhbCBhbm5vdGF0ZWQgdGFnczogdmVyaWZpZWQsIG5vdCB2ZXJpZmllZCB3aXRoIGEgcmVhc29uLCBhCi8vIEdpdEh1YiBhbnN3ZXIgd2l0aCBubyB2ZXJpZmljYXRpb24gYmxvY2ssIGFuZCBhbiB1bnJlYWRhYmxlIHRhZy4gVGhlIEFDQ0VQVCBjYXNlIGlzIHRoZSB2ZXJpZmllZCBvbmUuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCB7IHNwYXduU3luYyB9ID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLnJlc29sdmUocHJvY2Vzcy5hcmd2WzJdIHx8IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKY29uc3QgTEFORCA9IHBhdGguam9pbihST09ULCAnc2NyaXB0cycsICdsYW5kLnB5Jyk7Cgpjb25zdCBEUklWRVIgPSBTdHJpbmcucmF3YAppbXBvcnQgaW1wb3J0bGliLnV0aWwsIGpzb24sIG9zLCBzdWJwcm9jZXNzLCBzeXMsIHRlbXBmaWxlCgpzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oJ2xhbmQnLCBzeXMuYXJndlsxXSkKbGFuZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobGFuZCkKCmRlZiByZXBvKCk6CiAgICBkID0gdGVtcGZpbGUubWtkdGVtcChwcmVmaXg9J3JvdW5kLXRhZ3ZlcmlmeS0nKQogICAgc3VicHJvY2Vzcy5ydW4oWydnaXQnLCAnaW5pdCcsICctcScsIGRdLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpCiAgICBmb3IgaywgdiBpbiAoKCd1c2VyLmVtYWlsJywgJ2dAZXhhbXBsZS5pbnZhbGlkJyksICgndXNlci5uYW1lJywgJ2cnKSk6CiAgICAgICAgc3VicHJvY2Vzcy5ydW4oWydnaXQnLCAnY29uZmlnJywgaywgdl0sIGN3ZD1kLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpCiAgICBvcGVuKG9zLnBhdGguam9pbihkLCAnYS50eHQnKSwgJ3cnKS53cml0ZSgnYVxuJykKICAgIHN1YnByb2Nlc3MucnVuKFsnZ2l0JywgJ2FkZCcsICctQSddLCBjd2Q9ZCwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQogICAgc3VicHJvY2Vzcy5ydW4oWydnaXQnLCAnY29tbWl0JywgJy1xbScsICdiYXNlJ10sIGN3ZD1kLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpCiAgICBzdWJwcm9jZXNzLnJ1bihbJ2dpdCcsICd0YWcnLCAnLWEnLCAndjc3LjEnLCAnLW0nLCAndGFnJ10sIGN3ZD1kLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpCiAgICByZXR1cm4gZAoKZGVmIHdpdGhfYXBpKGFuc3dlcik6CiAgICBkZWYgZmFrZShtZXRob2QsIHBhdGgsIGJvZHk9Tm9uZSwgdG9rPU5vbmUsIHF1aWV0PUZhbHNlKToKICAgICAgICBpZiBjYWxsYWJsZShhbnN3ZXIpOgogICAgICAgICAgICByZXR1cm4gYW5zd2VyKG1ldGhvZCwgcGF0aCkKICAgICAgICByZXR1cm4gYW5zd2VyCiAgICBsYW5kLmFwaSA9IGZha2UKCm91dCA9IHsnaGFzX2hlbHBlcic6IGhhc2F0dHIobGFuZCwgJ3RhZ192ZXJpZmljYXRpb24nKX0KaWYgb3V0WydoYXNfaGVscGVyJ106CiAgICBkID0gcmVwbygpCiAgICB3aXRoX2FwaSh7J3ZlcmlmaWNhdGlvbic6IHsndmVyaWZpZWQnOiBUcnVlLCAncmVhc29uJzogJ3ZhbGlkJ319KQogICAgb3V0Wyd2ZXJpZmllZCddID0gbGFuZC50YWdfdmVyaWZpY2F0aW9uKCd0b2snLCAndjc3LjEnLCBkKQoKICAgIHdpdGhfYXBpKHsndmVyaWZpY2F0aW9uJzogeyd2ZXJpZmllZCc6IEZhbHNlLCAncmVhc29uJzogJ3Vua25vd25fa2V5J319KQogICAgb3V0Wyd1bmtub3duX2tleSddID0gbGFuZC50YWdfdmVyaWZpY2F0aW9uKCd0b2snLCAndjc3LjEnLCBkKQoKICAgIHdpdGhfYXBpKHt9KQogICAgb3V0Wydub19ibG9jayddID0gbGFuZC50YWdfdmVyaWZpY2F0aW9uKCd0b2snLCAndjc3LjEnLCBkKQoKICAgIGRlZiBib29tKG1ldGhvZCwgcGF0aCk6CiAgICAgICAgcmFpc2UgUnVudGltZUVycm9yKCdodHRwIDUwMCcpCiAgICB3aXRoX2FwaShib29tKQogICAgb3V0Wyd1bnJlYWRhYmxlJ10gPSBsYW5kLnRhZ192ZXJpZmljYXRpb24oJ3RvaycsICd2NzcuMScsIGQpCgogICAgd2l0aF9hcGkoeyd2ZXJpZmljYXRpb24nOiB7J3ZlcmlmaWVkJzogVHJ1ZSwgJ3JlYXNvbic6ICd2YWxpZCd9fSkKICAgIG91dFsnbWlzc2luZ190YWcnXSA9IGxhbmQudGFnX3ZlcmlmaWNhdGlvbigndG9rJywgJ3Y5OS45JywgZCkKICAgIHN1YnByb2Nlc3MucnVuKFsncm0nLCAnLXJmJywgZF0pCmVsc2U6CiAgICBvdXQudXBkYXRlKHsndmVyaWZpZWQnOiBOb25lLCAndW5rbm93bl9rZXknOiBOb25lLCAnbm9fYmxvY2snOiBOb25lLCAndW5yZWFkYWJsZSc6IE5vbmUsICdtaXNzaW5nX3RhZyc6IE5vbmV9KQpwcmludChqc29uLmR1bXBzKG91dCkpCmA7Cgpjb25zdCBydW4gPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1CJywgJy1jJywgRFJJVkVSLCBMQU5EXSwgeyBjd2Q6IFJPT1QsIGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDYwMDAwIH0pOwppZiAocnVuLnN0YXR1cyAhPT0gMCkgewogIGNvbnNvbGUubG9nKCdGQUlMIHRoZSB0YWcgdmVyaWZpY2F0aW9uIGNvdWxkIG5vdCBiZSBkcml2ZW4gOjogJyArICgocnVuLnN0ZGVyciB8fCAnJykgKyAocnVuLnN0ZG91dCB8fCAnJykpLnNwbGl0KCdcbicpLmZpbHRlcihCb29sZWFuKS5zbGljZSgtMykuam9pbignIHwgJykpOwogIHByb2Nlc3MuZXhpdCgxKTsKfQpjb25zdCByID0gSlNPTi5wYXJzZShydW4uc3Rkb3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5maWx0ZXIoKGwpID0+IGwudHJpbSgpLnN0YXJ0c1dpdGgoJ3snKSkucG9wKCkpOwpsZXQgZmFpbGVkID0gMDsKY29uc3QgY2hlY2sgPSAobmFtZSwgZm4pID0+IHsgdHJ5IHsgZm4oKTsgY29uc29sZS5sb2coJ1BBU1MgJyArIG5hbWUpOyB9IGNhdGNoIChlKSB7IGZhaWxlZCsrOyBjb25zb2xlLmxvZygnRkFJTCAnICsgbmFtZSArICcgOjogJyArIGUubWVzc2FnZSk7IH0gfTsKCmNoZWNrKCdhIHZlcmlmaWVkIHRhZyBhbnN3ZXJzIHRydWUgd2l0aCBpdHMgcmVhc29uJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmhhc19oZWxwZXIsIHRydWUsICd0aGUgbGFuZGluZyBuZXZlciBhc2tzIEdpdEh1YiBhYm91dCBpdHMgdGFnJyk7CiAgYXNzZXJ0LmRlZXBFcXVhbChyLnZlcmlmaWVkLCBbdHJ1ZSwgJ3ZhbGlkJ10sICdpdCBhbnN3ZXJlZCAnICsgSlNPTi5zdHJpbmdpZnkoci52ZXJpZmllZCkpOwp9KTsKCmNoZWNrKCdhbiB1bmtub3duX2tleSB0YWcgYW5zd2VycyBmYWxzZSB3aXRoIHRoZSByZWFzb24gR2l0SHViIGdhdmUnLCAoKSA9PiB7CiAgYXNzZXJ0LmRlZXBFcXVhbChyLnVua25vd25fa2V5LCBbZmFsc2UsICd1bmtub3duX2tleSddLCAnaXQgYW5zd2VyZWQgJyArIEpTT04uc3RyaW5naWZ5KHIudW5rbm93bl9rZXkpKTsKfSk7CgpjaGVjaygnYW4gYW5zd2VyIHdpdGggbm8gdmVyaWZpY2F0aW9uIGJsb2NrIGlzIG5vdCByZWFkIGFzIHZlcmlmaWVkJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLm5vX2Jsb2NrWzBdLCBudWxsLCAnaXQgYW5zd2VyZWQgJyArIEpTT04uc3RyaW5naWZ5KHIubm9fYmxvY2spKTsKICBhc3NlcnQubWF0Y2goU3RyaW5nKHIubm9fYmxvY2tbMV0pLCAvdmVyaWZpY2F0aW9uLywgJ3RoZSByZWFzb24gZG9lcyBub3Qgc2F5IHdoYXQgd2FzIG1pc3Npbmc6ICcgKyBKU09OLnN0cmluZ2lmeShyLm5vX2Jsb2NrKSk7Cn0pOwoKY2hlY2soJ2EgdGFnIEdpdEh1YiBjYW5ub3QgYmUgYXNrZWQgYWJvdXQgaXMgbm90IHJlYWQgYXMgdmVyaWZpZWQnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIudW5yZWFkYWJsZVswXSwgbnVsbCwgJ2l0IGFuc3dlcmVkICcgKyBKU09OLnN0cmluZ2lmeShyLnVucmVhZGFibGUpKTsKfSk7CgpjaGVjaygnYSB0YWcgdGhhdCBpcyBub3QgaW4gdGhlIHRyZWUgaXMgbm90IHJlYWQgYXMgdmVyaWZpZWQnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIubWlzc2luZ190YWdbMF0sIG51bGwsICdpdCBhbnN3ZXJlZCAnICsgSlNPTi5zdHJpbmdpZnkoci5taXNzaW5nX3RhZykpOwogIGFzc2VydC5tYXRjaChTdHJpbmcoci5taXNzaW5nX3RhZ1sxXSksIC9sb2NhbGx5LywgJ3RoZSByZWFzb24gZG9lcyBub3Qgc2F5IHRoZSB0YWcgd2FzIHVucmVhZGFibGUgaGVyZTogJyArIEpTT04uc3RyaW5naWZ5KHIubWlzc2luZ190YWcpKTsKfSk7CgppZiAoZmFpbGVkKSB7IGNvbnNvbGUubG9nKCdGQUlMRUQgJyArIGZhaWxlZCArICcgY2hlY2socyknKTsgcHJvY2Vzcy5leGl0KDEpOyB9Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14077-tag-verify.test.cjs') or '.', exist_ok=True)
io.open('tests/round14077-tag-verify.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
