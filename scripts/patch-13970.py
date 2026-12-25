# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md cad681da5903e4049f5ba91ef036d6c8f48fc6524365cb9bc4f8086e7ee26ec3"
HUNKS_0 = "rounds/NUMBERS.md 1 625"
BASEFILE_1 = "scripts/land.py f13efd6667e15a1353f2c50639274a597bff5c2e36f978f14fbaecb9f8641459"
HUNKS_1 = "scripts/land.py 4 4526"
WHOLEFILE_2 = "tests/round13970-such-test.test.cjs absent 26f3b1f1cfa6664d3508b537751cac99b8c95b97eeb41a1a71564591b0371a45"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 53e8ad57b..9ea663b74 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2359,3 +2359,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14074 | w19 | 2026-12-25 | Round 14074: clearing the favourites or Watch later asks first |
 | 14073 | w11 | 2026-12-25 | Round 14073: adding one clip range says one range |
 | 14063 | w16 | 2026-12-25 | Round 14063 (w16): the link line answers a no-op politely and an error as an alarm |
+| 13970 | w4 | 2026-12-25 | Round 13970 (w4): a test file that is not in the tree is refused by name |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 400b03099..959aebcb8 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -4796,6 +4796,13 @@ def guard_env(env=None):
 _LAST_GUARD_OUT = ''   # Round 13694 (w4): the output of the last guard run_guard started, for the verdict
 
 
