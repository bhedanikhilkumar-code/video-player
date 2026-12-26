# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 507f25753bc22bb51a199e788911e41f385217fd8f806e57596491365ac25acc"
HUNKS_0 = "rounds/NUMBERS.md 1 682"
BASEFILE_1 = "scripts/land.py 2bf0d75aa98774dfe8a0c08fa6bf2cc5e8fdcc277d95dd09077d93ed3a44ea5a"
HUNKS_1 = "scripts/land.py 2 2333"
WHOLEFILE_2 = "tests/round14151-version-records-sync.test.cjs absent e05496242ffb51956f9b448d3c6f441436e4e74d51ef9a79bb1c204b80d70d93"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 9eee35b62..6527710bf 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2416,3 +2416,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14119 | w12 | 2026-12-25 | Round 14119 (w12): a due reminder rings once, in one tab, and not again after a reload |
 | 14135 | w4 | 2026-12-25 | Round 14135 (w4): the landing signs with the key its repository names |
 | 14143 | w11 | 2026-12-25 | Round 14143: clearing a history of one entry asks "1 entry will be removed" |
+| 14151 | w4 | 2026-12-25 | Round 14151 (w4): the three version records are read together and the landing says which wins |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 2816be26e..22fd1f26f 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -2794,6 +2794,29 @@ def version_for_number(root, number):
     return None
 
 
