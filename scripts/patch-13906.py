# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md c770d3697ffb5958cc0b9eaa5b90b6669afed85f3f968a9e474756b616565e8a"
HUNKS_0 = "rounds/NUMBERS.md 1 650"
BASEFILE_1 = "scripts/land.py c47f163fcfbceb35fb9e40e7cd49dc2340084ab966aca9c507a60f1492781d25"
HUNKS_1 = "scripts/land.py 3 4112"
WHOLEFILE_2 = "tests/round13906-run-guard.test.cjs absent af939ae6d3a442a91d2eae07d8a1ab00236528baa8d7a828105875fcb0f10172"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 63dbcb6f9..ef6724b53 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2323,3 +2323,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 13994 | w13 | 2026-12-25 | Round 13994 (w13): a queue keeps its next and previous on the media card |
 | 14011 | w3-storage | 2026-12-25 | Round 14011 (w3-storage): a damaged library store is copied before a save replaces it |
 | 14022 | w6 | 2026-12-25 | Round 14022 (w6): the toast's dismiss button says one word |
+| 13906 | w4 | 2026-12-24 | Round 13906 (w4): a lane can run one guard through the landing runner |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 474ceb129..e3e812f06 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -4843,6 +4843,32 @@ def run_guard(path, root, seconds, env=None):
         return None, round(time.time() - started, 1)
 
 
+def run_guard_cli(root, rel, seconds=None):
+    """Run one guard the way the sample runs it, keep everything it printed, and return its exit status.
+
+    Round 13906 (w4), from main and w5's two lost windows: "standalone green, landing red" cost five-minute landings to bisect,
+    because the landing's runner is not the same environment as a bare `node tests/x.test.cjs` - guard_env turns git's auto-gc off and
+    sample_env drops VP_GATE_CMD - and because the output of a guard that failed inside a landing was kept for the verdict and never
+    written anywhere a lane could open it.
+    """
+    name = os.path.basename(rel)
+    budget = seconds if seconds is not None else guard_budget(open(os.path.join(root, rel), encoding='utf-8').read(), None, rel)
+    code, took = run_guard(rel, root, budget, env=os.environ)
+    out = _LAST_GUARD_OUT or ''
+    log = os.path.join(tempfile.gettempdir(), 'runguard-%s.log' % name.replace('/', '-'))
+    with open(log, 'w', encoding='utf-8') as fh:
+        fh.write(out)
+    tail = [ln for ln in out.rstrip().split('\n') if ln.strip()][-12:]
+    print('land: ran %s through the landing runner in %.1f s (budget %.1f s) - %s'
+          % (rel, took, budget, 'killed at its budget' if code is None else 'exit %d' % code), flush=True)
+    print('land: its output is %s' % log, flush=True)
+    for ln in tail:
+        print('land:   %s' % ln, flush=True)
+    if code is None:
+        return 2
+    return code
+
+
 # Round 8556, from main: a file that many guards read cannot select all of them. 1,699 guards name tests/page-source.cjs,
 # and the guard stage could not finish inside a lane's 118 s wall, so round 8552 landed with --no-guards - "cannot finish, so
 # run with the guards off" is the shape that ends with the guards off permanently. A landing now runs a deterministic sample and
@@ -9625,6 +9651,10 @@ def main():
                     help='Round 13292 (w12): when the tree version is not exactly one step above its base, write the '
                          'version the rule derives instead of refusing. Loud: it prints the from, the to and the fact '
                          'that this landing wrote it.')
+    ap.add_argument('--run-guard', dest='run_guard', metavar='FILE', default=None,
+                    help='run one guard through the landing\'s own runner and environment, print where its output went, and exit '
+                         'with its status. Nothing is committed, no lock is taken and nothing is pushed: this is how a lane bisects '
+                         '"green standalone, red inside the landing" without a landing.')
     ap.add_argument('--no-guards', dest='no_guards', action='store_true',
                     help='do not run the node guards that name a file this landing touches. They cost a few seconds '
                          'each and catch the rot the gate does not: a guard that names a file you changed and no longer '
@@ -9715,6 +9745,12 @@ def main():
                                        'hash from this tree, and refuse if it is not the tree the gate saw')
     args = ap.parse_args()
 
