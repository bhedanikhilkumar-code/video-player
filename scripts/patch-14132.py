# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 14d097683dc85e7dd9bce5a4d71e93199c35ec39026a90ae99ba214ccc368c40"
HUNKS_0 = "rounds/NUMBERS.md 1 678"
WHOLEFILE_1 = "scripts/land.py 36af5543c976c65fa73ed8b047df63ec637555937fa3f8758c1bfc55f1aa7808 b66b1c0dd545e28151f41ef14da2487d8eff42588fd536de977f9e6152a74090"
HUNKS_1 = "scripts/land.py 3 3149"
WHOLEFILE_2 = "tests/round14132-publish-predicate.test.cjs absent 16972d89b6e55cd4c6234cad50bbb6d4bf140e1a8449259ced10b8d822d4c57b"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 0e53dd3ee..80e384341 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2404,3 +2404,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14126 | w4 | 2026-12-25 | Round 14126 (w4): two guards set and say what they measure |
 | 14116 | w16 | 2026-12-25 | Round 14116 (w16): the add-to-home-screen sheet takes focus when nothing else has it |
 | 14129 | w11 | 2026-12-25 | Round 14129: the channel-cap guards read the page's CHAN_CAP instead of a copy of 30 |
+| 14132 | w4 | 2026-12-25 | Round 14132 (w4): a round publishes a version only when it carries one that is not the base's |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 0193c5396..5460caf21 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -8122,6 +8122,23 @@ def declares_version(files):
     return 'package.json' in set(files or [])
 
 
+def publishes_version(root, base, files):
+    """Whether this round publishes a version: it declares package.json, and the version it carries is not the base's.
+
+    Round 14132 (w4), from w20's 14127: declares_version() only asks whether package.json is in --files, and a tooling round
+    names the file it touches - so it declared a version, and the check compared the version main carries with the tag main's own
+    landing published. Every tooling round aborted on a published version nobody was publishing. A round publishes a version when
+    the version in its tree is not the version in its base's; one that carries the base's publishes nothing, whatever it declares.
+    """
+    if not declares_version(files):
+        return False
+    have = version_in_tree(root)
+    at_base = version_at_base(root, base) if base else None
+    if have is None or at_base is None:
+        return True  # cannot tell here, so the check keeps its teeth: a refusal is the safe side
+    return str(have) != str(at_base)
+
+
 def check_version_free(tok, root, files=(), base=None):
     """Round 13291 (w19): the version a landing carries must still be free, checked before anything is pushed.
 
@@ -8137,9 +8154,9 @@ def check_version_free(tok, root, files=(), base=None):
 
     Returns the tag the round would publish, and stops with 7 when that tag is already there.
     """
-    if not declares_version(files):
-        print('land: this round declares no version, so it carries the base\'s and publishes nothing - the version check and '
-              'the release are skipped')
+    if not publishes_version(root, base, files):
+        print('land: this round publishes no version - it declares none, or it carries the version its base already has - so the '
+              'version check and the release are skipped')
         return None
     # Round 13782 (w4), from main and w13's 13772: the version a landing ALLOCATED is not the plan's to fix - put_version_in_tree
     # bumps past the tags at the moment of the write, inside the lock. This check runs before that write, so reading the tree here