+def version_records_note(root, base, claimed, have=None):
+    """One sentence on the three places a version is recorded - the ref, the tree, and the base - and which one wins.
+
+    Round 14151 (w4), from w13's measurement on 14086: the base already carried 79.9.0 and the landing went on to merge,
+    because the landing compared the tree's version with the number it was about to write and never with the ref that named it.
+    A ref and a tree that disagree are a question with an answer, and the answer belongs in the log before anything is written.
+    """
+    have = version_in_tree(root) if have is None else have
+    base_v = version_at_base(root, base)
+    want = str(claimed or '').lstrip('v')
+    have_key = '.'.join(str(have or '').split('.')[:2])
+    base_key = '.'.join(str(base_v or '').split('.')[:2])
+    if not want or not have:
+        return ('the version records cannot all be read here (ref %r, tree %r), so this landing has nothing to compare'
+                % (claimed, have))
+    if have_key == want:
+        return ('the version ref and package.json agree on v%s - one version, and nothing is duplicated by this landing' % want)
+    if have_key == base_key:
+        return ("the ref names v%s and the tree still carries the base's %s, so this landing writes v%s" % (want, have, want))
+    return ('the ref names v%s and the tree carries %s, which this round set for itself - this landing writes v%s over it unless '
+            'the round declares %s, and the ref stays the record of what was asked for' % (want, have, want, have))
+
+
 def put_version_in_tree(root, base):
     """Put the version this round was given into package.json, after the prep has had its turn.
 
@@ -2835,6 +2858,7 @@ def put_version_in_tree(root, base):
     have = version_in_tree(root)
     if have is None:
         return None
+    print('land: %s' % version_records_note(root, base, claimed, have=have), flush=True)
     if have == file_version or have.startswith(want + '.'):
         print('land: package.json already carries %s, so the round keeps its own bytes' % have)
         return None
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDIwCi8vIFJvdW5kIDE0MTUxICh3NCksIHRvb2xpbmc6IHRoZSByZWYsIHRoZSB0cmVlIGFuZCB0aGUgYmFzZSBhcmUgcmVhZCB0b2dldGhlciwgYW5kIHRoZSBsYW5kaW5nIHNheXMgd2hpY2ggdmVyc2lvbiB3aW5zLgovLwovLyB3MTMncyBtZWFzdXJlbWVudCBvbiAxNDA4NjogdGhlIGJhc2UgYWxyZWFkeSBjYXJyaWVkIDc5LjkuMCBhbmQgdGhlIGxhbmRpbmcgd2VudCBvbiB0byBtZXJnZSwgYmVjYXVzZSB0aGUgbGFuZGluZyBjb21wYXJlZCB0aGUKLy8gdHJlZSdzIHZlcnNpb24gd2l0aCB0aGUgbnVtYmVyIGl0IHdhcyBhYm91dCB0byB3cml0ZSBhbmQgbmV2ZXIgd2l0aCB0aGUgcmVmIHRoYXQgbmFtZWQgaXQuIFRocmVlIHJlY29yZHMsIG5vIGNvbXBhcmlzb24sIGFuZCBhCi8vIHNlbnRlbmNlIG5vYm9keSBjb3VsZCBhY3Qgb24uIFRoaXMgZHJpdmVzIHB1dF92ZXJzaW9uX2luX3RyZWUgLSB0aGUgd3JpdGUgLSBpbiB0aGUgdGhyZWUgc2hhcGVzIHRoZSByZWNvcmRzIGNhbiB0YWtlLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgeyBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCBST09UID0gcGF0aC5yZXNvbHZlKHByb2Nlc3MuYXJndlsyXSB8fCBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7CmNvbnN0IExBTkQgPSBwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpOwoKY29uc3QgRFJJVkVSID0gU3RyaW5nLnJhd2AKaW1wb3J0IGltcG9ydGxpYi51dGlsLCBpbywgY29udGV4dGxpYiwganNvbiwgb3MsIHN1YnByb2Nlc3MsIHN5cywgdGVtcGZpbGUKCnNwZWMgPSBpbXBvcnRsaWIudXRpbC5zcGVjX2Zyb21fZmlsZV9sb2NhdGlvbignbGFuZCcsIHN5cy5hcmd2WzFdKQpsYW5kID0gaW1wb3J0bGliLnV0aWwubW9kdWxlX2Zyb21fc3BlYyhzcGVjKQpzcGVjLmxvYWRlci5leGVjX21vZHVsZShsYW5kKQoKZGVmIHNoKCphLCBjd2Q9Tm9uZSk6CiAgICByZXR1cm4gc3VicHJvY2Vzcy5ydW4obGlzdChhKSwgY3dkPWN3ZCwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQoKZGVmIHJlcG8oYmFzZV92ZXJzaW9uLCB0cmVlX3ZlcnNpb24pOgogICAgZCA9IHRlbXBmaWxlLm1rZHRlbXAocHJlZml4PSdyb3VuZC12ZXJzeW5jLScpCiAgICBzaCgnZ2l0JywgJ2luaXQnLCAnLXEnLCBkKQogICAgc2goJ2dpdCcsICdjb25maWcnLCAndXNlci5lbWFpbCcsICdnQGV4YW1wbGUuaW52YWxpZCcsIGN3ZD1kKQogICAgc2goJ2dpdCcsICdjb25maWcnLCAndXNlci5uYW1lJywgJ2cnLCBjd2Q9ZCkKICAgIG9wZW4ob3MucGF0aC5qb2luKGQsICdwYWNrYWdlLmpzb24nKSwgJ3cnKS53cml0ZShqc29uLmR1bXBzKHsnbmFtZSc6ICd2aWRlby1wbGF5ZXInLCAndmVyc2lvbic6IGJhc2VfdmVyc2lvbn0pICsgJ1xuJykKICAgIHNoKCdnaXQnLCAnYWRkJywgJy1BJywgY3dkPWQpCiAgICBzaCgnZ2l0JywgJ2NvbW1pdCcsICctcW0nLCAnYmFzZScsIGN3ZD1kKQogICAgYmFzZSA9IHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnLCBjd2Q9ZCkuc3Rkb3V0LnN0cmlwKCkKICAgIGlmIHRyZWVfdmVyc2lvbiAhPSBiYXNlX3ZlcnNpb246CiAgICAgICAgb3Blbihvcy5wYXRoLmpvaW4oZCwgJ3BhY2thZ2UuanNvbicpLCAndycpLndyaXRlKGpzb24uZHVtcHMoeyduYW1lJzogJ3ZpZGVvLXBsYXllcicsICd2ZXJzaW9uJzogdHJlZV92ZXJzaW9ufSkgKyAnXG4nKQogICAgcmV0dXJuIGQsIGJhc2UKCmRlZiBydW4oYmFzZV92ZXJzaW9uLCB0cmVlX3ZlcnNpb24sIGNsYWltZWQsIGtlZXBzPUZhbHNlKToKICAgIGQsIGJhc2UgPSByZXBvKGJhc2VfdmVyc2lvbiwgdHJlZV92ZXJzaW9uKQogICAgbGFuZC5fQ0xBSU1FRF9WRVJTSU9OID0gY2xhaW1lZAogICAgbGFuZC5fQUxMT0NBVEVEX1ZFUlNJT04gPSBjbGFpbWVkCiAgICBsYW5kLl9LRUVQU19ST1VORF9WRVJTSU9OID0ga2VlcHMKICAgIGxhbmQuX0RFQ0xBUkVTX1ZFUlNJT04gPSBUcnVlCiAgICBsYW5kLnRhZ3Nfb25fb3JpZ2luID0gbGFtYmRhIHJvb3Q6IHNldCgpCiAgICBvdXQgPSB7J3dyb3RlJzogTm9uZSwgJ2ZpbGUnOiBOb25lLCAnc2FpZCc6ICcnfQogICAgYnVmID0gaW8uU3RyaW5nSU8oKQogICAgdHJ5OgogICAgICAgIHdpdGggY29udGV4dGxpYi5yZWRpcmVjdF9zdGRvdXQoYnVmKToKICAgICAgICAgICAgb3V0Wyd3cm90ZSddID0gbGFuZC5wdXRfdmVyc2lvbl9pbl90cmVlKGQsIGJhc2UpCiAgICAgICAgb3V0WydmaWxlJ10gPSBqc29uLmxvYWQob3Blbihvcy5wYXRoLmpvaW4oZCwgJ3BhY2thZ2UuanNvbicpKSkuZ2V0KCd2ZXJzaW9uJykKICAgIGV4Y2VwdCBCYXNlRXhjZXB0aW9uIGFzIGU6CiAgICAgICAgb3V0Wyd3cm90ZSddID0gJ3JhaXNlZCAnICsgdHlwZShlKS5fX25hbWVfXyArICc6ICcgKyBzdHIoZSlbOjE2MF0KICAgIGZpbmFsbHk6CiAgICAgICAgb3V0WydzYWlkJ10gPSBidWYuZ2V0dmFsdWUoKS5zdHJpcCgpCiAgICAgICAgc2goJ3JtJywgJy1yZicsIGQpCiAgICByZXR1cm4gb3V0CgpwcmludChqc29uLmR1bXBzKHsKICAgICdoYXMnOiBoYXNhdHRyKGxhbmQsICd2ZXJzaW9uX3JlY29yZHNfbm90ZScpLAogICAgJ2FncmVlJzogcnVuKCc3OC45LjAnLCAnNzkuOS4wJywgJ3Y3OS45JyksCiAgICAnYmFzZSc6IHJ1bignNzguOS4wJywgJzc4LjkuMCcsICd2NzkuOScpLAogICAgJ293bic6IHJ1bignNzguOS4wJywgJzc5LjguMCcsICd2NzkuOScpLAp9KSkKYDsKCmNvbnN0IHIgPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1jJywgRFJJVkVSLCBMQU5EXSwgeyBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiA5MDAwMCB9KTsKbGV0IG91dDsKdHJ5IHsgb3V0ID0gSlNPTi5wYXJzZSgoci5zdGRvdXQgfHwgJycpLnNwbGl0KCdcbicpLm1hcCgobCkgPT4gbC50cmltKCkpLmZpbHRlcigobCkgPT4gbC5zdGFydHNXaXRoKCd7JykpLnBvcCgpKTsgfSBjYXRjaCAoZSkgewogIGNvbnNvbGUuZXJyb3IoJ3RoZSBkcml2ZXIgcHJpbnRlZCBubyB2ZXJkaWN0OlxuJyArIChyLnN0ZG91dCB8fCAnJykgKyAoci5zdGRlcnIgfHwgJycpKTsKICBwcm9jZXNzLmV4aXQoMSk7Cn0KYXNzZXJ0LmVxdWFsKG91dC5oYXMsIHRydWUsICdsYW5kLnB5IHJlYWRzIHRoZSB0aHJlZSB2ZXJzaW9uIHJlY29yZHMgbm93aGVyZSB0b2dldGhlcicpOwovLyBBLiBUaGUgcmVmIGFuZCB0aGUgdHJlZSBhZ3JlZTogb25lIHZlcnNpb24sIG5vdGhpbmcgZHVwbGljYXRlZCwgYW5kIHRoZSByb3VuZCBrZWVwcyBpdHMgb3duIGJ5dGVzLgphc3NlcnQubWF0Y2gob3V0LmFncmVlLnNhaWQsIC9hZ3JlZSBvbiB2NzlcLjkgLSBvbmUgdmVyc2lvbiwgYW5kIG5vdGhpbmcgaXMgZHVwbGljYXRlZC8sICd0aGUgYWdyZWVpbmcgY2FzZSBkb2VzIG5vdCBzYXkgdGhlcmUgaXMgb25lIHZlcnNpb246ICcgKyBvdXQuYWdyZWUuc2FpZCk7CmFzc2VydC5lcXVhbChvdXQuYWdyZWUuZmlsZSwgJzc5LjkuMCcsICd0aGUgYWdyZWVpbmcgY2FzZSBjaGFuZ2VkIHRoZSBmaWxlIHRvICcgKyBvdXQuYWdyZWUuZmlsZSk7CmFzc2VydC5lcXVhbChvdXQuYWdyZWUud3JvdGUsIG51bGwsICd0aGUgYWdyZWVpbmcgY2FzZSB3cm90ZSAnICsgSlNPTi5zdHJpbmdpZnkob3V0LmFncmVlLndyb3RlKSk7Ci8vIEIuIFRoZSB0cmVlIHN0aWxsIGNhcnJpZXMgdGhlIGJhc2UncyB2ZXJzaW9uOiB0aGUgbGFuZGluZyB3cml0ZXMgdGhlIHJlZidzLCBhbmQgc2F5cyBzby4KYXNzZXJ0Lm1hdGNoKG91dC5iYXNlLnNhaWQsIC90aGUgdHJlZSBzdGlsbCBjYXJyaWVzIHRoZSBiYXNlJ3MgNzhcLjlcLjAsIHNvIHRoaXMgbGFuZGluZyB3cml0ZXMgdjc5XC45LywgJ3RoZSBiYXNlIGNhc2UgZG9lcyBub3Qgc2F5IHdoaWNoIHdpbnM6ICcgKyBvdXQuYmFzZS5zYWlkKTsKYXNzZXJ0LmVxdWFsKG91dC5iYXNlLmZpbGUsICc3OS45LjAnLCAndGhlIGJhc2UgY2FzZSB3cm90ZSAnICsgb3V0LmJhc2UuZmlsZSk7Ci8vIEMuIFRoZSByb3VuZCBzZXQgaXRzIG93biBudW1iZXI6IHRoZSBzZW50ZW5jZSBuYW1lcyBib3RoIGFuZCBzYXlzIHdoaWNoIG9uZSB0aGUgbGFuZGluZyB3cml0ZXMuCmFzc2VydC5tYXRjaChvdXQub3duLnNhaWQsIC90aGUgcmVmIG5hbWVzIHY3OVwuOSBhbmQgdGhlIHRyZWUgY2FycmllcyA3OVwuOFwuMC8sICd0aGUgZGlzYWdyZWVtZW50IGlzIG5vdCBuYW1lZDogJyArIG91dC5vd24uc2FpZCk7CmFzc2VydC5tYXRjaChvdXQub3duLnNhaWQsIC90aGlzIGxhbmRpbmcgd3JpdGVzIHY3OVwuOSBvdmVyIGl0LywgJ3RoZSBkaXNhZ3JlZW1lbnQgZG9lcyBub3Qgc2F5IHdoaWNoIHdpbnM6ICcgKyBvdXQub3duLnNhaWQpOwoKY29uc29sZS5sb2coJ1BBU1MgYSByZWYgYW5kIGEgdHJlZSB0aGF0IGFncmVlIGFyZSBvbmUgdmVyc2lvbiwgd2l0aCBub3RoaW5nIGR1cGxpY2F0ZWQnKTsKY29uc29sZS5sb2coJ1BBU1MgYSB0cmVlIHN0aWxsIGNhcnJ5aW5nIHRoZSBiYXNlIHZlcnNpb24gaXMgdG9sZCB0aGUgbGFuZGluZyB3cml0ZXMgdGhlIHJlZlwncycpOwpjb25zb2xlLmxvZygnUEFTUyBhIHJvdW5kIHRoYXQgc2V0IGl0cyBvd24gbnVtYmVyIGlzIHRvbGQgd2hpY2ggb25lIHRoZSBsYW5kaW5nIHdyaXRlcyBvdmVyIGl0Jyk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14151-version-records-sync.test.cjs') or '.', exist_ok=True)
io.open('tests/round14151-version-records-sync.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
