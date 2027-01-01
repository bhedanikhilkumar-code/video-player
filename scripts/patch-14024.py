# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md c80a9dbcb4cc7a1c4e4c38b941c2f19974fdb33f181df00388c1d4f38e27960a"
HUNKS_0 = "rounds/NUMBERS.md 1 671"
WHOLEFILE_1 = "scripts/land.py debf5e3c09d0df2b9397574cb6178ad8354a6059d43131b6eb1a74547dcef99e a38d7087826ce80b10ece576aa43debd78a45f8de3251a4f80aa4f2a57162127"
HUNKS_1 = "scripts/land.py 3 3666"
WHOLEFILE_2 = "tests/round14024-load-timeout.test.cjs absent a50554c3b73663a47772eff7aee7e797d710738b5a338c21771d33e9215576a5"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index ef6724b53..398b61cc0 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2324,3 +2324,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14011 | w3-storage | 2026-12-25 | Round 14011 (w3-storage): a damaged library store is copied before a save replaces it |
 | 14022 | w6 | 2026-12-25 | Round 14022 (w6): the toast's dismiss button says one word |
 | 13906 | w4 | 2026-12-24 | Round 13906 (w4): a lane can run one guard through the landing runner |
+| 14024 | w4 | 2026-12-24 | Round 14024 (w4): the page-load step has a timeout, so a hang is a refusal and not a dead call |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index e3e812f06..60ef0193a 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -7388,6 +7388,29 @@ def named_bundles_sentence(missing, where, tail):
 
 
 
