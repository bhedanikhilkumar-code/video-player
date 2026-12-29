# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 961c6fff727f4b139e6c424b7c2ed59e49ec4915cf94ad6ef6f7ecafee1728ee"
HUNKS_0 = "rounds/NUMBERS.md 1 748"
BASEFILE_1 = "scripts/land.py 26198c423e7b2cd38bc1b3ba0fb312132cea0bc68f52b0ba066a6ce56d4ba0cb"
HUNKS_1 = "scripts/land.py 4 4487"
WHOLEFILE_2 = "tests/round13998-remote-claims.test.cjs absent 26775f276814a6bab1c849b338bcf8fb694b378e74f8e366fb7c5b84903219c2"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index ce6e11347..118127031 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2316,3 +2316,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14018 | w11 | 2026-12-25 | Round 14018: the toast-queue guard waits for a clear element before it measures the queue |
 | 14019 | w19 | 2026-12-25 | Round 14019: the check card's queue meter follows the queue while the card is open |
 | 14016 | w17 | 2026-12-25 | Round 14016 (w17): every painted disabled control is measured in both themes, and a disabled chip is readable and still  |
+| 13998 | w4 | 2026-12-24 | Round 13998 (w4): the allocator reads the claim refs on origin, and a new claim is pushed at once |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index e42c1e471..474ceb129 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -1550,6 +1550,43 @@ def ledger_numbers_at(root, ref='origin/main'):
             if line.startswith('|') and line.count('|') >= 4 and line.split('|')[1].strip().isdigit()}
 
 
