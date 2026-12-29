# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "scripts/sweep-guards.py 39b3e983e1fa8429a68bc9fe3805a0d5f5a32939cdb12ee7ff161a2e1ebdb7ca 64012e7ac74d9aa7153f456c24d2c8ede20fe9d85c36cd6026b0ce1ffa47a7cd"
HUNKS_0 = "scripts/sweep-guards.py 3 3454"
WHOLEFILE_1 = "tests/round15054-a-browser-guard-gets-the-budget-it-declares.test.cjs absent f5cc4a84d1f73952aed0cd8aed5f88da1ab00cf3a56ffbcc459b3b794a3e3730"
HUNK_0 = r"""
diff --git a/scripts/sweep-guards.py b/scripts/sweep-guards.py
index af1b6a413..41ecb8f5f 100644
--- a/scripts/sweep-guards.py
+++ b/scripts/sweep-guards.py
@@ -588,8 +588,10 @@ def main(argv=None):
     ap.add_argument('--browser-jobs', type=int, default=None,
                     help='run this many browser guards at once (default: one per CPU, capped at %d; a browser launch is '
                          'heavy, so this is capped)' % MAX_JOBS)
-    ap.add_argument('--browser-timeout', type=int, default=120,
-                    help='kill a browser guard after this many seconds (default 120)')
+    ap.add_argument('--browser-timeout', type=int, default=None,
+                    help='kill a browser guard after this many seconds (default: the budget the guard declares in its own '
+                         'GUARD-BUDGET line, else 60 for a .browser.cjs - the same rule a landing uses; pass a number only '
+                         'to override it)')
     ap.add_argument('--browser-offset-file', default=None,
                     help='where the browser slice counter lives (default %s, or VP_BROWSER_OFFSET_FILE) - a file, so the '
                          'slice survives a restart' % DEFAULT_BROWSER_OFFSET_FILE)
@@ -721,7 +723,16 @@ def main(argv=None):
                      bslice['total'], bslice['next'], bslice['path']),
                   file=sys.stderr if args.json else sys.stdout)
         with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, browser_jobs)) as pool:
-            bfutures = [pool.submit(run_one, args.root, name, args.browser_timeout, args.browser_timeout) for name in bsample]
+            # Round 15054 (w4): the sample used to run every browser guard against one wall, the caller's or a flat 120,
+            # so a guard that declares its own GUARD-BUDGET was measured against somebody else's number - a 79 s guard
+            # declared 110 and was cut at the 60 a caller passed, and recorded as unfinished rather than measured. The
+            # landing already gives a guard the budget it declares; the sweep does the same now, and a number on the
+            # command line is an override rather than the rule.
+            def browser_wall(name):
+                if args.browser_timeout is not None:
+                    return float(args.browser_timeout)
+                return declared_budget(os.path.join(args.root, 'tests', name))
+            bfutures = [pool.submit(run_one, args.root, name, browser_wall(name), browser_wall(name)) for name in bsample]
             for name, fut in zip(bsample, bfutures):
                 r = fut.result()
                 browser_results.append(r)
@@ -840,7 +851,7 @@ def main(argv=None):
     for r in b_timeout:
         print('sweep: BROWSER TIMEOUT %s was still running at %.0fs against the %ds wall, with %d job(s) on %d CPU(s) - it '
               'did not finish, so it is not red and it is not passing. Re-run it alone before believing anything about it.'
-              % (r['guard'], r['seconds'], args.browser_timeout, browser_jobs, os.cpu_count() or 1))
+              % (r['guard'], r['seconds'], r.get('budget') or args.browser_timeout or 0, browser_jobs, os.cpu_count() or 1))
     if red:
         print('sweep: fix a red guard where it belongs - it is rot on main, not a landing\'s to route around')
     # Round 11130, from main: the grouping is the part that gets acted on. A red that is named but unowned is the shape
"""
F1 = base64.b64decode(r'''Ly8gR3VhcmQ6IGEgYnJvd3NlciBndWFyZCBpcyBnaXZlbiB0aGUgYnVkZ2V0IGl0IGRlY2xhcmVzLCBhbmQgYSBudW1iZXIgb24gdGhlIGNvbW1hbmQgbGluZSBpcyBhbiBvdmVycmlkZS4KLy8gUm91bmQgMTUwNTQgKHc0KTogdGhlIHN3ZWVwIHJhbiBldmVyeSBicm93c2VyIGd1YXJkIGFnYWluc3Qgb25lIHdhbGwgLSB0aGUgY2FsbGVyJ3MsIG9yIGEgZmxhdCAxMjAgLSBzbyBhIGd1YXJkIHRoYXQKLy8gZGVjbGFyZWQgMTEwIHNlY29uZHMgd2FzIGN1dCBhdCB0aGUgNjAgYSBjYWxsZXIgcGFzc2VkIGFuZCByZWNvcmRlZCBhcyB1bmZpbmlzaGVkIHJhdGhlciB0aGFuIG1lYXN1cmVkLiBUaGlzIGRyaXZlcyB0aGUKLy8gcmVhbCB0b29sIGFnYWluc3QgYSBmaXh0dXJlIHRyZWU6IGEgZ3VhcmQgdGhhdCBkZWNsYXJlcyBzZXZlbiBzZWNvbmRzIGFuZCB0YWtlcyBuaW5lIG11c3QgYmUgY3V0IChpdCBkZWNsYXJlZCBzZXZlbiksIGFuZAovLyB0aGUgc2FtZSBndWFyZCBtdXN0IGZpbmlzaCB3aGVuIHRoZSBjYWxsZXIgb3ZlcnJpZGVzIHRoZSB3YWxsLiBJdCBtZWFzdXJlcyB0aGUgdG9vbCdzIGJlaGF2aW91ciwgbm90IGl0cyBzb3VyY2UuCi8vIFJ1biB3aXRoOiBub2RlIHRlc3RzL3JvdW5kMTUwNTQtYS1icm93c2VyLWd1YXJkLWdldHMtdGhlLWJ1ZGdldC1pdC1kZWNsYXJlcy50ZXN0LmNqcwovLyBHVUFSRC1CVURHRVQ6IDEyMHMKY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgc3Bhd25TeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IG9zID0gcmVxdWlyZSgnbm9kZTpvcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCByb290ID0gcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IHN3ZWVwID0gcGF0aC5qb2luKHJvb3QsICdzY3JpcHRzJywgJ3N3ZWVwLWd1YXJkcy5weScpOwphc3NlcnQub2soZnMuZXhpc3RzU3luYyhzd2VlcCksICd0aGUgc3dlZXAgdG9vbCBpcyBpbiB0aGlzIHRyZWU6ICcgKyBzd2VlcCk7Cgpjb25zdCB0bXAgPSBmcy5ta2R0ZW1wU3luYyhwYXRoLmpvaW4ob3MudG1wZGlyKCksICdzd2VlcC1idWRnZXQtJykpOwpmcy5ta2RpclN5bmMocGF0aC5qb2luKHRtcCwgJ3Rlc3RzJykpOwovLyB0aGUgbm9kZSBwYXNzIG5lZWRzIG9uZSBndWFyZCBvZiBpdHMgb3duLCBvciB0aGUgdG9vbCByZXBvcnRzICJubyBndWFyZCBtYXRjaGVzIiBhbmQgbmV2ZXIgcmVhY2hlcyB0aGUgc2FtcGxlCmZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKHRtcCwgJ3Rlc3RzJywgJ3p6LW5vZGUudGVzdC5janMnKSwgJ2NvbnNvbGUubG9nKCJvayAtIGZpeHR1cmUgbm9kZSIpO1xuJyk7CmZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKHRtcCwgJ3Rlc3RzJywgJ3p6LW92ZXItZGVjbGFyZWQuYnJvd3Nlci5janMnKSwKICAnLy8gR1VBUkQtQlVER0VUOiA3c1xuY29uc3QgdCA9IERhdGUubm93KCk7IHdoaWxlIChEYXRlLm5vdygpIC0gdCA8IDkwMDApIHt9XG5jb25zb2xlLmxvZygib2sgLSBmaXh0dXJlIG92ZXIiKTtcbicpOwpmcy53cml0ZUZpbGVTeW5jKHBhdGguam9pbih0bXAsICd0ZXN0cycsICd6ei11bmRlci1kZWNsYXJlZC5icm93c2VyLmNqcycpLAogICcvLyBHVUFSRC1CVURHRVQ6IDMwc1xuY29uc29sZS5sb2coIm9rIC0gZml4dHVyZSB1bmRlciIpO1xuJyk7CgovLyB0aGUgdG9vbCBleGl0cyAyIHdoZW4gYSBndWFyZCBkaWQgbm90IGZpbmlzaCwgd2hpY2ggaXMgYSByZXN1bHQgaGVyZSwgbm90IGFuIGVycm9yIC0gcmVhZCBzdGRvdXQgZWl0aGVyIHdheQpjb25zdCBydW4gPSAoZXh0cmEpID0+IHsKICBjb25zdCByID0gc3Bhd25TeW5jKCdweXRob24zJywgW3N3ZWVwLCAnLS1yb290JywgdG1wLCAnLS1vbmx5JywgJ3p6JywgJy0tYnJvd3Nlci1zYW1wbGUnLCAnMicsICctLWJyb3dzZXItb2Zmc2V0JywgJzAnLCAnLS1qc29uJywgLi4uZXh0cmFdLAogICAgeyBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiAxODAwMDAgfSk7CiAgY29uc3QgdGV4dCA9IFN0cmluZyhyLnN0ZG91dCB8fCAnJyk7CiAgY29uc3QgYXQgPSB0ZXh0LmluZGV4T2YoJ3snKTsKICBhc3NlcnQub2soYXQgPj0gMCwgJ3RoZSB0b29sIHByaW50ZWQgaXRzIEpTT04gZG9jdW1lbnQ6ICcgKyB0ZXh0LnNsaWNlKDAsIDIwMCkpOwogIHJldHVybiBKU09OLnBhcnNlKHRleHQuc2xpY2UoYXQpKTsKfTsKCi8vIDEuIG5vIG51bWJlciBvbiB0aGUgY29tbWFuZCBsaW5lOiB0aGUgZ3VhcmQncyBvd24gc2V2ZW4gc2Vjb25kcyBkZWNpZGUsIHNvIHRoZSBuaW5lLXNlY29uZCBndWFyZCBpcyBjdXQKY29uc3QgcGxhaW4gPSBydW4oW10pOwpjb25zdCBjdXQgPSAocGxhaW4uYnJvd3Nlcl90aW1lZF9vdXQgfHwgW10pLm1hcCgocikgPT4gKHR5cGVvZiByID09PSAnc3RyaW5nJyA/IHIgOiByLmd1YXJkKSk7CmFzc2VydC5vayhjdXQuc29tZSgobikgPT4gL3p6LW92ZXItZGVjbGFyZWQvLnRlc3QobikpLAogICdhIGd1YXJkIHRoYXQgb3ZlcnJ1bnMgdGhlIGJ1ZGdldCBpdCBkZWNsYXJlZCBpcyBjdXQ6ICcgKyBKU09OLnN0cmluZ2lmeSh7IHRpbWVkX291dDogcGxhaW4uYnJvd3Nlcl90aW1lZF9vdXQsIG91dGNvbWU6IHBsYWluLm91dGNvbWUgfSkpOwphc3NlcnQub2soIWN1dC5zb21lKChuKSA9PiAvenotdW5kZXItZGVjbGFyZWQvLnRlc3QobikpLAogICdhIGd1YXJkIGluc2lkZSBpdHMgb3duIGJ1ZGdldCBpcyBub3QgY3V0OiAnICsgSlNPTi5zdHJpbmdpZnkoY3V0KSk7CmFzc2VydC5vayhwbGFpbi5vdXRjb21lID09PSAnZGlkX25vdF9maW5pc2gnIHx8IHBsYWluLm91dGNvbWUgPT09ICdyZWQnLAogICdhIGN1dCBndWFyZCBpcyBub3QgcmVwb3J0ZWQgYXMgYSBwYXNzOiAnICsgcGxhaW4ub3V0Y29tZSk7CgovLyAyLiB0aGUgY2FsbGVyIG92ZXJyaWRlcyB0aGUgd2FsbDogdGhlIHNhbWUgZ3VhcmQgZmluaXNoZXMKY29uc3Qgb3ZlcnJpZGRlbiA9IHJ1bihbJy0tYnJvd3Nlci10aW1lb3V0JywgJzEyMCddKTsKY29uc3QgY3V0MiA9IChvdmVycmlkZGVuLmJyb3dzZXJfdGltZWRfb3V0IHx8IFtdKS5tYXAoKHIpID0+ICh0eXBlb2YgciA9PT0gJ3N0cmluZycgPyByIDogci5ndWFyZCkpOwphc3NlcnQub2soIWN1dDIuc29tZSgobikgPT4gL3p6LW92ZXItZGVjbGFyZWQvLnRlc3QobikpLAogICdhIG51bWJlciBvbiB0aGUgY29tbWFuZCBsaW5lIGlzIGFuIG92ZXJyaWRlLCBzbyB0aGUgc2FtZSBndWFyZCBmaW5pc2hlczogJyArIEpTT04uc3RyaW5naWZ5KGN1dDIpKTsKYXNzZXJ0Lm9rKG92ZXJyaWRkZW4uYnJvd3Nlcl9yZWQubGVuZ3RoID09PSAwLCAnYW5kIG5vdGhpbmcgaXMgcmVkOiAnICsgSlNPTi5zdHJpbmdpZnkob3ZlcnJpZGRlbi5icm93c2VyX3JlZCkpOwoKZnMucm1TeW5jKHRtcCwgeyByZWN1cnNpdmU6IHRydWUsIGZvcmNlOiB0cnVlIH0pOwpjb25zb2xlLmxvZygnb2sgLSBhIGJyb3dzZXIgZ3VhcmQgaXMgbWVhc3VyZWQgYWdhaW5zdCB0aGUgYnVkZ2V0IGl0IGRlY2xhcmVzLCBhbmQgdGhlIGNvbW1hbmQgbGluZSBvdmVycmlkZXMgaXQnKTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round15054-a-browser-guard-gets-the-budget-it-declares.test.cjs') or '.', exist_ok=True)
io.open('tests/round15054-a-browser-guard-gets-the-budget-it-declares.test.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
REMOVED = r"""
                    help='kill a browser guard after this many seconds (default 120)')
              % (r['guard'], r['seconds'], args.browser_timeout, browser_jobs, os.cpu_count() or 1))
            bfutures = [pool.submit(run_one, args.root, name, args.browser_timeout, args.browser_timeout) for name in bsample]
    ap.add_argument('--browser-timeout', type=int, default=120,
"""

BASEFILE_2 = "rounds/NUMBERS.md afc2ea2d9e959911ff06602589d0ddc105f8e697ff3511c36e2ebdedcf297e53"
WHOLEFILE_2 = "rounds/NUMBERS.md afc2ea2d9e959911ff06602589d0ddc105f8e697ff3511c36e2ebdedcf297e53 afc2ea2d9e959911ff06602589d0ddc105f8e697ff3511c36e2ebdedcf297e53"
