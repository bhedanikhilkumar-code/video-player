# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md df6e0e54f984776712ee155f51856ee12d289ffa7b276cb25ffeb314d0de611f"
HUNKS_0 = "rounds/NUMBERS.md 1 665"
WHOLEFILE_1 = "scripts/land.py 78052c6c7f356cfffcb0d4fd375079fbf566907028ca641788e2c73f7e66bb27 675805cf9ea56fd4a68342a2b7f2e225bcc1474d90c728826f54ebd093b462f9"
HUNKS_1 = "scripts/land.py 4 5055"
WHOLEFILE_2 = "tests/round13889-pages-visible.test.cjs absent 5848c2683d34991794306353880fe1f22028c5e1c827e2ad74eb6ac3673193a8"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index cae5dd350..ff7d52aeb 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2241,3 +2241,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 13927 | w22 | 2026-12-24 | Round 13927 (w22): a patch module carries the change, not a copy of the file |
 | 13926 | w17 | 2026-12-24 | Round 13926 (w17): keyboard reachability, and the eight defects the instrument invented |
 | 13933 | w3-storage | 2026-12-24 | Round 13933 (w3-storage): a saved place that could not follow a renamed file says so |
+| 13889 | w4 | 2026-12-24 | Round 13889 (w4): a red Pages check is never silent |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 9e6658b1c..61ae7eeb9 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -4356,6 +4356,41 @@ def release_lock(tok, landed=None, lane=None):
         return False
 
 
+def pages_red_sentence(runs, merge_sha):
+    """One named line per red Pages check: what concluded, on which sha, and where to read it.
+
+    Round 13889 (w4), from main: "red Pages chup na rahe". The old line said only that something was red and named the sha; a lane
+    reading it had no check name and no run to open, and the site it protects is live.
+    """
+    bad = [r for r in (runs or [])
+           if 'Pages' in (r.get('name') or '') and (r.get('conclusion') or '') not in ('success', 'neutral', 'skipped')]
+    if not bad:
+        return 'land: no Pages check is red on %s' % merge_sha[:8]
+    return ' '.join('land: THE PAGES CHECK IS RED - "%s" concluded %s on %s; the live site (vp-player.pages.dev) may be broken: %s. '
+                    'This lane owns the revert: git revert -m 1 %s, then say so in one line.'
+                    % (r.get('name') or 'an unnamed check', r.get('conclusion') or 'unknown', merge_sha[:8],
+                       r.get('html_url') or 'no run url in the response', merge_sha[:8]) for r in bad)
+
+
+def wait_out_holding_checks(runs_now, tries=12, pause=5, sleep=None, say=None):
+    """Poll until no check is still running; name the one that outlived the wait, because the merge that follows is not silent.
+
+    Round 13889 (w4), from main: the loop broke out of its wait and merged anyway, printing nothing, so a lane reading its own log
+    could not tell a merge that waited from a merge that walked past a running check. Same wait; the expiry says what it expired on.
+    """
+    sleep = time.sleep if sleep is None else sleep
+    say = print if say is None else say
+    name = holding_check(runs_now())
+    for _ in range(tries):
+        if not name:
+            return None
+        sleep(pause)
+        name = holding_check(runs_now())
+    if name:
+        say('land: the "%s" check had not finished in %d s; merging anyway' % (name, tries * pause))
+    return name
+
+
 def pages_verdict(runs):
     """(settled, red, states) for a merged head's check runs, from the API's own fields."""
     pages = [r for r in (runs or []) if 'Pages' in (r.get('name') or '')]
@@ -4422,8 +4457,20 @@ def watch_pages(merge_sha, tok, limit=150):
     # watch costs about six calls per landing out of an allowance every lane is short of. It is off unless a lane asks for
     # it, and the lane that merged still owns a red Pages - the watch was never what made it notice.
     if not os.environ.get('VP_WATCH_PAGES'):
-        print('land: the Pages check on %s is not watched (it costs ~6 API calls a landing and has never been red). '
-              'VP_WATCH_PAGES=1 reads it.' % merge_sha[:8])
+        # Round 13889 (w4), from main: 13637 turned this watch off for its cost, and that also made a red Pages invisible - the
+        # live site (vp-player.pages.dev) can be broken by a merge and no lane is ever told. Off is not the same as blind: one read
+        # of the merged head's checks answers it, and a red one prints the line a lane needs to revert.
+        try:
+            runs = api('GET', '/repos/%s/commits/%s/check-runs' % (REPO, merge_sha), tok=tok).get('check_runs', [])
+        except Exception as e:
+            print('land: could not read the Pages check on %s (%s); the lane that merged owns it' % (merge_sha[:8], e))
+            return None
+        settled, red, states = pages_verdict(runs)
+        if red:
+            print(pages_red_sentence(runs, merge_sha))
+            return False
+        print('land: the Pages check on %s was read once and is %s - not watched past that, and not red'
+              % (merge_sha[:8], ', '.join(states) or 'absent'))
         return None
     t0 = time.time()
     delays = pages_poll_delays(limit)
