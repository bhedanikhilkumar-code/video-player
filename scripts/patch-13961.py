# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 443cf34881fc50c76d37c0af3ff1ec3f2710b941e5464ddcd14110f2850a331f"
HUNKS_0 = "rounds/NUMBERS.md 1 643"
WHOLEFILE_1 = "scripts/land.py 9677710cc4eafc70013ef0192e748b3225f5b34a977b91fd419c4335b72faa67 fe31c157ebbcfdd92e660377e8ca57d358b5822574594c2793ff0b71bd78b41e"
HUNKS_1 = "scripts/land.py 6 8826"
WHOLEFILE_2 = "tests/round13961-retry-move.test.cjs absent d8ab2ae5c01d855008f39c685f115dec2399e8d917bb544f5653273ba5cea981"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 1405ca5dc..bc971f97e 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2348,3 +2348,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14039 | w9-notes | 2026-12-25 | Round 14039 (w9): the restore does not count lyrics it could not write |
 | 14044 | w8 | 2026-12-25 | Round 14044 (worker 8): the touch-target geometry is written down |
 | 14043 | downloader | 2026-12-25 | Round 14043 (downloader): the repair guard makes its own clip |
+| 13961 | w4 | 2026-12-24 | Round 13961 (w4): the merge-retry re-apply moves the tree onto the tip first |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index a5400323c..9e3696f56 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -9110,7 +9110,45 @@ def gate_tree(root, base, flags, patches, env, where='the tree', ref=None, timeo
     return run.stdout, seconds
 
 
-def run_reapply(cmd, root, env, budget):
+def bundles_declared(files):
+    """How many app bundles a round declares, in its files or its deletions.
+
+    Round 13961 (w4): a re-apply budget has to be about the work it pays for, and the work is the relinks. An app-<n>.<10 hex>.js
+    is the one declared file whose re-application costs seconds rather than milliseconds.
+    """
+    return len([f for f in (files or []) if re.search(r'(^|/)app-\d+\.[0-9a-f]{10}\.js$', str(f))])
+
+
+def reapply_budget_for(files):
+    """The seconds a --reapply script gets when the lane did not name one: 60, plus 30 for each bundle after the first, at most 240.
+
+    Round 13961 (w4), from main and w21's multi-bundle round: the budget was a flat 60 s, which a round that relinks two bundles
+    and rewrites a server file does not fit in - the re-apply was killed and the landing refused a round that would have applied.
+    RETRY_MOVES_THE_TREE
+    """
+    return min(240, 60 + 30 * max(0, bundles_declared(files) - 1))
+
+
+def move_tree_onto(root, tip, said):
+    """Put the tree on `tip` and point the local origin/main at it, so a prep that resets to origin/main applies onto `tip`.
+
+    Round 13961 (w4), from w22's 13944 and main: the in-lock re-prep has moved the tree before the prep since 13221, and the
+    merge-retry path never did. A prep that resets to origin/main resets to the LOCAL ref, which is as stale as the tree it is
+    standing on - so the re-apply applied onto 901a5606 while main was 5931b206, and the refusal blamed the prep for a tree the
+    landing had not moved. It fetches first, because the local ref is only as good as the last fetch.
+    """
+    git_fetch(root, 'origin', '+refs/heads/*:refs/remotes/origin/*', check=False)
+    moved = subprocess.run(['git', 'reset', '--hard', '-q', tip], cwd=root, capture_output=True, text=True)
+    if moved.returncode != 0:
+        stop(5, 'the base moved to %s and this landing could not put the tree on it, so the round was not re-applied onto the base '
+                'it would commit on and nothing was committed. Its last lines:'
+             % tip[:8], (moved.stderr or moved.stdout or '').strip().splitlines()[-12:])
+    subprocess.run(['git', 'update-ref', 'refs/remotes/origin/main', tip], cwd=root, check=False, capture_output=True, text=True)
+    print(said % tip[:8])
+    return True
+
+
+def run_reapply(cmd, root, env, budget, files=()):
     """Run a round's re-apply script inside the lock, bounded, and return (plan, seconds, error).
 
     Round 8574, from main. A round that needs several files to hold still - two bundles and index.html - cannot win a window that is
@@ -9125,7 +9163,10 @@ def run_reapply(cmd, root, env, budget):
     try:
         r = subprocess.run(['sh', '-c', cmd], cwd=root, capture_output=True, text=True, env=env, timeout=budget)
     except subprocess.TimeoutExpired:
-        return (None, time.time() - started, 'the --reapply script was still running at %d s and was killed' % budget)
+        return (None, time.time() - started,
+                'the --reapply script was still running at %d s and was killed - this round declares %d app bundle(s) and a bundle '
+                're-apply is the expensive part, so give it --reapply-budget %d'
+                % (budget, bundles_declared(files), max(budget * 2, reapply_budget_for(files) + 60)))
     if r.returncode != 0:
         return (None, time.time() - started, 'the --reapply script failed (exit %d)' % r.returncode)
     plan = parse_prep_output(r.stdout)
@@ -9739,9 +9780,12 @@ def main():
                                       'must all hold still at once: it runs after the lock is taken and before the commit, its '
                                       'plan replaces the one on the command line, and the round\'s tests run on what it produced. It is a shell command, so '
                                       'write it as sh ./script.sh unless the script is executable')
-    ap.add_argument('--reapply-budget', type=int, default=int(os.environ.get('VP_REAPPLY_BUDGET', '60')),
-                    help='kill the --reapply script after this many seconds (default 60, or VP_REAPPLY_BUDGET); a script that '
-                         'runs past it refuses the landing and releases the lock')
+    ap.add_argument('--reapply-budget', type=int,
+                    default=(int(os.environ['VP_REAPPLY_BUDGET']) if os.environ.get('VP_REAPPLY_BUDGET') else None),
+                    help='kill the --reapply script after this many seconds. Unset, it is scaled from the round\'s own declared '
+                         'bundles - 60 s with none, plus 30 s for each app-<n> bundle after the first, at most 240 - because the '
+                         'relinks are the expensive part and two of them do not fit in sixty seconds (VP_REAPPLY_BUDGET sets it '
+                         'for a whole run); a script that runs past it refuses the landing and releases the lock')
     ap.add_argument('--no-prep', dest='no_prep', action='store_true',
                     help='this bundle round will be re-applied by hand, so do not require --prep. A landing that '
                          'touches index.html or any app-<n>.<10 hex>.js bundle, in --files or in --delete, without '
@@ -10991,7 +11035,12 @@ def main():
     if args.reapply and not args.check_only:
         env_rp = dict(os.environ)
         env_rp['VP_BASE'] = main_tip(tok) or args.base
-        plan_rp, spent_rp, err_rp = run_reapply(args.reapply, root, env_rp, args.reapply_budget)
+        _rp_files = list(args.files or []) + list(args.delete or [])
+        _rp_budget = args.reapply_budget or reapply_budget_for(_rp_files)
+        if not args.reapply_budget:
+            print('land: the --reapply script gets %d s, scaled from the %d app bundle(s) this round declares - pass '
+                  '--reapply-budget to name it yourself' % (_rp_budget, bundles_declared(_rp_files)))
+        plan_rp, spent_rp, err_rp = run_reapply(args.reapply, root, env_rp, _rp_budget, files=_rp_files)
         if err_rp:
             stop(5, err_rp + ', so nothing was committed. The landing lock is released.', [])
         args.base = plan_rp['base']
@@ -11380,9 +11429,10 @@ def main():
             else:
                 print('land: PR #%s is not conflicted (%s), so it is left open - finish it with: python3 scripts/land.py '
                       '--resume %s' % (pr['number'], why, pr['number']))
-            stop(5, 'the merge call failed (http %s): %s. PR #%s and branch %s are left in place. Re-apply the round '
-                    'onto the new base, regenerate the module and land again - or pass --prep <command> and this script '
-                    'does that once for you.' % (e.code, why, pr['number'], args.branch))
+            stop(5, 'the merge call failed (http %s): %s. This round was given no --prep, so a base that moved after the gate '
+                    'cannot be re-applied: pass --prep <command>, which this script runs once onto the new base and retries, or '
+                    're-apply the round by hand and land again. PR #%s and branch %s are left in place.'
+                 % (e.code, why, pr['number'], args.branch))
         # Only a conflict re-applies the round. A wait either merged it or stopped with the check named, and
         # falling into this block after a successful wait ran the prep with nothing to run.
         if verdict == 'retry':
@@ -11403,6 +11453,11 @@ def main():
                 # Round 11608 (w4), from main and w6: only the lane that took the lock gives it back.
                 if _held_early:
                     release_lock(tok, lane=args.branch)
+                # Round 13961 (w4), from w22's 13944 and main: 13221 fixed this for the in-lock re-prep and left this path as it
+                # was. A prep that resets to origin/main resets to the LOCAL ref, which is as stale as the tree it stands on - so
+                # the re-apply applied onto 901a5606 while main was 5931b206, and the refusal below read like the prep's fault.
+                move_tree_onto(root, main_now, 'land: moved the tree to %s, the tip main is on now, before the re-apply - so the '
+                                               'prep applies onto the base this retry would commit on')
                 prep = subprocess.run(['sh', '-c', args.prep], cwd=root, capture_output=True, text=True,
                                       env=prep_env(_title, _message_text, env))
                 if prep.returncode != 0:
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDI1Ci8vIFJvdW5kIDEzOTYxICh3NCksIHRvb2xpbmc6IHRoZSBtZXJnZS1yZXRyeSByZS1hcHBseSBtb3ZlcyB0aGUgdHJlZSBvbnRvIHRoZSB0aXAgZmlyc3QsIGFuZCB0aGUgcmUtYXBwbHkgYnVkZ2V0IGZpdHMgdGhlIHJvdW5kLgovLwovLyB3MjIncyAxMzk0NCByZS1hcHBsaWVkIG9udG8gOTAxYTU2MDYgd2hpbGUgbWFpbiB3YXMgNTkzMWIyMDY6IHRoZSBwcmVwIHJlc2V0cyB0byBvcmlnaW4vbWFpbiwgYW5kIHRoZSBsb2NhbCByZWYgd2FzIGFzIHN0YWxlIGFzCi8vIHRoZSB0cmVlLiAxMzIyMSBmaXhlZCBleGFjdGx5IHRoaXMgZm9yIHRoZSBpbi1sb2NrIHJlLXByZXAgYW5kIHRoZSBtZXJnZS1yZXRyeSBwYXRoIGtlcHQgdGhlIGhvbGUuIFRoaXMgZHJpdmVzIHRoZSBoZWxwZXIgb24gYQovLyB0aHJvd2F3YXkgcmVwb3NpdG9yeSB3aXRoIGEgcHJlcCB0aGF0IHJlc2V0cyB0byBvcmlnaW4vbWFpbiAtIGl0IHByaW50cyB0aGUgc3RhbGUgYmFzZSBiZWZvcmUgdGhlIG1vdmUgYW5kIHRoZSB0aXAgYWZ0ZXIgaXQgLSBhbmQKLy8gYXNrcyB0aGUgYnVkZ2V0IGZ1bmN0aW9uIHdoYXQgYSByb3VuZCB3aXRoIGJ1bmRsZXMgZ2V0cywgYW5kIHdoYXQgdGhlIHRpbWVvdXQgc2VudGVuY2UgdGVsbHMgYSBsYW5lIHRvIGRvLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgeyBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwoKY29uc3QgUk9PVCA9IHBhdGgucmVzb2x2ZShwcm9jZXNzLmFyZ3ZbMl0gfHwgcGF0aC5qb2luKF9fZGlybmFtZSwgJy4uJykpOwpjb25zdCBMQU5EID0gcGF0aC5qb2luKFJPT1QsICdzY3JpcHRzJywgJ2xhbmQucHknKTsKCmNvbnN0IERSSVZFUiA9IFN0cmluZy5yYXdgCmltcG9ydCBpbXBvcnRsaWIudXRpbCwganNvbiwgb3MsIHN1YnByb2Nlc3MsIHN5cywgdGVtcGZpbGUKCnNwZWMgPSBpbXBvcnRsaWIudXRpbC5zcGVjX2Zyb21fZmlsZV9sb2NhdGlvbignbGFuZCcsIHN5cy5hcmd2WzFdKQpsYW5kID0gaW1wb3J0bGliLnV0aWwubW9kdWxlX2Zyb21fc3BlYyhzcGVjKQpzcGVjLmxvYWRlci5leGVjX21vZHVsZShsYW5kKQoKZGVmIHNoKCphLCBjd2Q9Tm9uZSk6CiAgICByZXR1cm4gc3VicHJvY2Vzcy5ydW4obGlzdChhKSwgY3dkPWN3ZCwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQoKZGVmIHJlcG8oKToKICAgIGQgPSB0ZW1wZmlsZS5ta2R0ZW1wKHByZWZpeD0ncm91bmQtcmV0cnktbW92ZS0nKQogICAgZyA9IGxhbWJkYSAqYTogc2goJ2dpdCcsICphLCBjd2Q9ZCkKICAgIGcoJ2luaXQnLCAnLXEnKTsgZygnY29uZmlnJywgJ3VzZXIuZW1haWwnLCAnZ0BleGFtcGxlLmludmFsaWQnKTsgZygnY29uZmlnJywgJ3VzZXIubmFtZScsICdnJykKICAgIG9wZW4ob3MucGF0aC5qb2luKGQsICd0aGluZy50eHQnKSwgJ3cnKS53cml0ZSgnb25lXG4nKQogICAgZygnYWRkJywgJy1BJyk7IGcoJ2NvbW1pdCcsICctcW0nLCAnQScpCiAgICBhID0gZygncmV2LXBhcnNlJywgJ0hFQUQnKS5zdGRvdXQuc3RyaXAoKQogICAgb3Blbihvcy5wYXRoLmpvaW4oZCwgJ3RoaW5nLnR4dCcpLCAndycpLndyaXRlKCd0d29cbicpCiAgICBnKCdhZGQnLCAnLUEnKTsgZygnY29tbWl0JywgJy1xbScsICdCJykKICAgIGIgPSBnKCdyZXYtcGFyc2UnLCAnSEVBRCcpLnN0ZG91dC5zdHJpcCgpCiAgICAjIHRoZSBsb2NhbCBvcmlnaW4vbWFpbiBpcyB3aGF0IGEgcHJlcCByZXNldHMgdG8sIGFuZCBpdCBpcyBhcyBzdGFsZSBhcyB0aGUgdHJlZTogaXQgcG9pbnRzIGF0IHRoZSBPTEQgYmFzZSB3aGlsZSB0aGUgdGlwCiAgICAjIGlzIGIgLSB0aGF0IGlzIHRoZSBzaGFwZSB3MjIncyAxMzk0NCBoaXQsIGFuZCB0aGUgcmVhc29uIGEgcmUtYXBwbHkgb250byBpdCBhcHBsaWVzIG9udG8gdGhlIGJhc2UgYWxyZWFkeSBsZWZ0IGJlaGluZAogICAgZygndXBkYXRlLXJlZicsICdyZWZzL3JlbW90ZXMvb3JpZ2luL21haW4nLCBhKQogICAgZygncmVzZXQnLCAnLS1oYXJkJywgJy1xJywgYSkKICAgIHJldHVybiBkLCBhLCBiCgpQUkVQID0gJ2dpdCByZXNldCAtLWhhcmQgLXEgb3JpZ2luL21haW4gJiYgZWNobyBiYXNlICQoZ2l0IHJldi1wYXJzZSBIRUFEKSAmJiBlY2hvIGZpbGVzIHRoaW5nLnR4dCcKCmRlZiBydW5fcHJlcChkKToKICAgIHIgPSBzaCgnc2gnLCAnLWMnLCBQUkVQLCBjd2Q9ZCkKICAgIGJhc2UgPSAnJwogICAgZm9yIGxpbmUgaW4gKHIuc3Rkb3V0IG9yICcnKS5zcGxpdGxpbmVzKCk6CiAgICAgICAgaWYgbGluZS5zdGFydHN3aXRoKCdiYXNlICcpOgogICAgICAgICAgICBiYXNlID0gbGluZS5zcGxpdCgpWzFdCiAgICByZXR1cm4gYmFzZQoKb3V0ID0ge30KZCwgYSwgYiA9IHJlcG8oKQpvdXRbJ3N0YWxlX2JlZm9yZV9tb3ZlJ10gPSBydW5fcHJlcChkKQpvdXRbJ3RpcCddID0gYgpoYXNfbW92ZSA9IGhhc2F0dHIobGFuZCwgJ21vdmVfdHJlZV9vbnRvJykKb3V0WydoYXNfbW92ZSddID0gaGFzX21vdmUKaWYgaGFzX21vdmU6CiAgICBsYW5kLmdpdF9mZXRjaCA9IGxhbWJkYSAqYXJncywgKiprdzogTm9uZQogICAgbGFuZC5tb3ZlX3RyZWVfb250byhkLCBiLCAnc2FpZCAlcycpCiAgICBvdXRbJ2FmdGVyX21vdmUnXSA9IHJ1bl9wcmVwKGQpCmVsc2U6CiAgICBvdXRbJ2FmdGVyX21vdmUnXSA9IE5vbmUKc2goJ3JtJywgJy1yZicsIGQpCgpmaWxlcyA9IGxhbWJkYSBuYW1lczogbGlzdChuYW1lcykKb3V0WydidWRnZXRfbm9uZSddID0gbGFuZC5yZWFwcGx5X2J1ZGdldF9mb3IoW10pIGlmIGhhc2F0dHIobGFuZCwgJ3JlYXBwbHlfYnVkZ2V0X2ZvcicpIGVsc2UgTm9uZQpvdXRbJ2J1ZGdldF90d28nXSA9IGxhbmQucmVhcHBseV9idWRnZXRfZm9yKFsnaW5kZXguaHRtbCcsICdhcHAtMS5hYmNkZWYxMjM0LmpzJywgJ2FwcC0yLmFiY2RlZjEyMzQuanMnLCAnc2VydmVyL2FwcC5weSddKSBpZiBoYXNhdHRyKGxhbmQsICdyZWFwcGx5X2J1ZGdldF9mb3InKSBlbHNlIE5vbmUKb3V0WydidWRnZXRfbWFueSddID0gbGFuZC5yZWFwcGx5X2J1ZGdldF9mb3IoWydhcHAtJWQuYWJjZGVmMTIzNC5qcycgJSBpIGZvciBpIGluIHJhbmdlKDEsIDkpXSkgaWYgaGFzYXR0cihsYW5kLCAncmVhcHBseV9idWRnZXRfZm9yJykgZWxzZSBOb25lCgpvdXRbJ3RpbWVvdXRfc2FpZCddID0gTm9uZQp0cnk6CiAgICBkMiA9IHRlbXBmaWxlLm1rZHRlbXAocHJlZml4PSdyb3VuZC1yZXRyeS1idWRnZXQtJykKICAgIHBsYW4sIHNwZW50LCBlcnIgPSBsYW5kLnJ1bl9yZWFwcGx5KCdzbGVlcCA1JywgZDIsIGRpY3Qob3MuZW52aXJvbiksIDEsIGZpbGVzPVsnYXBwLTEuYWJjZGVmMTIzNC5qcycsICdhcHAtMi5hYmNkZWYxMjM0LmpzJ10pCiAgICBvdXRbJ3RpbWVvdXRfc2FpZCddID0gZXJyCiAgICBzaCgncm0nLCAnLXJmJywgZDIpCmV4Y2VwdCBUeXBlRXJyb3IgYXMgZToKICAgIG91dFsndGltZW91dF9zYWlkJ10gPSAnVHlwZUVycm9yOiAlcycgJSBlCnByaW50KGpzb24uZHVtcHMob3V0KSkKYDsKCmNvbnN0IHJ1biA9IHNwYXduU3luYygncHl0aG9uMycsIFsnLUInLCAnLWMnLCBEUklWRVIsIExBTkRdLCB7IGN3ZDogUk9PVCwgZW5jb2Rpbmc6ICd1dGY4JywgdGltZW91dDogOTAwMDAgfSk7CmlmIChydW4uc3RhdHVzICE9PSAwKSB7CiAgY29uc29sZS5sb2coJ0ZBSUwgdGhlIHJlLWFwcGx5IHBhdGggY291bGQgbm90IGJlIGRyaXZlbiA6OiAnICsgKChydW4uc3RkZXJyIHx8ICcnKSArIChydW4uc3Rkb3V0IHx8ICcnKSkuc3BsaXQoJ1xuJykuZmlsdGVyKEJvb2xlYW4pLnNsaWNlKC0zKS5qb2luKCcgfCAnKSk7CiAgcHJvY2Vzcy5leGl0KDEpOwp9CmNvbnN0IHIgPSBKU09OLnBhcnNlKHJ1bi5zdGRvdXQudHJpbSgpLnNwbGl0KCdcbicpLnBvcCgpKTsKY29uc3Qgc3JjID0gZnMucmVhZEZpbGVTeW5jKExBTkQsICd1dGY4Jyk7CmxldCBmYWlsZWQgPSAwOwpjb25zdCBjaGVjayA9IChuYW1lLCBmbikgPT4geyB0cnkgeyBmbigpOyBjb25zb2xlLmxvZygnUEFTUyAnICsgbmFtZSk7IH0gY2F0Y2ggKGUpIHsgZmFpbGVkKys7IGNvbnNvbGUubG9nKCdGQUlMICcgKyBuYW1lICsgJyA6OiAnICsgZS5tZXNzYWdlKTsgfSB9OwoKY2hlY2soJ2EgcHJlcCB0aGF0IHJlc2V0cyB0byBvcmlnaW4vbWFpbiBsYW5kcyBvbiB0aGUgc3RhbGUgYmFzZSB1bnRpbCB0aGUgdHJlZSBpcyBtb3ZlZCcsICgpID0+IHsKICBhc3NlcnQubWF0Y2goU3RyaW5nKHIuc3RhbGVfYmVmb3JlX21vdmUpLCAvXlswLTlhLWZdezQwfSQvLCAndGhlIHByZXAgcHJpbnRlZCBubyBiYXNlOiAnICsgci5zdGFsZV9iZWZvcmVfbW92ZSk7CiAgYXNzZXJ0Lm5vdEVxdWFsKHIuc3RhbGVfYmVmb3JlX21vdmUsIHIudGlwLCAndGhlIHByZXAgYWxyZWFkeSBwcmludGVkIHRoZSB0aXAsIHNvIG5vdGhpbmcgd2FzIHN0YWxlIHRvIHByb3ZlJyk7Cn0pOwoKY2hlY2soJ3RoZSBsYW5kaW5nIGNhbiBtb3ZlIHRoZSB0cmVlIG9udG8gdGhlIHRpcCwgYW5kIHRoZSBzYW1lIHByZXAgdGhlbiBhcHBsaWVzIG9udG8gaXQnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIuaGFzX21vdmUsIHRydWUsICd0aGUgbGFuZGluZyBoYXMgbm8gbW92ZV90cmVlX29udG8sIHNvIHRoZSByZXRyeSBwYXRoIGNhbm5vdCBtb3ZlIHRoZSB0cmVlJyk7CiAgYXNzZXJ0LmVxdWFsKHIuYWZ0ZXJfbW92ZSwgci50aXAsICdhZnRlciB0aGUgbW92ZSB0aGUgcHJlcCBzdGlsbCBwcmludGVkICcgKyByLmFmdGVyX21vdmUgKyAnLCBub3QgdGhlIHRpcCcpOwp9KTsKCmNoZWNrKCd0aGUgcmUtYXBwbHkgYnVkZ2V0IGlzIHNjYWxlZCBmcm9tIHRoZSByb3VuZFwncyBvd24gYnVuZGxlcycsICgpID0+IHsKICBhc3NlcnQuZXF1YWwoci5idWRnZXRfbm9uZSwgNjAsICdhIHJvdW5kIHdpdGggbm8gYnVuZGxlcyBnZXRzICcgKyByLmJ1ZGdldF9ub25lICsgJyBzJyk7CiAgYXNzZXJ0LmVxdWFsKHIuYnVkZ2V0X3R3bywgOTAsICdhIHJvdW5kIHdpdGggdHdvIGJ1bmRsZXMgZ2V0cyAnICsgci5idWRnZXRfdHdvICsgJyBzJyk7CiAgYXNzZXJ0LmVxdWFsKHIuYnVkZ2V0X21hbnksIDI0MCwgJ2Egcm91bmQgd2l0aCBlaWdodCBidW5kbGVzIGdldHMgJyArIHIuYnVkZ2V0X21hbnkgKyAnIHMsIG5vdCB0aGUgY2FwJyk7Cn0pOwoKY2hlY2soJ2Ega2lsbGVkIHJlLWFwcGx5IHNheXMgaG93IG11Y2ggaXQgbmVlZGVkJywgKCkgPT4gewogIGFzc2VydC5vayhyLnRpbWVvdXRfc2FpZCwgJ3RoZSByZS1hcHBseSByZXR1cm5lZCBubyBlcnJvciBhdCBhbGwnKTsKICBhc3NlcnQubWF0Y2goci50aW1lb3V0X3NhaWQsIC8tLXJlYXBwbHktYnVkZ2V0LywgJ3RoZSB0aW1lb3V0IGRvZXMgbm90IHRlbGwgdGhlIGxhbmUgd2hhdCB0byBwYXNzOiAnICsgci50aW1lb3V0X3NhaWQpOwp9KTsKCmNoZWNrKCdhIHJvdW5kIHdpdGggbm8gLS1wcmVwIGlzIHRvbGQgdGhhdCBpcyB3aGF0IGlzIG1pc3NpbmcnLCAoKSA9PiB7CiAgYXNzZXJ0Lm1hdGNoKHNyYywgL3dhcyBnaXZlbiBubyAtLXByZXAsIHNvIGEgYmFzZSB0aGF0IG1vdmVkIGFmdGVyIHRoZSBnYXRlLywKICAgICd0aGUgcmVmdXNhbCBkb2VzIG5vdCBzYXkgdGhlIHJvdW5kIGhhZCBubyAtLXByZXAnKTsKfSk7CgppZiAoZmFpbGVkKSB7IGNvbnNvbGUubG9nKCdGQUlMRUQgJyArIGZhaWxlZCArICcgY2hlY2socyknKTsgcHJvY2Vzcy5leGl0KDEpOyB9Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13961-retry-move.test.cjs') or '.', exist_ok=True)
io.open('tests/round13961-retry-move.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
                         'runs past it refuses the landing and releases the lock')
                    'does that once for you.' % (e.code, why, pr['number'], args.branch))
                    'onto the new base, regenerate the module and land again - or pass --prep <command> and this script '
                    help='kill the --reapply script after this many seconds (default 60, or VP_REAPPLY_BUDGET); a script that '
            stop(5, 'the merge call failed (http %s): %s. PR #%s and branch %s are left in place. Re-apply the round '
        plan_rp, spent_rp, err_rp = run_reapply(args.reapply, root, env_rp, args.reapply_budget)
        return (None, time.time() - started, 'the --reapply script was still running at %d s and was killed' % budget)
    ap.add_argument('--reapply-budget', type=int, default=int(os.environ.get('VP_REAPPLY_BUDGET', '60')),
def run_reapply(cmd, root, env, budget):
"""
