# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 2805a71e3e8f1957f39ad1b8fbe690f907aa544614b731ee382f6ebdac4f5d89"
HUNKS_0 = "rounds/NUMBERS.md 1 680"
WHOLEFILE_1 = "scripts/land.py b66b1c0dd545e28151f41ef14da2487d8eff42588fd536de977f9e6152a74090 2bf0d75aa98774dfe8a0c08fa6bf2cc5e8fdcc277d95dd09077d93ed3a44ea5a"
HUNKS_1 = "scripts/land.py 2 2684"
WHOLEFILE_2 = "tests/round14135-signing-key.test.cjs absent d0f1c435a170c1d6a77096a91198431d7229309c0c6240704cbb37e47149979c"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 928d5b3c8..e154c1dd3 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2414,3 +2414,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14134 | w4 | 2026-12-25 | Round 14134 (w4): the sample-tree guard asks for the allowance the tool computes |
 | 14121 | w17 | 2026-12-25 | Round 14121: the link box says it is invalid, and points at the sentence that says why |
 | 14119 | w12 | 2026-12-25 | Round 14119 (w12): a due reminder rings once, in one tab, and not again after a reload |
+| 14135 | w4 | 2026-12-25 | Round 14135 (w4): the landing signs with the key its repository names |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 5460caf21..2816be26e 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -8215,6 +8215,27 @@ NEEDS_TAG_HEAD = ('# Versions a landing merged without a tag\n\n'
                   '| tag | version | merge | why | day |\n| --- | --- | --- | --- | --- |\n')
 
 