@@ -8184,9 +8201,10 @@ def maybe_publish_release(tok, merge_sha, files):
     guard could not see it because it drove the check and not the line that calls it. The decision is a function that takes
     the file list, so the caller passes one and the guard drives the same function main() calls.
     """
-    if declares_version(files):
+    if declares_version(files) and merge_introduces_version(tok, merge_sha):
         return publish_release(tok, merge_sha)
-    print('land: this round declares no version, so nothing is tagged and no release is cut for this merge')
+    print('land: this round publishes no version - it declares none, or the merge carries the version its first parent already '
+          'had - so nothing is tagged and no release is cut for this merge')
     return None
 
 
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDIwCi8vIFJvdW5kIDE0MTMyICh3NCksIHRvb2xpbmc6IGEgcm91bmQgcHVibGlzaGVzIGEgdmVyc2lvbiBvbmx5IHdoZW4gdGhlIHZlcnNpb24gaXQgY2FycmllcyBpcyBub3QgdGhlIGJhc2Uncy4KLy8KLy8gdzIwJ3MgMTQxMjcgYWJvcnRlZCB3aXRoICJ0aGUgdmVyc2lvbiA4MC4yLjAgdGhpcyByb3VuZCBjYXJyaWVzIGlzIGFscmVhZHkgcHVibGlzaGVkIGFzIHY4MC4yIi4gTm90aGluZyB3YXMgd3Jvbmcgd2l0aCB0aGUKLy8gcm91bmQ6IG1haW4gc2l0cyBvbiBpdHMgb3duIHJlbGVhc2VkIHZlcnNpb24sIGFuZCBkZWNsYXJlc192ZXJzaW9uKCkgb25seSBhc2tzIHdoZXRoZXIgcGFja2FnZS5qc29uIGlzIGluIC0tZmlsZXMgLSBzbyBhIHRvb2xpbmcKLy8gcm91bmQgdGhhdCBuYW1lcyB0aGUgZmlsZSBpdCB0b3VjaGVzIGRlY2xhcmVkIGEgdmVyc2lvbiwgYW5kIHRoZSBjaGVjayBjb21wYXJlZCBtYWluJ3MgdmVyc2lvbiB3aXRoIG1haW4ncyBvd24gdGFnLiBFdmVyeQovLyB0b29saW5nIHJvdW5kIHdhcyBibG9ja2VkLiBUaGlzIGRyaXZlcyBib3RoIGNhbGwgc2l0ZXM6IHRoZSBjaGVjayB0aGF0IHJlZnVzZXMgYmVmb3JlIHRoZSBwdXNoLCBhbmQgdGhlIHJlbGVhc2UgdGhhdCBmb2xsb3dzIHRoZQovLyBtZXJnZS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgc3Bhd25TeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwoKY29uc3QgUk9PVCA9IHBhdGgucmVzb2x2ZShwcm9jZXNzLmFyZ3ZbMl0gfHwgcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwpjb25zdCBMQU5EID0gcGF0aC5qb2luKFJPT1QsICdzY3JpcHRzJywgJ2xhbmQucHknKTsKCmNvbnN0IERSSVZFUiA9IFN0cmluZy5yYXdgCmltcG9ydCBpbXBvcnRsaWIudXRpbCwgaW8sIGNvbnRleHRsaWIsIGpzb24sIG9zLCBzdWJwcm9jZXNzLCBzeXMsIHRlbXBmaWxlCgpzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oJ2xhbmQnLCBzeXMuYXJndlsxXSkKbGFuZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobGFuZCkKCmRlZiBzaCgqYSwgY3dkPU5vbmUpOgogICAgcmV0dXJuIHN1YnByb2Nlc3MucnVuKGxpc3QoYSksIGN3ZD1jd2QsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSkKCmRlZiByZXBvKGJhc2VfdmVyc2lvbiwgdHJlZV92ZXJzaW9uKToKICAgIGQgPSB0ZW1wZmlsZS5ta2R0ZW1wKHByZWZpeD0ncm91bmQtcHVicHJlZC0nKQogICAgc2goJ2dpdCcsICdpbml0JywgJy1xJywgZCkKICAgIHNoKCdnaXQnLCAnY29uZmlnJywgJ3VzZXIuZW1haWwnLCAnZ0BleGFtcGxlLmludmFsaWQnLCBjd2Q9ZCkKICAgIHNoKCdnaXQnLCAnY29uZmlnJywgJ3VzZXIubmFtZScsICdnJywgY3dkPWQpCiAgICBvcGVuKG9zLnBhdGguam9pbihkLCAncGFja2FnZS5qc29uJyksICd3Jykud3JpdGUoanNvbi5kdW1wcyh7J25hbWUnOiAndmlkZW8tcGxheWVyJywgJ3ZlcnNpb24nOiBiYXNlX3ZlcnNpb259KSArICdcbicpCiAgICBzaCgnZ2l0JywgJ2FkZCcsICctQScsIGN3ZD1kKTsgc2goJ2dpdCcsICdjb21taXQnLCAnLXFtJywgJ2Jhc2UnLCBjd2Q9ZCkKICAgIGJhc2UgPSBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdIRUFEJywgY3dkPWQpLnN0ZG91dC5zdHJpcCgpCiAgICBpZiB0cmVlX3ZlcnNpb24gIT0gYmFzZV92ZXJzaW9uOgogICAgICAgIG9wZW4ob3MucGF0aC5qb2luKGQsICdwYWNrYWdlLmpzb24nKSwgJ3cnKS53cml0ZShqc29uLmR1bXBzKHsnbmFtZSc6ICd2aWRlby1wbGF5ZXInLCAndmVyc2lvbic6IHRyZWVfdmVyc2lvbn0pICsgJ1xuJykKICAgIHJldHVybiBkLCBiYXNlCgpkZWYgY2hlY2soYmFzZV92ZXJzaW9uLCB0cmVlX3ZlcnNpb24sIGZpbGVzKToKICAgIGQsIGJhc2UgPSByZXBvKGJhc2VfdmVyc2lvbiwgdHJlZV92ZXJzaW9uKQogICAgbGFuZC50YWdzX29uX29yaWdpbiA9IGxhbWJkYSByb290OiBzZXQoKQogICAgbGFuZC5fQUxMT0NBVEVEX1ZFUlNJT04gPSBOb25lCiAgICBsYW5kLl9DTEFJTUVEX1ZFUlNJT04gPSBOb25lCiAgICBidWYgPSBpby5TdHJpbmdJTygpCiAgICBvdXQgPSB7J3ZhbHVlJzogTm9uZSwgJ3N0b3BwZWQnOiBOb25lLCAnc2FpZCc6ICcnfQogICAgdHJ5OgogICAgICAgIHdpdGggY29udGV4dGxpYi5yZWRpcmVjdF9zdGRvdXQoYnVmKToKICAgICAgICAgICAgb3V0Wyd2YWx1ZSddID0gbGFuZC5jaGVja192ZXJzaW9uX2ZyZWUoJ3RvaycsIGQsIGZpbGVzPWZpbGVzLCBiYXNlPWJhc2UpCiAgICBleGNlcHQgU3lzdGVtRXhpdCBhcyBlOgogICAgICAgIG91dFsnc3RvcHBlZCddID0gZS5jb2RlCiAgICBleGNlcHQgQmFzZUV4Y2VwdGlvbiBhcyBlOgogICAgICAgIG91dFsnc3RvcHBlZCddID0gJ3JhaXNlZCAnICsgdHlwZShlKS5fX25hbWVfXyArICc6ICcgKyBzdHIoZSlbOjE2MF0KICAgIGZpbmFsbHk6CiAgICAgICAgb3V0WydzYWlkJ10gPSBidWYuZ2V0dmFsdWUoKS5zdHJpcCgpCiAgICAgICAgc2goJ3JtJywgJy1yZicsIGQpCiAgICByZXR1cm4gb3V0CgpkZWYgcHJlZGljYXRlKGJhc2VfdmVyc2lvbiwgdHJlZV92ZXJzaW9uLCBmaWxlcyk6CiAgICBkLCBiYXNlID0gcmVwbyhiYXNlX3ZlcnNpb24sIHRyZWVfdmVyc2lvbikKICAgIHRyeToKICAgICAgICByZXR1cm4gbGFuZC5wdWJsaXNoZXNfdmVyc2lvbihkLCBiYXNlLCBmaWxlcykKICAgIGZpbmFsbHk6CiAgICAgICAgc2goJ3JtJywgJy1yZicsIGQpCgpkZWYgcmVsZWFzZShpbnRyb2R1Y2VzKToKICAgIGxhbmQubWVyZ2VfaW50cm9kdWNlc192ZXJzaW9uID0gbGFtYmRhIHRvaywgc2hhOiBpbnRyb2R1Y2VzCiAgICBjYWxscyA9IFtdCiAgICBsYW5kLnB1Ymxpc2hfcmVsZWFzZSA9IGxhbWJkYSB0b2ssIHNoYTogY2FsbHMuYXBwZW5kKHNoYSkgb3IgJ3Y4MC4yJwogICAgYnVmID0gaW8uU3RyaW5nSU8oKQogICAgd2l0aCBjb250ZXh0bGliLnJlZGlyZWN0X3N0ZG91dChidWYpOgogICAgICAgIGdvdCA9IGxhbmQubWF5YmVfcHVibGlzaF9yZWxlYXNlKCd0b2snLCAnZScgKiA0MCwgWydwYWNrYWdlLmpzb24nLCAnc2NyaXB0cy9sYW5kLnB5J10pCiAgICByZXR1cm4geydnb3QnOiBnb3QsICdjYWxscyc6IGNhbGxzLCAnc2FpZCc6IGJ1Zi5nZXR2YWx1ZSgpLnN0cmlwKCl9CgpoYXMgPSBoYXNhdHRyKGxhbmQsICdwdWJsaXNoZXNfdmVyc2lvbicpCnByaW50KGpzb24uZHVtcHMoewogICAgJ2hhcyc6IGhhcywKICAgICd0b29saW5nX3NhbWUnOiBjaGVjaygnODAuMi4wJywgJzgwLjIuMCcsIFsncGFja2FnZS5qc29uJywgJ3NjcmlwdHMvbGFuZC5weSddKSBpZiBoYXMgZWxzZSBOb25lLAogICAgJ2FwcF9tb3ZlZCc6IHByZWRpY2F0ZSgnODAuMi4wJywgJzgwLjMuMCcsIFsncGFja2FnZS5qc29uJywgJ2luZGV4Lmh0bWwnXSkgaWYgaGFzIGVsc2UgTm9uZSwKICAgICdub19kZWNsYXJlJzogcHJlZGljYXRlKCc4MC4yLjAnLCAnODAuMy4wJywgWydpbmRleC5odG1sJ10pIGlmIGhhcyBlbHNlIE5vbmUsCiAgICAnbm9fcmVsZWFzZSc6IHJlbGVhc2UoRmFsc2UpIGlmIGhhcyBlbHNlIE5vbmUsCiAgICAncmVsZWFzZSc6IHJlbGVhc2UoVHJ1ZSkgaWYgaGFzIGVsc2UgTm9uZSwKfSkpCmA7Cgpjb25zdCByID0gc3Bhd25TeW5jKCdweXRob24zJywgWyctYycsIERSSVZFUiwgTEFORF0sIHsgZW5jb2Rpbmc6ICd1dGY4JywgdGltZW91dDogOTAwMDAgfSk7CmxldCBvdXQ7CnRyeSB7IG91dCA9IEpTT04ucGFyc2UoKHIuc3Rkb3V0IHx8ICcnKS5zcGxpdCgnXG4nKS5tYXAoKGwpID0+IGwudHJpbSgpKS5maWx0ZXIoKGwpID0+IGwuc3RhcnRzV2l0aCgneycpKS5wb3AoKSk7IH0gY2F0Y2ggKGUpIHsKICBjb25zb2xlLmVycm9yKCd0aGUgZHJpdmVyIHByaW50ZWQgbm8gdmVyZGljdDpcbicgKyAoci5zdGRvdXQgfHwgJycpICsgKHIuc3RkZXJyIHx8ICcnKSk7CiAgcHJvY2Vzcy5leGl0KDEpOwp9CmFzc2VydC5lcXVhbChvdXQuaGFzLCB0cnVlLCAnbGFuZC5weSBoYXMgbm8gcHJlZGljYXRlIGZvciB3aGV0aGVyIGEgcm91bmQgcHVibGlzaGVzIGEgdmVyc2lvbicpOwovLyBBLiBBIHRvb2xpbmcgcm91bmQgdGhhdCBuYW1lcyBwYWNrYWdlLmpzb24gYnV0IGNhcnJpZXMgdGhlIGJhc2UncyB2ZXJzaW9uIHB1Ymxpc2hlcyBub3RoaW5nLCBhbmQgdGhlIGNoZWNrIGxldHMgaXQgdGhyb3VnaC4KYXNzZXJ0LmVxdWFsKG91dC50b29saW5nX3NhbWUuc3RvcHBlZCwgbnVsbCwgJ2EgdG9vbGluZyByb3VuZCBjYXJyeWluZyB0aGUgYmFzZSB2ZXJzaW9uIHdhcyByZWZ1c2VkOiAnICsgSlNPTi5zdHJpbmdpZnkob3V0LnRvb2xpbmdfc2FtZS5zdG9wcGVkKSk7CmFzc2VydC5lcXVhbChvdXQudG9vbGluZ19zYW1lLnZhbHVlLCBudWxsLCAnYSB0b29saW5nIHJvdW5kIGNhcnJ5aW5nIHRoZSBiYXNlIHZlcnNpb24gZ290IGEgdGFnIHRvIHB1Ymxpc2g6ICcgKyBKU09OLnN0cmluZ2lmeShvdXQudG9vbGluZ19zYW1lLnZhbHVlKSk7CmFzc2VydC5tYXRjaChvdXQudG9vbGluZ19zYW1lLnNhaWQsIC9wdWJsaXNoZXMgbm8gdmVyc2lvbi8sICd0aGUgY2hlY2sgZGlkIG5vdCBzYXkgaXQgcHVibGlzaGVzIG5vdGhpbmc6ICcgKyBvdXQudG9vbGluZ19zYW1lLnNhaWQpOwovLyBCLiBBbiBhcHAgcm91bmQgdGhhdCBtb3ZlZCB0aGUgdmVyc2lvbiBpcyBzdGlsbCBjaGVja2VkIGFuZCBzdGlsbCBwdWJsaXNoZXMuCmFzc2VydC5lcXVhbChvdXQuYXBwX21vdmVkLCB0cnVlLCAnYW4gYXBwIHJvdW5kIHRoYXQgbW92ZWQgdGhlIHZlcnNpb24gaXMgbm90IHJlYWQgYXMgcHVibGlzaGluZyBvbmUnKTsKYXNzZXJ0LmVxdWFsKG91dC5ub19kZWNsYXJlLCBmYWxzZSwgJ2Egcm91bmQgdGhhdCBkb2VzIG5vdCBkZWNsYXJlIHBhY2thZ2UuanNvbiBpcyByZWFkIGFzIHB1Ymxpc2hpbmcgYSB2ZXJzaW9uJyk7Ci8vIEMuIFRoZSByZWxlYXNlIGZvbGxvd3MgdGhlIHNhbWUgcXVlc3Rpb246IGEgbWVyZ2UgdGhhdCBjYXJyaWVzIGl0cyBwYXJlbnQncyB2ZXJzaW9uIHB1Ymxpc2hlcyBub3RoaW5nLgphc3NlcnQuZGVlcEVxdWFsKG91dC5ub19yZWxlYXNlLmNhbGxzLCBbXSwgJ2EgbWVyZ2UgY2FycnlpbmcgaXRzIHBhcmVudFwncyB2ZXJzaW9uIHB1Ymxpc2hlZCAnICsgSlNPTi5zdHJpbmdpZnkob3V0Lm5vX3JlbGVhc2UuY2FsbHMpKTsKYXNzZXJ0Lm1hdGNoKG91dC5ub19yZWxlYXNlLnNhaWQsIC9wdWJsaXNoZXMgbm8gdmVyc2lvbi8sICd0aGUgcmVsZWFzZSBkaWQgbm90IHNheSB3aHkgaXQgcHVibGlzaGVkIG5vdGhpbmc6ICcgKyBvdXQubm9fcmVsZWFzZS5zYWlkKTsKLy8gRC4gQW5kIGEgbWVyZ2UgdGhhdCBpbnRyb2R1Y2VzIGEgdmVyc2lvbiBzdGlsbCBwdWJsaXNoZXMuCmFzc2VydC5kZWVwRXF1YWwob3V0LnJlbGVhc2UuY2FsbHMsIFsnZScucmVwZWF0KDQwKV0sICdhIG1lcmdlIHRoYXQgaW50cm9kdWNlcyBhIHZlcnNpb24gZGlkIG5vdCBwdWJsaXNoOiAnICsgSlNPTi5zdHJpbmdpZnkob3V0LnJlbGVhc2UuY2FsbHMpKTsKCmNvbnNvbGUubG9nKCdQQVNTIGEgdG9vbGluZyByb3VuZCBjYXJyeWluZyB0aGUgYmFzZSB2ZXJzaW9uIHB1Ymxpc2hlcyBub3RoaW5nIGFuZCBpcyBub3QgcmVmdXNlZCcpOwpjb25zb2xlLmxvZygnUEFTUyBhbiBhcHAgcm91bmQgdGhhdCBtb3ZlZCB0aGUgdmVyc2lvbiBpcyBzdGlsbCBjaGVja2VkIGFuZCBzdGlsbCBwdWJsaXNoZXMnKTsKY29uc29sZS5sb2coJ1BBU1MgYSBtZXJnZSBjYXJyeWluZyBpdHMgcGFyZW50IHZlcnNpb24gY3V0cyBubyByZWxlYXNlLCBhbmQgb25lIHRoYXQgaW50cm9kdWNlcyBhIHZlcnNpb24gZG9lcycpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14132-publish-predicate.test.cjs') or '.', exist_ok=True)
io.open('tests/round14132-publish-predicate.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
              'the release are skipped')
        print('land: this round declares no version, so it carries the base\'s and publishes nothing - the version check and '
    if declares_version(files):
    if not declares_version(files):
    print('land: this round declares no version, so nothing is tagged and no release is cut for this merge')
"""