+def remote_claim_numbers(root):
+    """The numbers that carry a claim ref on origin right now, read with git rather than from the cache.
+
+    Round 13998 (w4), from main and tonight's third clash: --number took its answer from claims_now(), which is a cache in the
+    shared clone, so it offered 13994 and 13995 while lane "queue" held both refs on the remote. A cache is a hint about the past; the
+    remote is the claim. CLAIMS_COME_FROM_THE_REMOTE. One ls-remote is git, not the API, and it is the one reading every lane can see.
+    """
+    try:
+        out = subprocess.run(['git', 'ls-remote', 'origin', 'refs/%s*' % CLAIM_PREFIX], cwd=root,
+                             capture_output=True, text=True, timeout=60)
+    except Exception:
+        return set()
+    nums = set()
+    for line in (out.stdout or '').splitlines():
+        ref = line.split('\t')[-1].strip()
+        if ref.startswith('refs/' + CLAIM_PREFIX):
+            tail = ref.rsplit('/', 1)[-1]
+            if tail.isdigit():
+                nums.add(tail)
+    return nums
+
+
+def push_claim_ref(root, number):
+    """Push a claim ref to origin, so the number is visible to every other lane before the round is built.
+
+    Round 13998 (w4), from main: a claim that exists only locally is invisible, and the lane that takes the same number next has
+    no way to know. git, not the API - one push, and the server refuses a ref that is already there.
+    """
+    ref = claim_ref(str(number))
+    try:
+        r = subprocess.run(['git', 'push', 'origin', '%s:%s' % (ref, ref)], cwd=root,
+                           capture_output=True, text=True, timeout=120)
+    except Exception:
+        return False
+    return r.returncode == 0
+
+
 def number_sentence(root, tok, lane='an unnamed lane'):
     """What --number prints: the number it has just claimed, alone on the first line, then what it skipped and why.
 
@@ -1568,6 +1605,8 @@ def number_sentence(root, tok, lane='an unnamed lane'):
     if not top:
         stop(2, 'no round number could be read from origin/main, so there is no next number to give. Fetch first.')
     claims = claims_now(tok)
+    # Round 13998 (w4): the cache above is a hint; these are the refs another lane can see.
+    remote = remote_claim_numbers(root)
     ledger = ledger_numbers_at(root)
     skipped = []
     candidate = top + 1
@@ -1577,6 +1616,10 @@ def number_sentence(root, tok, lane='an unnamed lane'):
             skipped.append('%s is already in %s on main' % (number, LEDGER))
             candidate += 1
             continue
+        if number in remote and number not in claims:
+            skipped.append('%s has a claim ref on origin, which the local cache did not have' % number)
+            candidate += 1
+            continue
         claim = claims.get(number)
         if claim:
             held = claim_lane(claim) or 'a lane that did not name itself'
@@ -9767,12 +9810,19 @@ def main():
             # Exactly one line may reach stdout, and it is the first bare-numeric one; a diagnostic that happens to be
             # digits on its own line would otherwise ride out beside the number and a lane would have two to choose from.
             _printed = False
+            _picked = None
             for _line in number_sentence(os.path.abspath(args.repo_dir or '.'), tok, lane).splitlines():
                 if _line.strip().isdigit() and not _printed:
                     print(_line)
+                    _picked = _line.strip()
                     _printed = True
                 else:
                     print(_line, file=sys.stderr)
+            # Round 13998 (w4), from main: the claim ref goes to origin the moment it exists, before the round is built, so the
+            # number is taken for every lane and not only for this clone.
+            if _picked and push_claim_ref(os.path.abspath(args.repo_dir or '.'), _picked):
+                print('land: pushed %s, so %s is claimed on origin and not only here'
+                      % (claim_ref(_picked), _picked), file=sys.stderr)
         if args.claim:
             claim_number(tok, args.claim, lane, args.why)
         if args.break_claim:
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDI1Ci8vIFJvdW5kIDEzOTk4ICh3NCksIHRvb2xpbmc6IHRoZSBhbGxvY2F0b3IgcmVhZHMgdGhlIGNsYWltIHJlZnMgb24gb3JpZ2luLCBhbmQgYSBuZXcgY2xhaW0gcmVmIGlzIHB1c2hlZCBiZWZvcmUgdGhlIHJvdW5kIGlzIGJ1aWx0LgovLwovLyBUb25pZ2h0J3MgdGhpcmQgY2xhc2g6IC0tbnVtYmVyIG9mZmVyZWQgMTM5OTQgYW5kIDEzOTk1IHdoaWxlIGxhbmUgInF1ZXVlIiBoZWxkIGJvdGggcmVmcyBvbiB0aGUgcmVtb3RlLCBiZWNhdXNlIHRoZSBhbGxvY2F0b3IgcmVhZAovLyBhIGxvY2FsIGNhY2hlLiBUaGlzIGRyaXZlcyB0aGUgcmVhbCBoZWxwZXJzIGFnYWluc3QgYSByZWFsIGJhcmUgcmVwb3NpdG9yeSBhcyBvcmlnaW4gLSB0aGUgbnVtYmVycyBjb21lIGJhY2sgZnJvbSB0aGUgcmVmcyB0aGF0IGFyZQovLyB0aGVyZSAtIGFuZCBkcml2ZXMgbnVtYmVyX3NlbnRlbmNlIGl0c2VsZiB3aXRoIHRoZSByZW1vdGUgY2xhaW0gc3R1YmJlZCwgdG8gc2VlIGl0IHNraXAgYSBudW1iZXIgdGhlIGNhY2hlIGRpZCBub3Qga25vdyBhYm91dC4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgc3Bhd25TeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLnJlc29sdmUocHJvY2Vzcy5hcmd2WzJdIHx8IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKY29uc3QgTEFORCA9IHBhdGguam9pbihST09ULCAnc2NyaXB0cycsICdsYW5kLnB5Jyk7Cgpjb25zdCBEUklWRVIgPSBTdHJpbmcucmF3YAppbXBvcnQgaW1wb3J0bGliLnV0aWwsIGpzb24sIG9zLCBzdWJwcm9jZXNzLCBzeXMsIHRlbXBmaWxlCgpzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oJ2xhbmQnLCBzeXMuYXJndlsxXSkKbGFuZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobGFuZCkKCmRlZiBzaCgqYSwgY3dkPU5vbmUpOgogICAgcmV0dXJuIHN1YnByb2Nlc3MucnVuKGxpc3QoYSksIGN3ZD1jd2QsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSkKCm91dCA9IHsnaGFzX3JlbW90ZSc6IGhhc2F0dHIobGFuZCwgJ3JlbW90ZV9jbGFpbV9udW1iZXJzJyksICdoYXNfcHVzaCc6IGhhc2F0dHIobGFuZCwgJ3B1c2hfY2xhaW1fcmVmJyl9CgpkID0gdGVtcGZpbGUubWtkdGVtcChwcmVmaXg9J3JvdW5kLWNsYWltcy0nKQpiYXJlID0gb3MucGF0aC5qb2luKGQsICdvcmlnaW4uZ2l0JykKd29yayA9IG9zLnBhdGguam9pbihkLCAnd29yaycpCnNoKCdnaXQnLCAnaW5pdCcsICctcScsICctLWJhcmUnLCBiYXJlKQpzaCgnZ2l0JywgJ2luaXQnLCAnLXEnLCB3b3JrKQpmb3IgaywgdiBpbiAoKCd1c2VyLmVtYWlsJywgJ2dAZXhhbXBsZS5pbnZhbGlkJyksICgndXNlci5uYW1lJywgJ2cnKSk6CiAgICBzaCgnZ2l0JywgJ2NvbmZpZycsIGssIHYsIGN3ZD13b3JrKQpvcGVuKG9zLnBhdGguam9pbih3b3JrLCAnZi50eHQnKSwgJ3cnKS53cml0ZSgneFxuJykKc2goJ2dpdCcsICdhZGQnLCAnLUEnLCBjd2Q9d29yayk7IHNoKCdnaXQnLCAnY29tbWl0JywgJy1xbScsICdiYXNlJywgY3dkPXdvcmspCnNoKCdnaXQnLCAncmVtb3RlJywgJ2FkZCcsICdvcmlnaW4nLCBiYXJlLCBjd2Q9d29yaykKc2goJ2dpdCcsICdwdXNoJywgJy1xJywgJ29yaWdpbicsICdIRUFEOnJlZnMvaGVhZHMvbWFpbicsIGN3ZD13b3JrKQpmb3IgbiBpbiAoJzEzOTk0JywgJzEzOTk1Jyk6CiAgICBzaCgnZ2l0JywgJ3B1c2gnLCAnLXEnLCAnb3JpZ2luJywgJ0hFQUQ6cmVmcy9jbGFpbXMvJyArIG4sIGN3ZD13b3JrKQoKaWYgb3V0WydoYXNfcmVtb3RlJ106CiAgICBvdXRbJ3JlbW90ZSddID0gc29ydGVkKGxhbmQucmVtb3RlX2NsYWltX251bWJlcnMod29yaykpCmVsc2U6CiAgICBvdXRbJ3JlbW90ZSddID0gTm9uZQoKaWYgb3V0WydoYXNfcHVzaCddOgogICAgc2goJ2dpdCcsICd1cGRhdGUtcmVmJywgJ3JlZnMvY2xhaW1zLzE0MDAxJywgJ0hFQUQnLCBjd2Q9d29yaykKICAgIG91dFsncHVzaGVkJ10gPSBsYW5kLnB1c2hfY2xhaW1fcmVmKHdvcmssICcxNDAwMScpCiAgICBvdXRbJ29uX29yaWdpbiddID0gJ3JlZnMvY2xhaW1zLzE0MDAxJyBpbiAoc2goJ2dpdCcsICdscy1yZW1vdGUnLCBiYXJlKS5zdGRvdXQgb3IgJycpCmVsc2U6CiAgICBvdXRbJ3B1c2hlZCddLCBvdXRbJ29uX29yaWdpbiddID0gTm9uZSwgTm9uZQoKIyB0aGUgYWxsb2NhdG9yIGl0c2VsZjogYSByZW1vdGUgY2xhaW0gdGhlIGxvY2FsIGNhY2hlIGRvZXMgbm90IGhhdmUgbXVzdCBiZSBza2lwcGVkCnNhaWQgPSAnJwppZiBoYXNhdHRyKGxhbmQsICdyZW1vdGVfY2xhaW1fbnVtYmVycycpOgogICAgbGFuZC5naXRfZmV0Y2ggPSBsYW1iZGEgKmEsICoqazogTm9uZQogICAgbGFuZC5oaWdoZXN0X3JvdW5kID0gbGFtYmRhIHJvb3Q6IDEzOTkzCiAgICBsYW5kLmxlZGdlcl9udW1iZXJzX2F0ID0gbGFtYmRhIHJvb3Q6IHNldCgpCiAgICBsYW5kLmNsYWltc19ub3cgPSBsYW1iZGEgdG9rOiB7fQogICAgbGFuZC5yZW1vdGVfY2xhaW1fbnVtYmVycyA9IGxhbWJkYSByb290OiB7JzEzOTk0J30KICAgIGxhbmQuY2xhaW1fbnVtYmVyID0gbGFtYmRhIHRvaywgbiwgbGFuZSwgd2h5LCBxdWlldD1GYWxzZSwgcmFjZV9vaz1GYWxzZTogTm9uZQogICAgc2FpZCA9IGxhbmQubnVtYmVyX3NlbnRlbmNlKCcvdG1wJywgJ3RvaycsICd3NCcpCm91dFsnZmlyc3QnXSA9IG5leHQoKGwuc3RyaXAoKSBmb3IgbCBpbiBzYWlkLnNwbGl0bGluZXMoKSBpZiBsLnN0cmlwKCkuaXNkaWdpdCgpKSwgJycpCm91dFsnc2FpZCddID0gc2FpZApzdWJwcm9jZXNzLnJ1bihbJ3JtJywgJy1yZicsIGRdKQpwcmludChqc29uLmR1bXBzKG91dCkpCmA7Cgpjb25zdCBydW4gPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1CJywgJy1jJywgRFJJVkVSLCBMQU5EXSwgeyBjd2Q6IFJPT1QsIGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDkwMDAwIH0pOwppZiAocnVuLnN0YXR1cyAhPT0gMCkgewogIGNvbnNvbGUubG9nKCdGQUlMIHRoZSBhbGxvY2F0b3IgY291bGQgbm90IGJlIGRyaXZlbiA6OiAnICsgKChydW4uc3RkZXJyIHx8ICcnKSArIChydW4uc3Rkb3V0IHx8ICcnKSkuc3BsaXQoJ1xuJykuZmlsdGVyKEJvb2xlYW4pLnNsaWNlKC0zKS5qb2luKCcgfCAnKSk7CiAgcHJvY2Vzcy5leGl0KDEpOwp9CmNvbnN0IHIgPSBKU09OLnBhcnNlKHJ1bi5zdGRvdXQudHJpbSgpLnNwbGl0KCdcbicpLnBvcCgpKTsKbGV0IGZhaWxlZCA9IDA7CmNvbnN0IGNoZWNrID0gKG5hbWUsIGZuKSA9PiB7IHRyeSB7IGZuKCk7IGNvbnNvbGUubG9nKCdQQVNTICcgKyBuYW1lKTsgfSBjYXRjaCAoZSkgeyBmYWlsZWQrKzsgY29uc29sZS5sb2coJ0ZBSUwgJyArIG5hbWUgKyAnIDo6ICcgKyBlLm1lc3NhZ2UpOyB9IH07CgpjaGVjaygndGhlIG51bWJlcnMgd2l0aCBhIGNsYWltIHJlZiBvbiBvcmlnaW4gYXJlIHJlYWQgZnJvbSB0aGUgcmVmcycsICgpID0+IHsKICBhc3NlcnQuZGVlcEVxdWFsKHIucmVtb3RlLCBbJzEzOTk0JywgJzEzOTk1J10sICdpdCBhbnN3ZXJlZCAnICsgSlNPTi5zdHJpbmdpZnkoci5yZW1vdGUpKTsKfSk7CgpjaGVjaygnYSBuZXcgY2xhaW0gcmVmIGlzIHB1c2hlZCBiZWZvcmUgdGhlIHJvdW5kIGlzIGJ1aWx0JywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLnB1c2hlZCwgdHJ1ZSwgJ3RoZSBwdXNoIHJlcG9ydGVkIGZhaWx1cmUnKTsKICBhc3NlcnQuZXF1YWwoci5vbl9vcmlnaW4sIHRydWUsICd0aGUgcmVmIGlzIG5vdCBvbiBvcmlnaW4gYWZ0ZXIgdGhlIHB1c2gnKTsKfSk7CgpjaGVjaygndGhlIGFsbG9jYXRvciBza2lwcyBhIG51bWJlciB0aGUgcmVtb3RlIGhhcyBhbmQgdGhlIGNhY2hlIGRvZXMgbm90JywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmZpcnN0LCAnMTM5OTUnLCAnaXQgb2ZmZXJlZCAnICsgci5maXJzdCArICcgd2hpbGUgMTM5OTQgaGFkIGEgY2xhaW0gcmVmIG9uIG9yaWdpbicpOwogIGFzc2VydC5tYXRjaChyLnNhaWQsIC9jbGFpbSByZWYgb24gb3JpZ2luLywgJ3RoZSBzZW50ZW5jZSBkb2VzIG5vdCBzYXkgd2h5IDEzOTk0IHdhcyBza2lwcGVkJyk7Cn0pOwoKaWYgKGZhaWxlZCkgeyBjb25zb2xlLmxvZygnRkFJTEVEICcgKyBmYWlsZWQgKyAnIGNoZWNrKHMpJyk7IHByb2Nlc3MuZXhpdCgxKTsgfQo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13998-remote-claims.test.cjs') or '.', exist_ok=True)
io.open('tests/round13998-remote-claims.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