@@ -4441,8 +4488,7 @@ def watch_pages(merge_sha, tok, limit=150):
         settled, red, states = pages_verdict(runs)
         if settled:
             if red:
-                print('land: THE PAGES CHECK IS RED on %s (%s). This lane owns the revert: git revert -m 1 %s, then '
-                      'say so in one line.' % (merge_sha[:8], ', '.join(red), merge_sha))
+                print(pages_red_sentence(runs, merge_sha))
             else:
                 print('land: the Pages check on %s is %s' % (merge_sha[:8], ', '.join(states)))
             return settled and not red
@@ -7506,10 +7552,7 @@ def resume(pr_number):
                 'added to. (%s)' % why)
     if verdict == 'wait':
         print('land: ' + why + '; polling up to 60s')
-        for _ in range(12):
-            time.sleep(5)
-            if not holding_check(runs_now()):
-                break
+        wait_out_holding_checks(runs_now)
         pull = api('GET', '/repos/%s/pulls/%s' % (REPO, pr_number), tok=tok)
         again, why2 = resume_plan(pull, runs_now())
         if again == 'reapply':
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDMwCi8vIFJvdW5kIDEzODg5ICh3NCksIHRvb2xpbmc6IGEgcmVkIFBhZ2VzIGNoZWNrIGlzIG5ldmVyIHNpbGVudCwgYW5kIGEgY2hlY2sgdGhhdCBvdXRsaXZlcyB0aGUgd2FpdCBzYXlzIHNvIGJlZm9yZSB0aGUgbWVyZ2UuCi8vCi8vIFRoZSBzaXRlIGlzIGxpdmUgYXQgdnAtcGxheWVyLnBhZ2VzLmRldi4gMTM2MzcgdHVybmVkIHRoZSB3YXRjaCBvZmYgZm9yIGl0cyBjb3N0IGFuZCB3aXRoIGl0IHdlbnQgdGhlIG9ubHkgbGluZSB0aGF0IGNvdWxkIHRlbGwgYQovLyBsYW5lIGl0cyBtZXJnZSBicm9rZSB0aGUgZGVwbG95LiBUaGlzIGRyaXZlcyB3YXRjaF9wYWdlcyB3aXRoIHRoZSBhcGkgZmFrZWQgLSBvbmUgcmVhZCB3aGVuIHRoZSB3YXRjaCBpcyBvZmYsIGEgbmFtZWQgbGluZSB3aGVuIGl0IGlzCi8vIHJlZCAtIGFuZCBkcml2ZXMgdGhlIHdhaXQgaGVscGVyIHdpdGggYSBydW5uZXIgdGhhdCBuZXZlciBzZXR0bGVzLCBzbyB0aGUgbWVyZ2UgdGhhdCBmb2xsb3dzIGlzIG5vdCBzaWxlbnQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpjb25zdCBvcyA9IHJlcXVpcmUoJ25vZGU6b3MnKTsKY29uc3QgeyBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwoKY29uc3QgUk9PVCA9IHBhdGgucmVzb2x2ZShwcm9jZXNzLmFyZ3ZbMl0gfHwgcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwoKY29uc3QgSEFSTkVTUyA9IFN0cmluZy5yYXdgCmltcG9ydCBpbXBvcnRsaWIudXRpbCwgaW8sIGpzb24sIG9zLCBzeXMsIGNvbnRleHRsaWIKUk9PVCA9IHN5cy5hcmd2WzFdCnNwZWMgPSBpbXBvcnRsaWIudXRpbC5zcGVjX2Zyb21fZmlsZV9sb2NhdGlvbignbGFuZCcsIG9zLnBhdGguam9pbihST09ULCAnc2NyaXB0cycsICdsYW5kLnB5JykpCmxhbmQgPSBpbXBvcnRsaWIudXRpbC5tb2R1bGVfZnJvbV9zcGVjKHNwZWMpCnNwZWMubG9hZGVyLmV4ZWNfbW9kdWxlKGxhbmQpCgpTSEEgPSAnYzBmZmVlJyArICcwJyAqIDM0ClVSTCA9ICdodHRwczovL2dpdGh1Yi5jb20vYmhlZGFuaWtoaWxrdW1hci1jb2RlL3ZpZGVvLXBsYXllci9ydW5zLzQyJwpSRUQgPSBbeyduYW1lJzogJ1BhZ2VzJywgJ3N0YXR1cyc6ICdjb21wbGV0ZWQnLCAnY29uY2x1c2lvbic6ICdmYWlsdXJlJywgJ2h0bWxfdXJsJzogVVJMfV0KR1JFRU4gPSBbeyduYW1lJzogJ1BhZ2VzJywgJ3N0YXR1cyc6ICdjb21wbGV0ZWQnLCAnY29uY2x1c2lvbic6ICdzdWNjZXNzJywgJ2h0bWxfdXJsJzogVVJMfV0KCmRlZiB3YXRjaChydW5zKToKICAgIGNhbGxzID0gW10KICAgIGRlZiBhcGkobWV0aG9kLCBwLCBib2R5PU5vbmUsIHRvaz1Ob25lLCBxdWlldD1GYWxzZSwgKiprdyk6CiAgICAgICAgY2FsbHMuYXBwZW5kKHApCiAgICAgICAgcmV0dXJuIHsnY2hlY2tfcnVucyc6IHJ1bnN9CiAgICBsYW5kLmFwaSA9IGFwaQogICAgb3MuZW52aXJvbi5wb3AoJ1ZQX1dBVENIX1BBR0VTJywgTm9uZSkKICAgIGJ1ZiA9IGlvLlN0cmluZ0lPKCkKICAgIHdpdGggY29udGV4dGxpYi5yZWRpcmVjdF9zdGRvdXQoYnVmKToKICAgICAgICBvdXQgPSBsYW5kLndhdGNoX3BhZ2VzKFNIQSwgJ3RvaycpCiAgICByZXR1cm4geydyZXN1bHQnOiBvdXQsICdzYWlkJzogYnVmLmdldHZhbHVlKCksICdjYWxscyc6IGxlbihjYWxscyl9CgpkZWYgd2FpdChzZXR0bGVzX2FmdGVyKToKICAgICIiInNldHRsZXNfYWZ0ZXIgTm9uZSA9IG5ldmVyIHNldHRsZXMuIiIiCiAgICBuID0geydwb2xscyc6IDAsICdzbGVlcHMnOiAwfQogICAgZGVmIHJ1bnNfbm93KCk6CiAgICAgICAgblsncG9sbHMnXSArPSAxCiAgICAgICAgaWYgc2V0dGxlc19hZnRlciBpcyBOb25lIG9yIG5bJ3BvbGxzJ10gPD0gc2V0dGxlc19hZnRlcjoKICAgICAgICAgICAgcmV0dXJuIFt7J25hbWUnOiAnQ2xvdWRmbGFyZSBQYWdlcycsICdzdGF0dXMnOiAnaW5fcHJvZ3Jlc3MnLCAnY29uY2x1c2lvbic6IE5vbmV9XQogICAgICAgIHJldHVybiBbeyduYW1lJzogJ0Nsb3VkZmxhcmUgUGFnZXMnLCAnc3RhdHVzJzogJ2NvbXBsZXRlZCcsICdjb25jbHVzaW9uJzogJ3N1Y2Nlc3MnfV0KICAgIHNhaWQgPSBbXQogICAgIyBhIHRyZWUgd2l0aG91dCB0aGUgaGVscGVyIGlzIGEgcmVkLCBub3QgYSBjcmFzaDogdGhlIHdhaXQgdGhhdCBtZXJnZXMgcGFzdCBhIHJ1bm5pbmcgY2hlY2sgc2lsZW50bHkgaXMgdGhlIGRlZmVjdAogICAgZm4gPSBnZXRhdHRyKGxhbmQsICd3YWl0X291dF9ob2xkaW5nX2NoZWNrcycsIE5vbmUpCiAgICBpZiBmbiBpcyBOb25lOgogICAgICAgIHJldHVybiB7J3JldHVybmVkJzogJ05PLUhFTFBFUicsICdzYWlkJzogc2FpZCwgJ3NsZWVwcyc6IDB9CiAgICBnb3QgPSBmbihydW5zX25vdywgc2xlZXA9bGFtYmRhIHM6IG4uX19zZXRpdGVtX18oJ3NsZWVwcycsIG5bJ3NsZWVwcyddICsgMSksIHNheT1zYWlkLmFwcGVuZCkKICAgIHJldHVybiB7J3JldHVybmVkJzogZ290LCAnc2FpZCc6IHNhaWQsICdzbGVlcHMnOiBuWydzbGVlcHMnXX0KCnByaW50KGpzb24uZHVtcHMoeydyZWQnOiB3YXRjaChSRUQpLCAnZ3JlZW4nOiB3YXRjaChHUkVFTiksICdzZXR0bGVzJzogd2FpdCgyKSwgJ25ldmVyJzogd2FpdChOb25lKX0pKQpgOwpjb25zdCBydW4gPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1jJywgSEFSTkVTUywgUk9PVF0sIHsgY3dkOiBST09ULCBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiA2MDAwMCB9KTsKaWYgKHJ1bi5zdGF0dXMgIT09IDApIHsKICBjb25zb2xlLmxvZygnRkFJTCB0aGUgUGFnZXMgcmVhZCBjb3VsZCBub3QgYmUgZHJpdmVuIDo6ICcgKyAoKHJ1bi5zdGRlcnIgfHwgJycpICsgKHJ1bi5zdGRvdXQgfHwgJycpKS5zcGxpdCgnXG4nKS5zbGljZSgtNCkuam9pbignIHwgJykpOwogIHByb2Nlc3MuZXhpdCgxKTsKfQpjb25zdCByID0gSlNPTi5wYXJzZShydW4uc3Rkb3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5wb3AoKSk7CmxldCBmYWlsZWQgPSAwOwpjb25zdCBjaGVjayA9IChuYW1lLCBmbikgPT4geyB0cnkgeyBmbigpOyBjb25zb2xlLmxvZygnUEFTUyAnICsgbmFtZSk7IH0gY2F0Y2ggKGUpIHsgZmFpbGVkKys7IGNvbnNvbGUubG9nKCdGQUlMICcgKyBuYW1lICsgJyA6OiAnICsgZS5tZXNzYWdlKTsgfSB9OwoKY2hlY2soJ2EgcmVkIFBhZ2VzIGNoZWNrIHByaW50cyBhIG5hbWVkIGxpbmUgd2l0aCB0aGUgc2hhIGFuZCB0aGUgcnVuIHVybCwgb24gb25lIHJlYWQnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIucmVkLmNhbGxzLCAxLCAndGhlIHJlZCByZWFkIHRvb2sgJyArIHIucmVkLmNhbGxzICsgJyBjYWxscywgbm90IG9uZScpOwogIGFzc2VydC5tYXRjaChyLnJlZC5zYWlkLCAvVEhFIFBBR0VTIENIRUNLIElTIFJFRC8sICdhIHJlZCBQYWdlcyBzYWlkIG5vdGhpbmc6ICcgKyByLnJlZC5zYWlkLnRyaW0oKSk7CiAgYXNzZXJ0Lm1hdGNoKHIucmVkLnNhaWQsIC8iUGFnZXMiLywgJ3RoZSBsaW5lIGRvZXMgbm90IG5hbWUgdGhlIGNoZWNrOiAnICsgci5yZWQuc2FpZC50cmltKCkpOwogIGFzc2VydC5tYXRjaChyLnJlZC5zYWlkLCBuZXcgUmVnRXhwKHIuU0hBID8gci5TSEEuc2xpY2UoMCwgOCkgOiAnYzBmZmVlMDAnKSwgJ3RoZSBsaW5lIGRvZXMgbm90IG5hbWUgdGhlIHNoYTogJyArIHIucmVkLnNhaWQudHJpbSgpKTsKICBhc3NlcnQubWF0Y2goci5yZWQuc2FpZCwgL3J1bnNcLzQyLywgJ3RoZSBsaW5lIGNhcnJpZXMgbm8gcnVuIHVybDogJyArIHIucmVkLnNhaWQudHJpbSgpKTsKICBhc3NlcnQuZXF1YWwoci5yZWQucmVzdWx0LCBmYWxzZSwgJ2EgcmVkIFBhZ2VzIGRpZCBub3QgcmVwb3J0IHRoZSByZWQgdG8gaXRzIGNhbGxlcicpOwp9KTsKCmNoZWNrKCdhIGdyZWVuIFBhZ2VzIGlzIHJlYWQgb25jZSBhbmQgc2F5cyBpdCBpcyBub3QgcmVkJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmdyZWVuLmNhbGxzLCAxLCAndGhlIGdyZWVuIHJlYWQgdG9vayAnICsgci5ncmVlbi5jYWxscyArICcgY2FsbHMsIG5vdCBvbmUnKTsKICBhc3NlcnQuZG9lc05vdE1hdGNoKHIuZ3JlZW4uc2FpZCwgL1JFRC8sICdhIGdyZWVuIFBhZ2VzIHByaW50ZWQgYSByZWQgbGluZTogJyArIHIuZ3JlZW4uc2FpZC50cmltKCkpOwp9KTsKCmNoZWNrKCdhIGNoZWNrIHRoYXQgc2V0dGxlcyBpcyBub3QgcmVwb3J0ZWQgYXMgb3V0bGl2aW5nIHRoZSB3YWl0JywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLnNldHRsZXMucmV0dXJuZWQsIG51bGwsICd0aGUgd2FpdCBpcyBub3QgZHJpdmVuIGJ5IGEgaGVscGVyIHRoYXQgcmVwb3J0cyB3aGF0IGl0IHdhaXRlZCBvbjogJyArIFN0cmluZyhyLnNldHRsZXMucmV0dXJuZWQpKTsKICBhc3NlcnQuZXF1YWwoci5zZXR0bGVzLnNhaWQubGVuZ3RoLCAwLCAnYSBzZXR0bGVkIGNoZWNrIHByb2R1Y2VkIGFuIGV4cGlyeSBsaW5lOiAnICsgSlNPTi5zdHJpbmdpZnkoci5zZXR0bGVzLnNhaWQpKTsKICBhc3NlcnQub2soci5zZXR0bGVzLnNsZWVwcyA8PSAzLCAndGhlIHdhaXQgc2xlcHQgJyArIHIuc2V0dGxlcy5zbGVlcHMgKyAnIHRpbWVzIGZvciBhIGNoZWNrIHRoYXQgc2V0dGxlZCBvbiB0aGUgdGhpcmQgcmVhZCcpOwp9KTsKCmNoZWNrKCdhIGNoZWNrIHRoYXQgb3V0bGl2ZXMgdGhlIHdhaXQgaXMgbmFtZWQgYmVmb3JlIHRoZSBtZXJnZScsICgpID0+IHsKICBhc3NlcnQuZXF1YWwoci5uZXZlci5yZXR1cm5lZCwgJ0Nsb3VkZmxhcmUgUGFnZXMnLCAndGhlIGV4cGlyeSBkaWQgbm90IHJlcG9ydCB0aGUgY2hlY2sgdGhhdCB3YXMgc3RpbGwgcnVubmluZycpOwogIGFzc2VydC5lcXVhbChyLm5ldmVyLnNhaWQubGVuZ3RoLCAxLCAndGhlIGV4cGlyeSBzYWlkICcgKyByLm5ldmVyLnNhaWQubGVuZ3RoICsgJyBsaW5lKHMpOiAnICsgSlNPTi5zdHJpbmdpZnkoci5uZXZlci5zYWlkKSk7CiAgYXNzZXJ0Lm1hdGNoKHIubmV2ZXIuc2FpZFswXSwgLyJDbG91ZGZsYXJlIFBhZ2VzIiBjaGVjayBoYWQgbm90IGZpbmlzaGVkIGluIDYwIHM7IG1lcmdpbmcgYW55d2F5LywgJ3RoZSBsaW5lIGRvZXMgbm90IHNheSB3aGF0IGl0IG1lcmdlZCBwYXN0OiAnICsgci5uZXZlci5zYWlkWzBdKTsKfSk7CmlmIChmYWlsZWQpIHsgY29uc29sZS5sb2coJ0ZBSUxFRCAnICsgZmFpbGVkICsgJyBjaGVjayhzKScpOyBwcm9jZXNzLmV4aXQoMSk7IH0K''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13889-pages-visible.test.cjs') or '.', exist_ok=True)
io.open('tests/round13889-pages-visible.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
                      'say so in one line.' % (merge_sha[:8], ', '.join(red), merge_sha))
                break
                print('land: THE PAGES CHECK IS RED on %s (%s). This lane owns the revert: git revert -m 1 %s, then '
              'VP_WATCH_PAGES=1 reads it.' % merge_sha[:8])
            if not holding_check(runs_now()):
            time.sleep(5)
        for _ in range(12):
        print('land: the Pages check on %s is not watched (it costs ~6 API calls a landing and has never been red). '
"""