+SMOKE_LOAD_TIMEOUT = 90
+
+
+def run_smoke_load(root, env, timeout=SMOKE_LOAD_TIMEOUT):
+    """Run the page-load guard once, and never wait on it forever.
+
+    Round 14024 (w4), from main and w10's 13997: the load step had no timeout, so a hung page sat on "loading the tree once"
+    for seventeen minutes and the sandbox restart, not the landing, ended the call. A load that does not finish is a hang, and it
+    has to say so in its own words with the child's output kept - a page error and a load that never returns are different facts.
+    """
+    try:
+        return subprocess.run(['node', 'scripts/smoke-load.cjs', '--root', root],
+                              cwd=root, capture_output=True, text=True, env=env, timeout=timeout), None
+    except subprocess.TimeoutExpired as e:
+        partial = ''
+        for part in (getattr(e, 'stdout', None), getattr(e, 'stderr', None)):
+            if isinstance(part, bytes):
+                part = part.decode('utf-8', 'replace')
+            if part:
+                partial += part
+        return None, partial
+
+
 def preflight(root, base, patches, touched, markers_path, trust_plan=False, committing=True, deletes=()):
     """Refuse a patch written against a file that has moved, and a tree that lost another lane's work.
 
@@ -10574,8 +10597,12 @@ def main():
             # holds for about 25. The load belongs in the call that has the time for it, so the gate call runs it and
             # the report carries the result; the finish reads that result rather than loading the same bytes again.
             print('land: loading the tree once here, so the finish call does not have to')
-            smoke = subprocess.run(['node', 'scripts/smoke-load.cjs', '--root', root],
-                                   cwd=root, capture_output=True, text=True, env=env)
+            smoke, _hang = run_smoke_load(root, env)
+            if smoke is None:
+                _kept = keep_child_output(_hang, 'load-hang')
+                stop(5, 'the page did not finish loading in %d s - this is a load hang, not a page error, so no gate report '
+                        'was written and nothing will be committed.%s'
+                     % (SMOKE_LOAD_TIMEOUT, (' The load guard output before the hang is in %s.' % _kept) if _kept else ''))
             smoke_line = ((smoke.stdout + smoke.stderr).strip().splitlines() or ['SMOKE-FAIL no output'])[-1]
             print('land: ' + smoke_line)
             if smoke.returncode != 0:
@@ -10739,8 +10766,12 @@ def main():
               'not loaded again: ' + smoke_from_gate)
     else:
         print('land: loading the tree once, with the page errors captured')
-        smoke = subprocess.run(['node', 'scripts/smoke-load.cjs', '--root', root],
-                               cwd=root, capture_output=True, text=True, env=env)
+        smoke, _hang = run_smoke_load(root, env)
+        if smoke is None:
+            _kept = keep_child_output(_hang, 'load-hang')
+            stop(5, 'the page did not finish loading in %d s - this is a load hang, not a page error, so nothing was '
+                    'committed and no test was run.%s'
+                 % (SMOKE_LOAD_TIMEOUT, (' The load guard output before the hang is in %s.' % _kept) if _kept else ''))
         smoke_line = ((smoke.stdout + smoke.stderr).strip().splitlines() or ['SMOKE-FAIL no output'])[-1]
         print('land: ' + smoke_line)
         if smoke.returncode != 0:
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDMwCi8vIFJvdW5kIDE0MDI0ICh3NCksIHRvb2xpbmc6IHRoZSBwYWdlLWxvYWQgc3RlcCBoYXMgYSB0aW1lb3V0LCBzbyBhIGh1bmcgbG9hZCBpcyBhIHJlZnVzYWwgYW5kIG5vdCBhIGRlYWQgY2FsbC4KLy8KLy8gbWFpbidzIGZpbmQsIGZyb20gdzEwJ3MgMTM5OTc6IHRoZSBsb2FkIHN0ZXAgcHJpbnRlZCAibG9hZGluZyB0aGUgdHJlZSBvbmNlLCB3aXRoIHRoZSBwYWdlIGVycm9ycyBjYXB0dXJlZCIgYW5kIHRoZW4gc2F0IGZvcgovLyBzZXZlbnRlZW4gbWludXRlcyB1bnRpbCB0aGUgc2FuZGJveCByZXN0YXJ0IGVuZGVkIHRoZSBjYWxsLiBUaGlzIGRyaXZlcyBsYW5kLnJ1bl9zbW9rZV9sb2FkIC0gdGhlIGNhbGwgYm90aCBsb2FkIHNpdGVzIG5vdyB1c2UgLQovLyBhZ2FpbnN0IHJlYWwgY2hpbGRyZW46IG9uZSB0aGF0IG5ldmVyIHJldHVybnMsIG9uZSB0aGF0IGxvYWRzLCBhbmQgb25lIHRoYXQgZmFpbHMuIEEgZ3VhcmQgdGhhdCBvbmx5IHByb3ZlcyB0aGUgdGltZW91dCBmaXJlcwovLyBjYW5ub3QgdGVsbCBhIHRpbWVvdXQgZnJvbSBhIHN0ZXAgdGhhdCBoYXMgc3RvcHBlZCBydW5uaW5nIGF0IGFsbCwgc28gdGhlIEFDQ0VQVCBjYXNlIGlzIGhlcmUgdG9vLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgeyBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCBST09UID0gcGF0aC5yZXNvbHZlKHByb2Nlc3MuYXJndlsyXSB8fCBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7CmNvbnN0IExBTkQgPSBwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpOwoKY29uc3QgRFJJVkVSID0gU3RyaW5nLnJhd2AKaW1wb3J0IGltcG9ydGxpYi51dGlsLCBqc29uLCBvcywgc3VicHJvY2Vzcywgc3lzLCB0ZW1wZmlsZSwgdGltZQoKc3BlYyA9IGltcG9ydGxpYi51dGlsLnNwZWNfZnJvbV9maWxlX2xvY2F0aW9uKCdsYW5kJywgc3lzLmFyZ3ZbMV0pCmxhbmQgPSBpbXBvcnRsaWIudXRpbC5tb2R1bGVfZnJvbV9zcGVjKHNwZWMpCnNwZWMubG9hZGVyLmV4ZWNfbW9kdWxlKGxhbmQpCgpkZWYgcmVwbyhjaGlsZF9zcmMpOgogICAgZCA9IHRlbXBmaWxlLm1rZHRlbXAocHJlZml4PSdyb3VuZC1sb2FkdGltZW91dC0nKQogICAgb3MubWFrZWRpcnMob3MucGF0aC5qb2luKGQsICdzY3JpcHRzJyksIGV4aXN0X29rPVRydWUpCiAgICBvcGVuKG9zLnBhdGguam9pbihkLCAnc2NyaXB0cycsICdzbW9rZS1sb2FkLmNqcycpLCAndycpLndyaXRlKGNoaWxkX3NyYykKICAgIHJldHVybiBkCgpIQU5HID0gImNvbnNvbGUubG9nKCdTTU9LRS1TVEFSVCB0aGUgcGFnZSBpcyBsb2FkaW5nJyk7XG5zZXRUaW1lb3V0KGZ1bmN0aW9uICgpIHt9LCA2MDAwMCk7XG4iCk9LID0gImNvbnNvbGUubG9nKCdTTU9LRS1PSyB0aGUgcGFnZSBsb2FkZWQgYW5kIHRocmV3IG5vdGhpbmcnKTtcbnByb2Nlc3MuZXhpdCgwKTtcbiIKQkFEID0gImNvbnNvbGUuZXJyb3IoJ1NNT0tFLUZBSUwgdGhlIHBhZ2UgdGhyZXcnKTtcbnByb2Nlc3MuZXhpdCgxKTtcbiIKCm91dCA9IHsnaGFzX2hlbHBlcic6IGhhc2F0dHIobGFuZCwgJ3J1bl9zbW9rZV9sb2FkJyl9CmlmIG91dFsnaGFzX2hlbHBlciddOgogICAgZW52ID0gZGljdChvcy5lbnZpcm9uKQogICAgZCA9IHJlcG8oSEFORykKICAgIHQwID0gdGltZS50aW1lKCkKICAgIHByb2MsIGhhbmcgPSBsYW5kLnJ1bl9zbW9rZV9sb2FkKGQsIGVudiwgdGltZW91dD0yKQogICAgb3V0WydoYW5nX3NlY29uZHMnXSA9IHJvdW5kKHRpbWUudGltZSgpIC0gdDAsIDEpCiAgICBvdXRbJ2hhbmdfcHJvYyddID0gcHJvYyBpcyBOb25lCiAgICBvdXRbJ2hhbmdfb3V0cHV0J10gPSBoYW5nIG9yICcnCiAgICBzdWJwcm9jZXNzLnJ1bihbJ3JtJywgJy1yZicsIGRdKQoKICAgIGQgPSByZXBvKE9LKQogICAgcHJvYywgaGFuZyA9IGxhbmQucnVuX3Ntb2tlX2xvYWQoZCwgZW52LCB0aW1lb3V0PTMwKQogICAgb3V0Wydva19yYyddID0gTm9uZSBpZiBwcm9jIGlzIE5vbmUgZWxzZSBwcm9jLnJldHVybmNvZGUKICAgIG91dFsnb2tfc2FpZCddID0gJycgaWYgcHJvYyBpcyBOb25lIGVsc2UgKHByb2Muc3Rkb3V0IG9yICcnKSArIChwcm9jLnN0ZGVyciBvciAnJykKICAgIG91dFsnb2tfaGFuZyddID0gaGFuZwogICAgc3VicHJvY2Vzcy5ydW4oWydybScsICctcmYnLCBkXSkKCiAgICBkID0gcmVwbyhCQUQpCiAgICBwcm9jLCBoYW5nID0gbGFuZC5ydW5fc21va2VfbG9hZChkLCBlbnYsIHRpbWVvdXQ9MzApCiAgICBvdXRbJ2JhZF9yYyddID0gTm9uZSBpZiBwcm9jIGlzIE5vbmUgZWxzZSBwcm9jLnJldHVybmNvZGUKICAgIHN1YnByb2Nlc3MucnVuKFsncm0nLCAnLXJmJywgZF0pCmVsc2U6CiAgICBvdXQudXBkYXRlKHsnaGFuZ19zZWNvbmRzJzogTm9uZSwgJ2hhbmdfcHJvYyc6IE5vbmUsICdoYW5nX291dHB1dCc6IE5vbmUsCiAgICAgICAgICAgICAgICAnb2tfcmMnOiBOb25lLCAnb2tfc2FpZCc6IE5vbmUsICdva19oYW5nJzogTm9uZSwgJ2JhZF9yYyc6IE5vbmV9KQpwcmludChqc29uLmR1bXBzKG91dCkpCmA7Cgpjb25zdCBydW4gPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1CJywgJy1jJywgRFJJVkVSLCBMQU5EXSwgeyBjd2Q6IFJPT1QsIGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDEyMDAwMCB9KTsKaWYgKHJ1bi5zdGF0dXMgIT09IDApIHsKICBjb25zb2xlLmxvZygnRkFJTCB0aGUgbG9hZCBzdGVwIGNvdWxkIG5vdCBiZSBkcml2ZW4gOjogJyArICgocnVuLnN0ZGVyciB8fCAnJykgKyAocnVuLnN0ZG91dCB8fCAnJykpLnNwbGl0KCdcbicpLmZpbHRlcihCb29sZWFuKS5zbGljZSgtMykuam9pbignIHwgJykpOwogIHByb2Nlc3MuZXhpdCgxKTsKfQpjb25zdCByID0gSlNPTi5wYXJzZShydW4uc3Rkb3V0LnRyaW0oKS5zcGxpdCgnXG4nKS5wb3AoKSk7CmxldCBmYWlsZWQgPSAwOwpjb25zdCBjaGVjayA9IChuYW1lLCBmbikgPT4geyB0cnkgeyBmbigpOyBjb25zb2xlLmxvZygnUEFTUyAnICsgbmFtZSk7IH0gY2F0Y2ggKGUpIHsgZmFpbGVkKys7IGNvbnNvbGUubG9nKCdGQUlMICcgKyBuYW1lICsgJyA6OiAnICsgZS5tZXNzYWdlKTsgfSB9OwoKY2hlY2soJ2EgbG9hZCB0aGF0IG5ldmVyIHJldHVybnMgaXMgc3RvcHBlZCBhbmQgcmVwb3J0ZWQgYXMgYSBoYW5nJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmhhc19oZWxwZXIsIHRydWUsICd0aGUgbGFuZGluZyBydW5zIHRoZSBsb2FkIHN0ZXAgd2l0aCBubyB0aW1lb3V0IGF0IGFsbCcpOwogIGFzc2VydC5lcXVhbChyLmhhbmdfcHJvYywgdHJ1ZSwgJ2l0IHJldHVybmVkIGEgZmluaXNoZWQgcHJvY2VzcyBmb3IgYSBjaGlsZCB0aGF0IG5ldmVyIGV4aXRzJyk7CiAgYXNzZXJ0Lm9rKHIuaGFuZ19zZWNvbmRzIDwgMTUsICdpdCB0b29rICcgKyByLmhhbmdfc2Vjb25kcyArICcgcyB0byBnaXZlIHVwLCBzbyB0aGUgdGltZW91dCBpcyBub3QgdGhlIG9uZSBpdCB3YXMgaGFuZGVkJyk7CiAgYXNzZXJ0Lm1hdGNoKHIuaGFuZ19vdXRwdXQsIC9TTU9LRS1TVEFSVC8sICd0aGUgb3V0cHV0IHRoZSBjaGlsZCBwcmludGVkIGJlZm9yZSB0aGUgaGFuZyB3YXMgdGhyb3duIGF3YXk6ICcgKyBKU09OLnN0cmluZ2lmeShyLmhhbmdfb3V0cHV0KSk7Cn0pOwoKY2hlY2soJ2EgcGFnZSB0aGF0IGxvYWRzIGlzIGxlZnQgYWxvbmUgYW5kIHNheXMgc28nLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIub2tfcmMsIDAsICdhIGNsZWFuIGxvYWQgYW5zd2VyZWQgJyArIHIub2tfcmMgKyAnIGluc3RlYWQgb2YgMCcpOwogIGFzc2VydC5tYXRjaChyLm9rX3NhaWQsIC9TTU9LRS1PSy8sICdhIGNsZWFuIGxvYWQgc2FpZCAnICsgSlNPTi5zdHJpbmdpZnkoci5va19zYWlkKSk7CiAgYXNzZXJ0LmVxdWFsKHIub2tfaGFuZywgbnVsbCwgJ2EgY2xlYW4gbG9hZCB3YXMgdHJlYXRlZCBhcyBhIGhhbmcnKTsKfSk7CgpjaGVjaygnYSBwYWdlIHRoYXQgZmFpbHMgaXMgc3RpbGwgYSBmYWlsdXJlLCBub3QgYSBoYW5nJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmJhZF9yYywgMSwgJ2EgZmFpbGluZyBsb2FkIGFuc3dlcmVkICcgKyByLmJhZF9yYyArICcgaW5zdGVhZCBvZiAxJyk7Cn0pOwoKaWYgKGZhaWxlZCkgeyBjb25zb2xlLmxvZygnRkFJTEVEICcgKyBmYWlsZWQgKyAnIGNoZWNrKHMpJyk7IHByb2Nlc3MuZXhpdCgxKTsgfQo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14024-load-timeout.test.cjs') or '.', exist_ok=True)
io.open('tests/round14024-load-timeout.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
                                   cwd=root, capture_output=True, text=True, env=env)
                               cwd=root, capture_output=True, text=True, env=env)
            smoke = subprocess.run(['node', 'scripts/smoke-load.cjs', '--root', root],
        smoke = subprocess.run(['node', 'scripts/smoke-load.cjs', '--root', root],
"""