+def no_such_test(root, tests):
+    # Round 13970 (w4): every path a landing is given is a claim about a file, and a --test naming nothing was the one
+    # claim nothing checked early - the finish refused it at the point it ran the file, and the gate, the re-apply and the
+    # stack paths did not. A round that cannot be proved by the test it names is refused before the gate, by name.
+    return [t for t in (tests or []) if not os.path.exists(os.path.join(root, t))]
+
+
 def guard_verdict(rel, code, took, budget, output=''):
     """(verdict, sentence): did this guard fail, or could it not run?
 
@@ -4813,6 +4820,16 @@ def guard_verdict(rel, code, took, budget, output=''):
         return 'could-not-run', ('%s could not run: it was killed at its own %.1f s budget after %.1f s, so it never finished and '
                                  'nothing it would have checked was checked' % (rel, budget, took))
     low = (output or '').lower()
+    # Round 13970 (w4), from w16's green runs: node says "Cannot find module '/path/to/tests/x.test.cjs'" for a guard file that is
+    # not in the tree, which is the same text as a dependency that is not installed - so a sample that named a file nobody has read as
+    # "the box, not the round", and the hole was counted as the machine's. The path is the evidence: when the module node could not
+    # find IS this guard, nothing about the tree was tested and nothing about the box was either. A_MISSING_FILE_IS_NOT_THE_BOX
+    _missing = re.search(r"cannot find module '([^']+)'", low) or re.search(r'cannot find module "([^"]+)"', low)
+    if _missing:
+        _wanted = os.path.basename(_missing.group(1).strip())
+        if _wanted and _wanted == os.path.basename(str(rel)):
+            return 'missing', ('%s is not in this tree: node could not find the guard file itself, so nothing ran. A guard that is '
+                               'not there is not a pass and not a box fault - the sample named a file nobody has.' % rel)
     # Round 13699 (w4): markers are matched as whole tokens, and a module comes before a network word. The bare substring
     # 'enotfound' is inside 'ModuleNotFoundError', which named 13332's missing yt-dlp a network outage - the same fault this
     # function exists to catch, inside the function. A guard that quotes a failure in its own fixture is named for what it
@@ -5812,6 +5829,12 @@ def guards_naming(root, files, budget=None, runner=None, env=None, jobs=None, re
 
     def one(item):
         path, rel, src = item
+        # Round 13970 (w4): a sampled guard whose file is not on disk is not spawned at all - it is counted as a guard that did
+        # not run, named in the log, and refused like any other hole. Running node on a path nobody has produces the
+        # module-not-found sentence that made this look like the box.
+        if not os.path.exists(os.path.join(root, rel)):
+            print('land: NOT RUN %s - the file is not in this tree, so nothing it would have checked was checked' % rel)
+            return 'missing', rel, 0.0, (path, rel, src, None)
         # Round 13601 (w4): a browser guard holds the browser slot for as long as it runs, so two of them are never
         # driving a page at once; everything else about the pool is unchanged. The slot is released in a finally because a
         # guard killed at its budget returns normally from run_guard and a slot nobody gives back would deadlock the sample.
@@ -10354,6 +10377,11 @@ def main():
         return subprocess.run(['git', 'cat-file', '-e', '%s:%s' % (args.base, path)],
                               cwd=root, capture_output=True).returncode == 0
 
+    _absent = no_such_test(root, args.test)
+    if _absent:
+        stop(2, 'no such test file: %s %s not in this tree, so the round cannot be proved by it. Nothing was committed - name the '
+                'test that is there, or drop it from the round.'
+             % (', '.join(_absent[:4]), 'is' if len(_absent) == 1 else 'are'))
     orphaned = [t for t in args.test if os.path.normpath(t) not in files_norm and not in_base(t)]
     if orphaned:
         stop(2, 'the test %s is named by --test but is neither among --files nor already in %s, so it would run here '
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDE1Ci8vIFJvdW5kIDEzOTcwICh3NCksIHRvb2xpbmc6IGEgdGVzdCBmaWxlIHRoYXQgaXMgbm90IGluIHRoZSB0cmVlIGlzIHJlZnVzZWQgYnkgbmFtZSwgYW5kIGEgZ3VhcmQgZmlsZSB0aGF0IGlzIG5vdCB0aGVyZSBpcyBub3QgdGhlIGJveC4KLy8KLy8gdzE2IHJlcG9ydGVkIHJ1bnMgZ3JlZW4gd2hpbGUgcnVubmluZyBhIGd1YXJkIGZpbGUgdGhhdCBkb2VzIG5vdCBleGlzdC4gbm9kZSdzICJDYW5ub3QgZmluZCBtb2R1bGUiIGZvciB0aGUgZ3VhcmQncyBPV04gcGF0aCBpcyB0aGUKLy8gc2FtZSB0ZXh0IGFzIGEgbWlzc2luZyBkZXBlbmRlbmN5LCBzbyBndWFyZF92ZXJkaWN0IGFuc3dlcmVkICJ0aGUgYm94LCBub3QgdGhlIHJvdW5kIiBhbmQgYSBob2xlIGluIHRoZSBzYW1wbGUgcmVhZCBhcyB0aGUgbWFjaGluZSdzLgovLyBUaGlzIGRyaXZlcyBndWFyZF92ZXJkaWN0IHdpdGggdGhlIHRocmVlIG91dHB1dHMgdGhhdCBtdXN0IGJlIHRvbGQgYXBhcnQgLSB0aGUgZ3VhcmQncyBvd24gZmlsZSBtaXNzaW5nLCBhIGRlcGVuZGVuY3kgbWlzc2luZywgYW5kIGFuCi8vIGFzc2VydGlvbiB0aGF0IGRpZCBub3QgaG9sZCAtIGFuZCB0aGUgaGVscGVyIHRoYXQgZmluZHMgdGhlIC0tdGVzdCBwYXRocyBhIHRyZWUgZG9lcyBub3QgY2FycnkuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCB7IHNwYXduU3luYyB9ID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7Cgpjb25zdCBST09UID0gcGF0aC5yZXNvbHZlKHByb2Nlc3MuYXJndlsyXSB8fCBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7CmNvbnN0IExBTkQgPSBwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpOwoKY29uc3QgRFJJVkVSID0gU3RyaW5nLnJhd2AKaW1wb3J0IGltcG9ydGxpYi51dGlsLCBqc29uLCBvcywgc3lzLCB0ZW1wZmlsZQoKc3BlYyA9IGltcG9ydGxpYi51dGlsLnNwZWNfZnJvbV9maWxlX2xvY2F0aW9uKCdsYW5kJywgc3lzLmFyZ3ZbMV0pCmxhbmQgPSBpbXBvcnRsaWIudXRpbC5tb2R1bGVfZnJvbV9zcGVjKHNwZWMpCnNwZWMubG9hZGVyLmV4ZWNfbW9kdWxlKGxhbmQpCgpvdXQgPSB7fQpvdXRbJ2hhc19oZWxwZXInXSA9IGhhc2F0dHIobGFuZCwgJ25vX3N1Y2hfdGVzdCcpCm93biA9ICJFcnJvcjogQ2Fubm90IGZpbmQgbW9kdWxlICcvdG1wL3Zici90ZXN0cy9yb3VuZDg1MDgtdGhlLXNhbXBsZS1yZXBvcnRzLWl0cy1oZWFkcm9vbS50ZXN0LmNqcyciCmRlcCA9ICJFcnJvcjogQ2Fubm90IGZpbmQgbW9kdWxlICdwbGF5d3JpZ2h0JyIKYmFkID0gIkFzc2VydGlvbkVycm9yIFtFUlJfQVNTRVJUSU9OXTogdGhlIGNhcmQgbGlzdHMgdGhlIG5ld2VzdCBmaXJzdCIKb3V0Wydvd25fbWlzc2luZyddID0gbGlzdChsYW5kLmd1YXJkX3ZlcmRpY3QoJ3Rlc3RzL3JvdW5kODUwOC10aGUtc2FtcGxlLXJlcG9ydHMtaXRzLWhlYWRyb29tLnRlc3QuY2pzJywgMSwgMC40LCAzMCwgb3duKSkKb3V0WydkZXBfbWlzc2luZyddID0gbGlzdChsYW5kLmd1YXJkX3ZlcmRpY3QoJ3Rlc3RzL3JvdW5kODUwOC10aGUtc2FtcGxlLXJlcG9ydHMtaXRzLWhlYWRyb29tLnRlc3QuY2pzJywgMSwgMC40LCAzMCwgZGVwKSkKb3V0Wydhc3NlcnRpb24nXSA9IGxpc3QobGFuZC5ndWFyZF92ZXJkaWN0KCd0ZXN0cy9yb3VuZDg1MDgtdGhlLXNhbXBsZS1yZXBvcnRzLWl0cy1oZWFkcm9vbS50ZXN0LmNqcycsIDEsIDAuNCwgMzAsIGJhZCkpCmQgPSB0ZW1wZmlsZS5ta2R0ZW1wKHByZWZpeD0ncm91bmQtc3VjaC10ZXN0LScpCm9wZW4ob3MucGF0aC5qb2luKGQsICdoZXJlLnRlc3QuY2pzJyksICd3Jykud3JpdGUoJy8vIHhcbicpCmlmIG91dFsnaGFzX2hlbHBlciddOgogICAgb3V0WydhYnNlbnQnXSA9IGxhbmQubm9fc3VjaF90ZXN0KGQsIFsnaGVyZS50ZXN0LmNqcycsICd0ZXN0cy9nb25lLnRlc3QuY2pzJ10pCiAgICBvdXRbJ3ByZXNlbnQnXSA9IGxhbmQubm9fc3VjaF90ZXN0KGQsIFsnaGVyZS50ZXN0LmNqcyddKQplbHNlOgogICAgb3V0WydhYnNlbnQnXSA9IE5vbmUKICAgIG91dFsncHJlc2VudCddID0gTm9uZQpwcmludChqc29uLmR1bXBzKG91dCkpCmA7Cgpjb25zdCBydW4gPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1CJywgJy1jJywgRFJJVkVSLCBMQU5EXSwgeyBjd2Q6IFJPT1QsIGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDYwMDAwIH0pOwppZiAocnVuLnN0YXR1cyAhPT0gMCkgewogIGNvbnNvbGUubG9nKCdGQUlMIHRoZSB2ZXJkaWN0cyBjb3VsZCBub3QgYmUgZHJpdmVuIDo6ICcgKyAoKHJ1bi5zdGRlcnIgfHwgJycpICsgKHJ1bi5zdGRvdXQgfHwgJycpKS5zcGxpdCgnXG4nKS5maWx0ZXIoQm9vbGVhbikuc2xpY2UoLTMpLmpvaW4oJyB8ICcpKTsKICBwcm9jZXNzLmV4aXQoMSk7Cn0KY29uc3QgciA9IEpTT04ucGFyc2UocnVuLnN0ZG91dC50cmltKCkuc3BsaXQoJ1xuJykucG9wKCkpOwpjb25zdCBzcmMgPSBmcy5yZWFkRmlsZVN5bmMoTEFORCwgJ3V0ZjgnKTsKbGV0IGZhaWxlZCA9IDA7CmNvbnN0IGNoZWNrID0gKG5hbWUsIGZuKSA9PiB7IHRyeSB7IGZuKCk7IGNvbnNvbGUubG9nKCdQQVNTICcgKyBuYW1lKTsgfSBjYXRjaCAoZSkgeyBmYWlsZWQrKzsgY29uc29sZS5sb2coJ0ZBSUwgJyArIG5hbWUgKyAnIDo6ICcgKyBlLm1lc3NhZ2UpOyB9IH07CgpjaGVjaygnYSBndWFyZCBmaWxlIHRoYXQgaXMgbm90IGluIHRoZSB0cmVlIGlzIG5vdCB0aGUgYm94JywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLm93bl9taXNzaW5nWzBdLCAnbWlzc2luZycsICdhIG1pc3NpbmcgZ3VhcmQgZmlsZSB3YXMgcmVhZCBhcyAnICsgci5vd25fbWlzc2luZ1swXSk7CiAgYXNzZXJ0Lm1hdGNoKHIub3duX21pc3NpbmdbMV0sIC9pcyBub3QgaW4gdGhpcyB0cmVlLywgJ3RoZSBzZW50ZW5jZSBkb2VzIG5vdCBzYXkgdGhlIGZpbGUgaXMgbWlzc2luZzogJyArIHIub3duX21pc3NpbmdbMV0pOwp9KTsKCmNoZWNrKCdhIGRlcGVuZGVuY3kgdGhhdCBpcyBub3QgaW5zdGFsbGVkIGlzIHN0aWxsIHRoZSBib3gnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIuZGVwX21pc3NpbmdbMF0sICdjb3VsZC1ub3QtcnVuJywgJ2EgbWlzc2luZyBkZXBlbmRlbmN5IHdhcyByZWFkIGFzICcgKyByLmRlcF9taXNzaW5nWzBdKTsKICBhc3NlcnQubWF0Y2goci5kZXBfbWlzc2luZ1sxXSwgL21vZHVsZSB3YXMgbm90IGluc3RhbGxlZC8sICd0aGUgc2VudGVuY2UgZG9lcyBub3Qgc2F5IHdoYXQgaXMgbWlzc2luZzogJyArIHIuZGVwX21pc3NpbmdbMV0pOwp9KTsKCmNoZWNrKCdhbiBhc3NlcnRpb24gdGhhdCBkaWQgbm90IGhvbGQgaXMgc3RpbGwgdGhlIHJvdW5kXCdzJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmFzc2VydGlvblswXSwgJ2ZhaWxlZCcsICdhIHJlYWwgZmFpbHVyZSB3YXMgcmVhZCBhcyAnICsgci5hc3NlcnRpb25bMF0pOwp9KTsKCmNoZWNrKCd0aGUgbGFuZGluZyBjYW4gbmFtZSB0aGUgLS10ZXN0IHBhdGhzIGEgdHJlZSBkb2VzIG5vdCBjYXJyeScsICgpID0+IHsKICBhc3NlcnQuZXF1YWwoci5oYXNfaGVscGVyLCB0cnVlLCAndGhlIGxhbmRpbmcgaGFzIG5vIG5vX3N1Y2hfdGVzdCwgc28gYSAtLXRlc3QgbmFtaW5nIG5vdGhpbmcgaXMgb25seSByZWZ1c2VkIHdoZXJlIGl0IGlzIHJ1bicpOwogIGFzc2VydC5kZWVwRXF1YWwoci5hYnNlbnQsIFsndGVzdHMvZ29uZS50ZXN0LmNqcyddLCAnaXQgYW5zd2VyZWQgJyArIEpTT04uc3RyaW5naWZ5KHIuYWJzZW50KSk7CiAgYXNzZXJ0LmRlZXBFcXVhbChyLnByZXNlbnQsIFtdLCAnYSBmaWxlIHRoYXQgaXMgdGhlcmUgd2FzIHJlcG9ydGVkIG1pc3Npbmc6ICcgKyBKU09OLnN0cmluZ2lmeShyLnByZXNlbnQpKTsKfSk7CgpjaGVjaygndGhlIHJlZnVzYWwgc2F5cyBubyBzdWNoIHRlc3QgZmlsZScsICgpID0+IHsKICBhc3NlcnQubWF0Y2goc3JjLCAvbm8gc3VjaCB0ZXN0IGZpbGUvLCAndGhlIHJlZnVzYWwgZG9lcyBub3QgbmFtZSB0aGUgZmF1bHQnKTsKfSk7CgppZiAoZmFpbGVkKSB7IGNvbnNvbGUubG9nKCdGQUlMRUQgJyArIGZhaWxlZCArICcgY2hlY2socyknKTsgcHJvY2Vzcy5leGl0KDEpOyB9Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13970-such-test.test.cjs') or '.', exist_ok=True)
io.open('tests/round13970-such-test.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