+def signing_key_for(root):
+    """(key, why not) for the key this landing signs with, read from the repository's own config.
+
+    Round 14135 (w4), from w6's pinpoint: this read was `git -C <root> config --get user.signingkey`, which on a directory that
+    is not a repository answers with the GLOBAL value - and the global value on this box was the .pub file. The public key exists,
+    so the existence check passed, `git tag -s` was asked to sign with a key that cannot sign, git refused, and the landing cut an
+    unsigned tag after one line. The repository's own config is the only one that can be right for the repository being landed in.
+    """
+    try:
+        out = subprocess.run(['git', '-C', root, 'config', '--local', '--get', 'user.signingkey'],
+                             capture_output=True, text=True)
+    except OSError as e:
+        return '', 'the git config could not be read here (%s)' % e
+    key = (out.stdout or '').strip()
+    if not key:
+        return '', 'this repository sets no user.signingkey of its own'
+    if key.endswith('.pub'):
+        return '', 'this repository sets user.signingkey to %s, which is a public key and cannot sign' % key
+    return key, ''
+
+
 def signed_tag_push(tag, merge_sha, tok, root):
     """Sign the tag in this clone and push the ref, or return False and leave nothing behind.
 
@@ -8226,12 +8247,13 @@ def signed_tag_push(tag, merge_sha, tok, root):
     if API_STUB:
         # A stubbed landing has no network by design: signing pushes a ref, and a guard must never reach GitHub.
         return False
-    key = subprocess.run(['git', '-C', root, 'config', '--get', 'user.signingkey'],
-                         capture_output=True, text=True).stdout.strip()
+    key, why = signing_key_for(root)
     if not key:
+        print('land: %s, so the tag %s is cut unsigned' % (why, tag))
         return False
     key_path = key if os.path.isabs(key) else os.path.join(root, key)
     if not (os.path.exists(key_path) or os.path.exists(os.path.expanduser(key))):
+        print('land: the signing key %s this repository names is not a file here, so the tag %s is cut unsigned' % (key, tag))
         return False
     made = subprocess.run(['git', '-C', root, 'tag', '-s', tag, merge_sha, '-m',
                            'Round landing %s publishes %s' % (merge_sha[:8], tag)],
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDMwCi8vIFJvdW5kIDE0MTM1ICh3NCksIHRvb2xpbmc6IHRoZSBsYW5kaW5nIHNpZ25zIHdpdGggdGhlIGtleSBpdHMgcmVwb3NpdG9yeSBuYW1lcywgYW5kIG5ldmVyIHdpdGggYSBwdWJsaWMga2V5LgovLwovLyB3NidzIHBpbnBvaW50IG9uIHRoaXMgYm94OiBzaWduZWRfdGFnX3B1c2ggcmVhZCBgZ2l0IC1DIDxyb290PiBjb25maWcgLS1nZXQgdXNlci5zaWduaW5na2V5YC4gT24gYSBkaXJlY3RvcnkgdGhhdCBpcyBub3QgYQovLyByZXBvc2l0b3J5LCBnaXQgYW5zd2VycyBmcm9tIHRoZSBHTE9CQUwgY29uZmlnLCBhbmQgdGhlIGdsb2JhbCB2YWx1ZSB3YXMgL2hvbWUvc2FuZGJveC8uc3NoL3ZwX3NpZ25pbmcucHViLiBUaGUgLnB1YiBleGlzdHMsIHNvCi8vIHRoZSBleGlzdGVuY2UgY2hlY2sgcGFzc2VkLCBgZ2l0IHRhZyAtc2Agd2FzIGFza2VkIHRvIHNpZ24gd2l0aCBhIGtleSB0aGF0IGNhbm5vdCBzaWduLCBnaXQgcmVmdXNlZCwgYW5kIHRoZSBsYW5kaW5nIGN1dCBhbgovLyB1bnNpZ25lZCB0YWcgYWZ0ZXIgb25lIGxpbmUgLSB3aGljaCBpcyB0aGUgd2hvbGUgZGlzdGFuY2UgYmV0d2VlbiAibG9jYWxseSBzaWduZWQiIGFuZCAidmVyaWZpZWQgb24gR2l0SHViIi4KLy8KLy8gVGhyZWUgY2FzZXMgb24gcmVhbCBnaXQgcmVwb3NpdG9yaWVzOiBhIHJlcG8gd2hvc2Ugb3duIGNvbmZpZyBuYW1lcyBhIC5wdWIgKG5vIHNpZ25pbmcgYXR0ZW1wdCwgb25lIGxpbmUsIG5vIHRhZyksIGEgcmVwbyB0aGF0Ci8vIG5hbWVzIG5vIGtleSBhdCBhbGwgKHRoZSBzYW1lLCB3aXRoIGl0cyBvd24gcmVhc29uIC0gbmV2ZXIgdGhlIGdsb2JhbCB2YWx1ZSksIGFuZCBhIHJlcG8gdGhhdCBuYW1lcyBhIHByaXZhdGUga2V5IChhY2NlcHRlZCkuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCB7IHNwYXduU3luYyB9ID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLnJlc29sdmUocHJvY2Vzcy5hcmd2WzJdIHx8IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKY29uc3QgTEFORCA9IHBhdGguam9pbihST09ULCAnc2NyaXB0cycsICdsYW5kLnB5Jyk7Cgpjb25zdCBEUklWRVIgPSBTdHJpbmcucmF3YAppbXBvcnQgaW1wb3J0bGliLnV0aWwsIGpzb24sIG9zLCBzdWJwcm9jZXNzLCBzeXMsIHRlbXBmaWxlCgpzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oJ2xhbmQnLCBzeXMuYXJndlsxXSkKbGFuZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobGFuZCkKCmRlZiBzaCgqYSwgY3dkPU5vbmUpOgogICAgcmV0dXJuIHN1YnByb2Nlc3MucnVuKGxpc3QoYSksIGN3ZD1jd2QsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSkKCmRlZiByZXBvKGtleSk6CiAgICBkID0gdGVtcGZpbGUubWtkdGVtcChwcmVmaXg9J3JvdW5kLXNpZ25rZXktJykKICAgIHNoKCdnaXQnLCAnaW5pdCcsICctcScsIGQpCiAgICBzaCgnZ2l0JywgJ2NvbmZpZycsICd1c2VyLmVtYWlsJywgJ2dAZXhhbXBsZS5pbnZhbGlkJywgY3dkPWQpCiAgICBzaCgnZ2l0JywgJ2NvbmZpZycsICd1c2VyLm5hbWUnLCAnZycsIGN3ZD1kKQogICAgaWYga2V5IGlzIG5vdCBOb25lOgogICAgICAgIHNoKCdnaXQnLCAnY29uZmlnJywgJ3VzZXIuc2lnbmluZ2tleScsIGtleSwgY3dkPWQpCiAgICBvcGVuKG9zLnBhdGguam9pbihkLCAnZi50eHQnKSwgJ3cnKS53cml0ZSgneFxuJykKICAgIHNoKCdnaXQnLCAnYWRkJywgJy1BJywgY3dkPWQpCiAgICBzaCgnZ2l0JywgJ2NvbW1pdCcsICctcW0nLCAnb25lJywgY3dkPWQpCiAgICByZXR1cm4gZAoKb3V0ID0geydoYXNfcmVhZGVyJzogaGFzYXR0cihsYW5kLCAnc2lnbmluZ19rZXlfZm9yJyl9CnB1YiA9IG9zLnBhdGguam9pbih0ZW1wZmlsZS5ta2R0ZW1wKHByZWZpeD0ncm91bmQtcHViLScpLCAnay5wdWInKQpvcGVuKHB1YiwgJ3cnKS53cml0ZSgnc3NoLWVkMjU1MTkgQUFBQW5vdGhpbmdcbicpCnByaXYgPSBvcy5wYXRoLmpvaW4odGVtcGZpbGUubWtkdGVtcChwcmVmaXg9J3JvdW5kLXByaXYtJyksICdrJykKb3Blbihwcml2LCAndycpLndyaXRlKCdub3QgYSByZWFsIGtleSwgb25seSBhIHBhdGggdGhlIHJlYWRlciBtdXN0IGFjY2VwdFxuJykKCmRlZiBzaWduZWRfdGFnKHJvb3QpOgogICAgaW1wb3J0IGlvLCBjb250ZXh0bGliCiAgICBidWYgPSBpby5TdHJpbmdJTygpCiAgICB3aXRoIGNvbnRleHRsaWIucmVkaXJlY3Rfc3Rkb3V0KGJ1Zik6CiAgICAgICAgciA9IGxhbmQuc2lnbmVkX3RhZ19wdXNoKCd2MC4wLXNpZ25jaGVjaycsIHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnLCBjd2Q9cm9vdCkuc3Rkb3V0LnN0cmlwKCksICd0b2snLCByb290KQogICAgdGFncyA9IHNoKCdnaXQnLCAndGFnJywgJy1sJywgJ3YwLjAtc2lnbmNoZWNrJywgY3dkPXJvb3QpLnN0ZG91dC5zdHJpcCgpCiAgICByZXR1cm4geydyZXR1cm5lZCc6IHIsICdzYWlkJzogYnVmLmdldHZhbHVlKCkuc3RyaXAoKSwgJ3RhZyc6IHRhZ3N9CgppZiBvdXRbJ2hhc19yZWFkZXInXToKICAgIGZvciBuYW1lLCBrZXkgaW4gKCgncHVibGljJywgcHViKSwgKCdub25lJywgTm9uZSksICgncHJpdmF0ZScsIHByaXYpKToKICAgICAgICBkID0gcmVwbyhrZXkpCiAgICAgICAgdHJ5OgogICAgICAgICAgICBvdXRbbmFtZV0gPSBzaWduZWRfdGFnKGQpCiAgICAgICAgICAgIG91dFtuYW1lICsgJ19rZXknXSA9IGxhbmQuc2lnbmluZ19rZXlfZm9yKGQpCiAgICAgICAgZmluYWxseToKICAgICAgICAgICAgc2goJ3JtJywgJy1yZicsIGQpCnByaW50KGpzb24uZHVtcHMob3V0KSkKYDsKCmNvbnN0IHIgPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1jJywgRFJJVkVSLCBMQU5EXSwgeyBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiA2MDAwMCB9KTsKbGV0IG91dDsKdHJ5IHsgb3V0ID0gSlNPTi5wYXJzZSgoci5zdGRvdXQgfHwgJycpLnNwbGl0KCdcbicpLm1hcCgobCkgPT4gbC50cmltKCkpLmZpbHRlcigobCkgPT4gbC5zdGFydHNXaXRoKCd7JykpLnBvcCgpKTsgfSBjYXRjaCAoZSkgewogIGNvbnNvbGUuZXJyb3IoJ3RoZSBkcml2ZXIgcHJpbnRlZCBubyB2ZXJkaWN0OlxuJyArIChyLnN0ZG91dCB8fCAnJykgKyAoci5zdGRlcnIgfHwgJycpKTsKICBwcm9jZXNzLmV4aXQoMSk7Cn0KYXNzZXJ0LmVxdWFsKG91dC5oYXNfcmVhZGVyLCB0cnVlLCAnbGFuZC5weSBoYXMgbm8gcmVhZGVyIGZvciB0aGUgc2lnbmluZyBrZXkgaXRzIHJlcG9zaXRvcnkgbmFtZXMnKTsKCi8vIEEgcHVibGljIGtleSBpbiB0aGUgcmVwb3NpdG9yeSdzIG93biBjb25maWc6IG5vIHNpZ25pbmcgYXR0ZW1wdCwgb25lIGxpbmUgdGhhdCBzYXlzIHNvLCBhbmQgbm8gdGFnIGxlZnQgYmVoaW5kLgphc3NlcnQuZXF1YWwob3V0LnB1YmxpYy5yZXR1cm5lZCwgZmFsc2UsICdhIHRhZyB3YXMgcmVwb3J0ZWQgc2lnbmVkIHdpdGggYSBwdWJsaWMga2V5Jyk7CmFzc2VydC5tYXRjaChvdXQucHVibGljLnNhaWQsIC9wdWJsaWMga2V5IGFuZCBjYW5ub3Qgc2lnbi8sICd0aGUgbGFuZGluZyBkaWQgbm90IHNheSB0aGUga2V5IGNhbm5vdCBzaWduOiAnICsgb3V0LnB1YmxpYy5zYWlkKTsKYXNzZXJ0LmVxdWFsKG91dC5wdWJsaWMudGFnLCAnJywgJ2EgdGFnIHdhcyBjcmVhdGVkIGJ5IGEgbGFuZGluZyB0aGF0IGNvdWxkIG5vdCBzaWduIGl0Jyk7CgovLyBObyBrZXkgb2YgaXRzIG93bjogdGhlIGdsb2JhbCB2YWx1ZSBpcyBub3QgdXNlZCwgYW5kIHRoZSByZWFzb24gaXMgdGhlIHJlcG9zaXRvcnkncy4KYXNzZXJ0LmVxdWFsKG91dC5ub25lLnJldHVybmVkLCBmYWxzZSwgJ2EgdGFnIHdhcyByZXBvcnRlZCBzaWduZWQgYnkgYSByZXBvc2l0b3J5IHRoYXQgbmFtZXMgbm8ga2V5Jyk7CmFzc2VydC5tYXRjaChvdXQubm9uZS5zYWlkLCAvc2V0cyBubyB1c2VyXC5zaWduaW5na2V5IG9mIGl0cyBvd24vLCAndGhlIGxhbmRpbmcgZGlkIG5vdCBuYW1lIHRoZSBtaXNzaW5nIGtleTogJyArIG91dC5ub25lLnNhaWQpOwphc3NlcnQuZXF1YWwob3V0Lm5vbmUudGFnLCAnJywgJ2EgdGFnIHdhcyBjcmVhdGVkIGJ5IGEgbGFuZGluZyB3aXRoIG5vIGtleSBvZiBpdHMgb3duJyk7CgovLyBBIHByaXZhdGUga2V5IHRoZSByZXBvc2l0b3J5IG5hbWVzOiB0aGUgcmVhZGVyIGFjY2VwdHMgaXQgKG5vdGhpbmcgaXMgc2lnbmVkIGhlcmUgLSBhIHB1c2ggd291bGQgcmVhY2ggR2l0SHViKS4KYXNzZXJ0LmVxdWFsKG91dC5wcml2YXRlX2tleVswXSwgb3V0LnByaXZhdGVfa2V5WzBdICYmIG91dC5wcml2YXRlX2tleVswXSwgJ25vIHZlcmRpY3QgZm9yIHRoZSBwcml2YXRlLWtleSByZXBvc2l0b3J5Jyk7CmFzc2VydC5vayhvdXQucHJpdmF0ZV9rZXlbMF0gJiYgb3V0LnByaXZhdGVfa2V5WzBdLmluZGV4T2YoJy5wdWInKSA8IDAsICd0aGUgcmVhZGVyIHJlZnVzZWQgYSBwcml2YXRlIGtleTogJyArIEpTT04uc3RyaW5naWZ5KG91dC5wcml2YXRlX2tleSkpOwphc3NlcnQuZXF1YWwob3V0LnByaXZhdGVfa2V5WzFdLCAnJywgJ3RoZSByZWFkZXIgZ2F2ZSBhIHJlYXNvbiBmb3IgYSBrZXkgaXQgc2hvdWxkIGFjY2VwdDogJyArIEpTT04uc3RyaW5naWZ5KG91dC5wcml2YXRlX2tleSkpOwoKY29uc29sZS5sb2coJ1BBU1MgYSByZXBvc2l0b3J5IHRoYXQgbmFtZXMgYSBwdWJsaWMga2V5IGlzIHJlZnVzZWQsIHNheXMgc28sIGFuZCBsZWF2ZXMgbm8gdGFnJyk7CmNvbnNvbGUubG9nKCdQQVNTIGEgcmVwb3NpdG9yeSB0aGF0IG5hbWVzIG5vIGtleSBpcyByZWZ1c2VkIG9uIGl0cyBvd24gcmVhc29uLCBub3Qgb24gdGhlIGJveCBnbG9iYWwnKTsKY29uc29sZS5sb2coJ1BBU1MgYSByZXBvc2l0b3J5IHRoYXQgbmFtZXMgYSBwcml2YXRlIGtleSBpcyBhY2NlcHRlZCcpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14135-signing-key.test.cjs') or '.', exist_ok=True)
io.open('tests/round14135-signing-key.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
                         capture_output=True, text=True).stdout.strip()
    key = subprocess.run(['git', '-C', root, 'config', '--get', 'user.signingkey'],
"""