+    # Round 13906 (w4): one guard, the landing's runner, no landing. It sits above the scratch sweep, the re-exec and every
+    # read of a token: a lane bisecting a guard must not need a claim, a lock, or a clean box.
+    if getattr(args, 'run_guard', None):
+        _root = os.environ.get('VP_REPO_DIR') or os.getcwd()
+        sys.exit(run_guard_cli(_root, args.run_guard))
+
     # Round 13370 (w19): before anything is created, clear what a killed call left behind. The age limit is what keeps this
     # from removing another lane's live tree - see sweep_scratch for why a kill, not a refusal, is the case that matters.
     if not (args.count or args.landed or args.number or args.claim or args.break_claim or args.highest):
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDMwCi8vIFJvdW5kIDEzOTA2ICh3NCksIHRvb2xpbmc6IG9uZSBndWFyZCBydW5zIHRocm91Z2ggdGhlIGxhbmRpbmcncyBvd24gcnVubmVyIGFuZCBlbnYsIGFuZCBpdHMgb3V0cHV0IGlzIGtlcHQuCi8vCi8vIFR3byB3aW5kb3dzIHdlcmUgbG9zdCB0byAic3RhbmRhbG9uZSBncmVlbiwgbGFuZGluZyByZWQiOiB0aGUgbGFuZGluZydzIHJ1bm5lciBpcyBub3QgYSBiYXJlIGBub2RlIHRlc3RzL3gudGVzdC5janNgIChndWFyZF9lbnYKLy8gdHVybnMgZ2l0J3MgYXV0by1nYyBvZmYpLCBhbmQgYSBndWFyZCByZWQgaW5zaWRlIGEgbGFuZGluZyBwcmludGVkICJjb3VsZCBub3QgYmUgcmVhZCIgd2l0aCBub3RoaW5nIHRvIG9wZW4uIFRoaXMgZHJpdmVzIHRoZSByZWFsCi8vIENMSSwgc28gdGhlIGFuc3dlciBjb21lcyBmcm9tIHdoYXQgdGhlIHByb2Nlc3MgZGlkOiBpdHMgZXhpdCBzdGF0dXMsIHRoZSBmaWxlIGl0IG5hbWVkLCBhbmQgd2hhdCB0aGUgZ3VhcmQgaXRzZWxmIHNhdy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IG9zID0gcmVxdWlyZSgnbm9kZTpvcycpOwpjb25zdCB7IHNwYXduU3luYyB9ID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7Cgpjb25zdCBST09UID0gcGF0aC5yZXNvbHZlKHByb2Nlc3MuYXJndlsyXSB8fCBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7CmNvbnN0IHRyZWUgPSBmcy5ta2R0ZW1wU3luYyhwYXRoLmpvaW4ob3MudG1wZGlyKCksICdyb3VuZC1ydW5ndWFyZC0nKSk7CmZzLm1rZGlyU3luYyhwYXRoLmpvaW4odHJlZSwgJ3Rlc3RzJyksIHsgcmVjdXJzaXZlOiB0cnVlIH0pOwovLyB0aGUgZml4dHVyZSByZWFkcyB0aGUgcnVubmVyJ3Mgb3duIGVudiB0aHJvdWdoIGdpdCwgcHJpbnRzIGl0LCB3cml0ZXMgYSBsaW5lIHRvIHN0ZGVyciBhbmQgZmFpbHMgd2l0aCAzCmZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKHRyZWUsICd0ZXN0cycsICdmaXh0dXJlLnRlc3QuY2pzJyksIFsKICAnY29uc3QgeyBleGVjU3luYyB9ID0gcmVxdWlyZSgibm9kZTpjaGlsZF9wcm9jZXNzIik7JywKICAnbGV0IGdjID0gIm5vbmUiOycsCiAgJ3RyeSB7IGdjID0gZXhlY1N5bmMoImdpdCBjb25maWcgLS1nZXQgZ2MuYXV0byIsIHsgY3dkOiBwcm9jZXNzLmN3ZCgpIH0pLnRvU3RyaW5nKCkudHJpbSgpIHx8ICJub25lIjsgfSBjYXRjaCAoZSkgeyBnYyA9ICJub25lIjsgfScsCiAgJ2NvbnNvbGUubG9nKCJnYy5hdXRvPSIgKyBnYyk7JywKICAnY29uc29sZS5lcnJvcigidGhlIGZpeHR1cmUgZmFpbGVkIG9uIHB1cnBvc2UiKTsnLAogICdwcm9jZXNzLmV4aXQoMyk7JywKICAnJywKXS5qb2luKCdcbicpKTsKCmNvbnN0IGVudiA9IE9iamVjdC5hc3NpZ24oe30sIHByb2Nlc3MuZW52LCB7IFZQX1JFUE9fRElSOiB0cmVlIH0pOwpkZWxldGUgZW52LlZQX0dBVEVfQ01EOwpjb25zdCBjbGkgPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbcGF0aC5qb2luKFJPT1QsICdzY3JpcHRzJywgJ2xhbmQucHknKSwgJy0tcnVuLWd1YXJkJywgJ3Rlc3RzL2ZpeHR1cmUudGVzdC5janMnXSwKICB7IGN3ZDogdHJlZSwgZW5jb2Rpbmc6ICd1dGY4JywgZW52LCB0aW1lb3V0OiA2MDAwMCB9KTsKY29uc3Qgc2FpZCA9IChjbGkuc3Rkb3V0IHx8ICcnKSArIChjbGkuc3RkZXJyIHx8ICcnKTsKY29uc3QgbmFtZWQgPSAoc2FpZC5tYXRjaCgvaXRzIG91dHB1dCBpcyAoXFMrKS8pIHx8IFtdKVsxXSB8fCAnJzsKY29uc3Qga2VwdCA9IG5hbWVkICYmIGZzLmV4aXN0c1N5bmMobmFtZWQpID8gZnMucmVhZEZpbGVTeW5jKG5hbWVkLCAndXRmOCcpIDogJyc7Ci8vIGFuZCB3aGF0IGEgYmFyZSBub2RlIHJ1biBzZWVzLCBzbyB0aGUgY29tcGFyaXNvbiBiZWxvdyBpcyBub3QgdmFjdW91cy4gVGhlIGNvbnRyb2wgc3RyaXBzIHRoZSBydW5uZXIncyBvd24gR0lUX0NPTkZJR18qIGVudHJpZXM6Ci8vIGluc2lkZSBhIGxhbmRpbmcgdGhleSBhcmUgYWxyZWFkeSBpbiBwcm9jZXNzLmVudiwgYW5kIGEgY29udHJvbCB0aGF0IGluaGVyaXRzIHRoZW0gc2F5cyBnYy5hdXRvPTAgZm9yIGJvdGggcnVucyAtIHdoaWNoIGlzIHdoYXQKLy8gaGFwcGVuZWQgb24gMTM5MDYncyBmaXJzdCBhdHRlbXB0IGF0IDE5OjEyLCB3aGVyZSB0aGlzIGd1YXJkIGZhaWxlZCBpbiB0aGUgbGFuZGluZydzIHBvb2wgYW5kIHRoZSBsYW5kaW5nIGFib3J0ZWQuCmNvbnN0IGJhcmVFbnYgPSBPYmplY3QuYXNzaWduKHt9LCBwcm9jZXNzLmVudik7CmZvciAoY29uc3QgayBvZiBPYmplY3Qua2V5cyhiYXJlRW52KSkgaWYgKGsuc3RhcnRzV2l0aCgnR0lUX0NPTkZJR18nKSkgZGVsZXRlIGJhcmVFbnZba107CmNvbnN0IGJhcmUgPSBzcGF3blN5bmMoJ25vZGUnLCBbJ3Rlc3RzL2ZpeHR1cmUudGVzdC5janMnXSwgeyBjd2Q6IHRyZWUsIGVuY29kaW5nOiAndXRmOCcsIGVudjogYmFyZUVudiwgdGltZW91dDogNjAwMDAgfSk7CgpsZXQgZmFpbGVkID0gMDsKY29uc3QgY2hlY2sgPSAobmFtZSwgZm4pID0+IHsgdHJ5IHsgZm4oKTsgY29uc29sZS5sb2coJ1BBU1MgJyArIG5hbWUpOyB9IGNhdGNoIChlKSB7IGZhaWxlZCsrOyBjb25zb2xlLmxvZygnRkFJTCAnICsgbmFtZSArICcgOjogJyArIGUubWVzc2FnZSk7IH0gfTsKCmNoZWNrKCctLXJ1bi1ndWFyZCBleGl0cyB3aXRoIHRoZSBndWFyZFwncyBvd24gc3RhdHVzJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChjbGkuc3RhdHVzLCAzLCAndGhlIENMSSBleGl0ZWQgJyArIGNsaS5zdGF0dXMgKyAnIGZvciBhIGd1YXJkIHRoYXQgZXhpdHMgMzogJyArIHNhaWQuc2xpY2UoLTMwMCkpOwp9KTsKCmNoZWNrKCd0aGUgZ3VhcmRcJ3Mgb3V0cHV0IGlzIGtlcHQgaW4gYSBmaWxlIHRoZSBtZXNzYWdlIG5hbWVzJywgKCkgPT4gewogIGFzc2VydC5vayhuYW1lZCwgJ3RoZSBtZXNzYWdlIG5hbWVkIG5vIG91dHB1dCBmaWxlOiAnICsgc2FpZC5zbGljZSgtMzAwKSk7CiAgYXNzZXJ0Lm9rKGtlcHQuaW5jbHVkZXMoJ3RoZSBmaXh0dXJlIGZhaWxlZCBvbiBwdXJwb3NlJyksICd0aGUga2VwdCBmaWxlIGRvZXMgbm90IGhvbGQgd2hhdCB0aGUgZ3VhcmQgcHJpbnRlZDogJyArIEpTT04uc3RyaW5naWZ5KGtlcHQuc2xpY2UoMCwgMjAwKSkpOwogIGFzc2VydC5vayhzYWlkLmluY2x1ZGVzKCd0aGUgZml4dHVyZSBmYWlsZWQgb24gcHVycG9zZScpLCAndGhlIG1lc3NhZ2UgZGlkIG5vdCBzaG93IHRoZSBndWFyZFwncyBsYXN0IGxpbmVzJyk7Cn0pOwoKY2hlY2soJ2l0IHJ1bnMgaW4gdGhlIGxhbmRpbmdcJ3MgZW52LCBub3QgYSBiYXJlIG5vZGUgb25lJywgKCkgPT4gewogIGFzc2VydC5tYXRjaChrZXB0LCAvZ2NcLmF1dG89MC8sICd0aGUgZ3VhcmQgc2F3IGdjLmF1dG89MCBvbmx5IGluIGEgbGFuZGluZywgYW5kIHRoaXMgcnVuIGRpZCBub3QgZ2l2ZSBpdDogJyArIEpTT04uc3RyaW5naWZ5KGtlcHQuc2xpY2UoMCwgMjAwKSkpOwogIGFzc2VydC5kb2VzTm90TWF0Y2goYmFyZS5zdGRvdXQsIC9nY1wuYXV0bz0wLywgJ2EgYmFyZSBub2RlIHJ1biBhbHJlYWR5IHNlZXMgZ2MuYXV0bz0wLCBzbyB0aGlzIGNhc2UgcHJvdmVzIG5vdGhpbmcnKTsKfSk7CgpzcGF3blN5bmMoJ3JtJywgWyctcmYnLCB0cmVlXSk7CmlmIChmYWlsZWQpIHsgY29uc29sZS5sb2coJ0ZBSUxFRCAnICsgZmFpbGVkICsgJyBjaGVjayhzKScpOyBwcm9jZXNzLmV4aXQoMSk7IH0K''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13906-run-guard.test.cjs') or '.', exist_ok=True)
io.open('tests/round13906-run-guard.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
