# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 5209eec90cbbeb719630d087db43197e132ad41af2aa25692b2ba6eeda426f78"
HUNKS_0 = "rounds/NUMBERS.md 1 716"
WHOLEFILE_1 = "scripts/land.py 78c4ffeeb7315dd533452dc1e588095dbb865d67fc6f4dddb0a4890a586209d6 928a6acd9d09b5cb5f56cf36631686ad2b28feb46bdba79bbe42d0971c128e13"
HUNKS_1 = "scripts/land.py 2 3340"
WHOLEFILE_2 = "tests/round13985-guard-env.test.cjs absent ff67e02005103bcbbe56906c469584705ed23343c8871272ec190054dd535e95"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index e4bb3002..8a0be8bd 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2294,3 +2294,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 13975 | queue | 2026-12-24 | Round 13975: a row whose link could not be opened can check it again, and becomes its items |
 | 13991 | w8 | 2026-12-24 | Round 13991 (worker 8): the dock-height hunt is closed clean |
 | 13992 | w16 | 2026-12-24 | Round 13992 (w16, tooling): the landing recipe says to assert the target is in the file you read |
+| 13985 | w4 | 2026-12-24 | Round 13985 (w4): guard_env hands git a contiguous GIT_CONFIG, and a base-fails verdict keeps the whole output |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 5e078b12..18a8d38f 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -4666,14 +4666,33 @@ def guard_env(env=None):
     the caller already set are kept and this one is appended, so a caller that configures git itself is not
     silently overridden.
     """
-    out = dict(env or os.environ.copy())
-    try:
-        count = int(out.get('GIT_CONFIG_COUNT') or 0)
-    except (TypeError, ValueError):
-        count = 0
-    out['GIT_CONFIG_KEY_%d' % count] = 'gc.auto'
-    out['GIT_CONFIG_VALUE_%d' % count] = '0'
-    out['GIT_CONFIG_COUNT'] = str(count + 1)
+    # Round 13985 (w4), from w3's find on 13983's landing: the caller's pairs were left where they were and this one was
+    # appended at GIT_CONFIG_COUNT's index, so an env whose COUNT was larger than its pairs - or whose pairs were numbered past it -
+    # handed git a gap, and every guard that shells git died on its first call with "missing config key GIT_CONFIG_KEY_n". On the
+    # base too, which turns a guard this round broke into "fails on the base too" and waives it. GIT_CONFIG_IS_CONTIGUOUS
+    # What git is handed is now always contiguous: the caller's pairs are renumbered from zero, this one goes last, and COUNT is
+    # what is actually there.
+    src = dict(env or os.environ.copy())
+    out = dict(src)
+    indices = set()
+    for name in list(out):
+        if name.startswith('GIT_CONFIG_KEY_') or name.startswith('GIT_CONFIG_VALUE_'):
+            suffix = name.rsplit('_', 1)[-1]
+            if suffix.isdigit():
+                indices.add(int(suffix))
+            del out[name]
+    out.pop('GIT_CONFIG_COUNT', None)
+    pairs = []
+    for i in sorted(indices):
+        key = src.get('GIT_CONFIG_KEY_%d' % i)
+        value = src.get('GIT_CONFIG_VALUE_%d' % i)
+        if key is not None and value is not None:
+            pairs.append((key, value))
+    pairs.append(('gc.auto', '0'))
+    for i, (key, value) in enumerate(pairs):
+        out['GIT_CONFIG_KEY_%d' % i] = key
+        out['GIT_CONFIG_VALUE_%d' % i] = value
+    out['GIT_CONFIG_COUNT'] = str(len(pairs))
     return out
 
 
@@ -8456,10 +8475,22 @@ def failure_line(completed, limit=200):
     lines = [l.strip() for l in text.splitlines() if l.strip()]
     if not lines:
         return ''
+    # Round 13985 (w4), from main and 13983: this sentence is what a lane reads when a guard is waived as inherited, and it
+    # carried one line - often the node banner, which says nothing. The whole output goes to a file and the sentence names it, so the
+    # guard that failed can be read rather than guessed at.
+    kept = ''
+    try:
+        import tempfile
+        fh = tempfile.NamedTemporaryFile('w', prefix='land-base-fail-', suffix='.txt', delete=False, encoding='utf-8')
+        fh.write(text)
+        fh.close()
+        kept = ' (full output: %s)' % fh.name
+    except Exception:
+        kept = ''
     for line in reversed(lines):
-        if not line.startswith('at ') and 'node:internal' not in line:
-            return line[:limit]
-    return lines[-1][:limit]
+        if not line.startswith('at ') and 'node:internal' not in line and not line.startswith('Node.js v'):
+            return (line[:limit] + kept)
+    return (lines[-1][:limit] + kept)
 
 
 def require_merged(args):
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDIwCi8vIFJvdW5kIDEzOTg1ICh3NCksIHRvb2xpbmc6IGd1YXJkX2VudiBoYW5kcyBnaXQgYSBjb250aWd1b3VzIEdJVF9DT05GSUdfKiwgYW5kIGEgYmFzZS1mYWlscyB2ZXJkaWN0IGtlZXBzIHRoZSBndWFyZCdzIHdob2xlIG91dHB1dC4KLy8KLy8gdzMncyBmaW5kOiBhIGNhbGxlciBlbnYgd2hvc2UgR0lUX0NPTkZJR19DT1VOVCB3YXMgbGFyZ2VyIHRoYW4gaXRzIHBhaXJzIG1hZGUgZXZlcnkgZ3VhcmQgdGhhdCBzaGVsbHMgZ2l0IGRpZSBvbiBpdHMgZmlyc3QgY2FsbCAtCi8vICJtaXNzaW5nIGNvbmZpZyBrZXkgR0lUX0NPTkZJR19LRVlfMSIgLSBvbiB0aGUgYmFzZSBhcyB3ZWxsIGFzIHRoZSB0cmVlLCBzbyB0aGUgZ3VhcmQgd2FzIHdhaXZlZCBhcyBpbmhlcml0ZWQuIFRoaXMgZHJpdmVzIGd1YXJkX2VudgovLyB3aXRoIHRoYXQgZXhhY3QgZW52IGFuZCB0aGVuIHJ1bnMgcmVhbCBnaXQgdW5kZXIgd2hhdCBpdCBwcm9kdWNlZCwgYW5kIGl0IGFza3MgZmFpbHVyZV9saW5lIHdoZXJlIHRoZSBndWFyZCdzIHdob2xlIG91dHB1dCB3ZW50Lgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgeyBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwoKY29uc3QgUk9PVCA9IHBhdGgucmVzb2x2ZShwcm9jZXNzLmFyZ3ZbMl0gfHwgcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwpjb25zdCBMQU5EID0gcGF0aC5qb2luKFJPT1QsICdzY3JpcHRzJywgJ2xhbmQucHknKTsKCmNvbnN0IERSSVZFUiA9IFN0cmluZy5yYXdgCmltcG9ydCBpbXBvcnRsaWIudXRpbCwganNvbiwgb3MsIHN1YnByb2Nlc3MsIHN5cywgdGVtcGZpbGUKCnNwZWMgPSBpbXBvcnRsaWIudXRpbC5zcGVjX2Zyb21fZmlsZV9sb2NhdGlvbignbGFuZCcsIHN5cy5hcmd2WzFdKQpsYW5kID0gaW1wb3J0bGliLnV0aWwubW9kdWxlX2Zyb21fc3BlYyhzcGVjKQpzcGVjLmxvYWRlci5leGVjX21vZHVsZShsYW5kKQoKZGVmIGNmZyhlbnYpOgogICAgcmV0dXJuIHtrOiB2IGZvciBrLCB2IGluIGVudi5pdGVtcygpIGlmIGsuc3RhcnRzd2l0aCgnR0lUX0NPTkZJRycpfQoKb3V0ID0ge30KZ2FwID0geydHSVRfQ09ORklHX0NPVU5UJzogJzInLCAnR0lUX0NPTkZJR19LRVlfMCc6ICdnYy5hdXRvJywgJ0dJVF9DT05GSUdfVkFMVUVfMCc6ICcwJ30Kb3V0WydnYXAnXSA9IGNmZyhsYW5kLmd1YXJkX2VudihnYXApKQpvdXRbJ2JhcmUnXSA9IGNmZyhsYW5kLmd1YXJkX2Vudih7J1BBVEgnOiBvcy5lbnZpcm9uLmdldCgnUEFUSCcsICcnKX0pKQpwYXN0ID0geydHSVRfQ09ORklHX0NPVU5UJzogJzEnLCAnR0lUX0NPTkZJR19LRVlfMCc6ICdnYy5hdXRvJywgJ0dJVF9DT05GSUdfVkFMVUVfMCc6ICcwJywKICAgICAgICAnR0lUX0NPTkZJR19LRVlfMSc6ICdjb3JlLmF1dG9jcmxmJywgJ0dJVF9DT05GSUdfVkFMVUVfMSc6ICdmYWxzZSd9Cm91dFsncGFzdCddID0gY2ZnKGxhbmQuZ3VhcmRfZW52KHBhc3QpKQoKZCA9IHRlbXBmaWxlLm1rZHRlbXAocHJlZml4PSdyb3VuZC1ndWFyZC1lbnYtJykKc3VicHJvY2Vzcy5ydW4oWydnaXQnLCAnaW5pdCcsICctcSddLCBjd2Q9ZCwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQpvdXRbJ3RyZWVfcnVuJ10gPSBzdWJwcm9jZXNzLnJ1bihbJ2dpdCcsICdjb25maWcnLCAnLS1nZXQnLCAnZ2MuYXV0byddLCBjd2Q9ZCwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlLAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICBlbnY9ZGljdChvcy5lbnZpcm9uLCAqKmNmZyhsYW5kLmd1YXJkX2VudihnYXApKSkpLnJldHVybmNvZGUKb3V0WydiYXNlX3J1biddID0gc3VicHJvY2Vzcy5ydW4oWydnaXQnLCAnY29uZmlnJywgJy0tZ2V0JywgJ2djLmF1dG8nXSwgY3dkPWQsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSwKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgZW52PWRpY3Qob3MuZW52aXJvbiwgKipnYXApKQpvdXRbJ2Jhc2VfcnVuJ10gPSBbb3V0WydiYXNlX3J1biddLnJldHVybmNvZGUsIChvdXRbJ2Jhc2VfcnVuJ10uc3RkZXJyIG9yICcnKS5zdHJpcCgpLnNwbGl0bGluZXMoKVstMTpdIG9yIFsnJ11dCnN1YnByb2Nlc3MucnVuKFsncm0nLCAnLXJmJywgZF0pCgpjbGFzcyBEb25lOgogICAgZGVmIF9faW5pdF9fKHNlbGYsIG91dF8sIGVycl8pOgogICAgICAgIHNlbGYuc3Rkb3V0LCBzZWxmLnN0ZGVyciA9IG91dF8sIGVycl8KCnNhaWQgPSBsYW5kLmZhaWx1cmVfbGluZShEb25lKCdQQVNTIGEgdGhpbmdcbicgKiAzICsgJ0Fzc2VydGlvbkVycm9yOiB0aGUgY2FyZCBsaXN0cyB0aGUgbmV3ZXN0IGZpcnN0XG4nLCAnTm9kZS5qcyB2MjIuMjMuNVxuJykpCm91dFsnc2FpZCddID0gc2FpZApvdXRbJ2tlcHQnXSA9IE5vbmUKaWYgJ2Z1bGwgb3V0cHV0OicgaW4gc2FpZDoKICAgIHAgPSBzYWlkLnNwbGl0KCdmdWxsIG91dHB1dDonKVsxXS5zdHJpcCgpLnJzdHJpcCgnKScpCiAgICBvdXRbJ2tlcHQnXSA9IFtvcy5wYXRoLmV4aXN0cyhwKSwgb3BlbihwLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKClbOjIwMF0gaWYgb3MucGF0aC5leGlzdHMocCkgZWxzZSAnJ10KcHJpbnQoanNvbi5kdW1wcyhvdXQpKQpgOwoKY29uc3QgcnVuID0gc3Bhd25TeW5jKCdweXRob24zJywgWyctQicsICctYycsIERSSVZFUiwgTEFORF0sIHsgY3dkOiBST09ULCBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiA5MDAwMCB9KTsKaWYgKHJ1bi5zdGF0dXMgIT09IDApIHsKICBjb25zb2xlLmxvZygnRkFJTCBndWFyZF9lbnYgY291bGQgbm90IGJlIGRyaXZlbiA6OiAnICsgKChydW4uc3RkZXJyIHx8ICcnKSArIChydW4uc3Rkb3V0IHx8ICcnKSkuc3BsaXQoJ1xuJykuZmlsdGVyKEJvb2xlYW4pLnNsaWNlKC0zKS5qb2luKCcgfCAnKSk7CiAgcHJvY2Vzcy5leGl0KDEpOwp9CmNvbnN0IHIgPSBKU09OLnBhcnNlKHJ1bi5zdGRvdXQudHJpbSgpLnNwbGl0KCdcbicpLnBvcCgpKTsKbGV0IGZhaWxlZCA9IDA7CmNvbnN0IGNoZWNrID0gKG5hbWUsIGZuKSA9PiB7IHRyeSB7IGZuKCk7IGNvbnNvbGUubG9nKCdQQVNTICcgKyBuYW1lKTsgfSBjYXRjaCAoZSkgeyBmYWlsZWQrKzsgY29uc29sZS5sb2coJ0ZBSUwgJyArIG5hbWUgKyAnIDo6ICcgKyBlLm1lc3NhZ2UpOyB9IH07CgpjaGVjaygnYSBjYWxsZXIgd2hvc2UgY291bnQgaXMgYWhlYWQgb2YgaXRzIHBhaXJzIGdldHMgYSBjb250aWd1b3VzIGVudicsICgpID0+IHsKICBhc3NlcnQuZXF1YWwoci5nYXAuR0lUX0NPTkZJR19DT1VOVCwgJzInLCAndGhlIGNvdW50IGlzICcgKyByLmdhcC5HSVRfQ09ORklHX0NPVU5UKTsKICBhc3NlcnQuZXF1YWwoci5nYXAuR0lUX0NPTkZJR19LRVlfMCwgJ2djLmF1dG8nLCAncGFpciAwIHdhcyBub3Qga2VwdCcpOwogIGFzc2VydC5lcXVhbChyLmdhcC5HSVRfQ09ORklHX0tFWV8xLCAnZ2MuYXV0bycsICdwYWlyIDEgaXMgJyArIEpTT04uc3RyaW5naWZ5KHIuZ2FwLkdJVF9DT05GSUdfS0VZXzEpKTsKICBhc3NlcnQuZXF1YWwoci5nYXAuR0lUX0NPTkZJR19WQUxVRV8xLCAnMCcsICdwYWlyIDEgaGFzIG5vIHZhbHVlJyk7CiAgYXNzZXJ0Lm9rKCEoJ0dJVF9DT05GSUdfS0VZXzInIGluIHIuZ2FwKSwgJ2EgdGhpcmQgcGFpciB3YXMgd3JpdHRlbicpOwp9KTsKCmNoZWNrKCdyZWFsIGdpdCBydW5zIHVuZGVyIHRoZSBlbnYgdGhlIGxhbmRpbmcgaGFuZHMgaXQnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIudHJlZV9ydW4sIDAsICdnaXQgZXhpdGVkICcgKyByLnRyZWVfcnVuICsgJyB1bmRlciB0aGUgbGFuZGluZ1wncyBlbnYnKTsKICBhc3NlcnQubm90RXF1YWwoci5iYXNlX3J1blswXSwgMCwgJ3RoZSBjYWxsZXIgZW52IHdhcyBmaW5lLCBzbyBub3RoaW5nIHdhcyBwcm92ZWQnKTsKICBhc3NlcnQubWF0Y2goU3RyaW5nKHIuYmFzZV9ydW5bMV0pLCAvbWlzc2luZyBjb25maWcga2V5fGNhbm5vdCBwYXJzZXx1bmFibGUgdG8gcGFyc2UvaSwgJ3RoZSBjYWxsZXIgZW52IGZhaWxlZCBmb3IgYW5vdGhlciByZWFzb246ICcgKyByLmJhc2VfcnVuWzFdKTsKfSk7CgpjaGVjaygnYSBjYWxsZXIgd2l0aCBubyBwYWlycyBvZiBpdHMgb3duIGdldHMgZXhhY3RseSBvbmUnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIuYmFyZS5HSVRfQ09ORklHX0NPVU5ULCAnMScsICd0aGUgY291bnQgaXMgJyArIHIuYmFyZS5HSVRfQ09ORklHX0NPVU5UKTsKICBhc3NlcnQuZXF1YWwoci5iYXJlLkdJVF9DT05GSUdfS0VZXzAsICdnYy5hdXRvJywgJ3RoZSBvbmUgcGFpciBpcyAnICsgSlNPTi5zdHJpbmdpZnkoci5iYXJlLkdJVF9DT05GSUdfS0VZXzApKTsKfSk7CgpjaGVjaygncGFpcnMgbnVtYmVyZWQgcGFzdCB0aGUgY291bnQgYXJlIGtlcHQsIG5vdCBkcm9wcGVkJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLnBhc3QuR0lUX0NPTkZJR19DT1VOVCwgJzMnLCAndGhlIGNvdW50IGlzICcgKyByLnBhc3QuR0lUX0NPTkZJR19DT1VOVCk7CiAgYXNzZXJ0LmVxdWFsKHIucGFzdC5HSVRfQ09ORklHX0tFWV8xLCAnY29yZS5hdXRvY3JsZicsICd0aGUgY2FsbGVyXCdzIHNlY29uZCBwYWlyIHdhcyBsb3N0Jyk7CiAgYXNzZXJ0LmVxdWFsKHIucGFzdC5HSVRfQ09ORklHX0tFWV8yLCAnZ2MuYXV0bycsICd0aGlzIG9uZSBpcyBub3QgbGFzdCcpOwp9KTsKCmNoZWNrKCdhIGJhc2UtZmFpbHMgdmVyZGljdCBrZWVwcyB0aGUgZ3VhcmRcJ3Mgd2hvbGUgb3V0cHV0IGluIGEgZmlsZScsICgpID0+IHsKICBhc3NlcnQubWF0Y2goci5zYWlkLCAvdGhlIGNhcmQgbGlzdHMgdGhlIG5ld2VzdCBmaXJzdC8sICd0aGUgbGluZSB0aGUgZ3VhcmQgcHJpbnRlZCBpcyBub3QgaW4gdGhlIHNlbnRlbmNlOiAnICsgci5zYWlkKTsKICBhc3NlcnQubWF0Y2goci5zYWlkLCAvZnVsbCBvdXRwdXQ6IFwvLywgJ3RoZSBzZW50ZW5jZSBuYW1lcyBubyBmaWxlOiAnICsgci5zYWlkKTsKICBhc3NlcnQub2soci5rZXB0ICYmIHIua2VwdFswXSwgJ3RoZSBmaWxlIGl0IG5hbWVzIGlzIG5vdCB0aGVyZScpOwogIGFzc2VydC5tYXRjaChTdHJpbmcoci5rZXB0WzFdKSwgL0Fzc2VydGlvbkVycm9yLywgJ3RoZSBmaWxlIGRvZXMgbm90IGNhcnJ5IHdoYXQgdGhlIGd1YXJkIHByaW50ZWQnKTsKfSk7CgppZiAoZmFpbGVkKSB7IGNvbnNvbGUubG9nKCdGQUlMRUQgJyArIGZhaWxlZCArICcgY2hlY2socyknKTsgcHJvY2Vzcy5leGl0KDEpOyB9Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13985-guard-env.test.cjs') or '.', exist_ok=True)
io.open('tests/round13985-guard-env.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
            return line[:limit]
        count = 0
        count = int(out.get('GIT_CONFIG_COUNT') or 0)
        if not line.startswith('at ') and 'node:internal' not in line:
    except (TypeError, ValueError):
    out = dict(env or os.environ.copy())
    out['GIT_CONFIG_COUNT'] = str(count + 1)
    out['GIT_CONFIG_KEY_%d' % count] = 'gc.auto'
    out['GIT_CONFIG_VALUE_%d' % count] = '0'
    return lines[-1][:limit]
    try:
"""
