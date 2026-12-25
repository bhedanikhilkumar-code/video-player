# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "scripts/land.py 8e7cf6810b6cfefdeb7826bf4ecd5f5365e1339e6233b3bbf4656d1331770d4e"
HUNKS_0 = "scripts/land.py 5 9226"
WHOLEFILE_1 = "tests/round14173-commit-plan.test.cjs absent 3c69790470d396ef7cc608a110f947efcfa0bcbf52ad1d29e17d4f38797b44b2"
BASEFILE_2 = "rounds/NUMBERS.md c850f6b5ddda5fc7ccc1a7f9cf9bcbe3151e933f14f2f36e910fdeb376c031a7"
HUNKS_2 = "rounds/NUMBERS.md 1 685"
HUNK_0 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 22fd1f26f..f42d1c594 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -986,6 +986,7 @@ GUARD_COST = int(os.environ.get('VP_GUARD_COST', '30'))  # the sampled guard pas
 # two thousand commits, and four is where the sample can still carry a round honestly - eight executed guards each is
 # thirty-two, which the box runs inside a landing's budget. Ten would need eighty and would undo the per-round rule.
 STACK_MAX = int(os.environ.get('VP_STACK_MAX', '4'))          # Round 8583: what the wait keeps when someone else holds the lock
+COMMIT_PLAN_MAX = int(os.environ.get('VP_COMMIT_PLAN_MAX', '5'))   # a round is one gate, one sample and one merge, so its pieces are capped
 CALL_STARTED = time.monotonic()                              # when this landing began, for the wait's own budget
 
 
@@ -9785,6 +9786,102 @@ def commit_additions(root, files, delete, ledger_text=None):
     return additions
 
 
+def read_commit_plan(path):
+    """The commit plan a round carries, read from JSON, or None when the round carries none.
+
+    Round 14173 (w4), from main: a round that splits a function into pieces should land each piece as its own commit, and the
+    landing is the only place that can do it without spending a second gate, a second sample and a second merge. The plan is a
+    list of {message_file, files}; a plan that does not read is refused here, where the mistake is, rather than at the commit.
+    """
+    if not path:
+        return None
+    try:
+        with open(path, encoding='utf-8') as fh:
+            plan = json.load(fh)
+    except FileNotFoundError:
+        stop(2, 'the --commits file %s does not exist, so nothing was committed' % path)
+    except ValueError as e:
+        stop(2, 'the --commits file %s is not JSON (%s), so nothing was committed' % (path, e))
+    if not isinstance(plan, list) or not plan:
+        stop(2, 'the --commits file %s must be a non-empty JSON list of {message_file, files}, not a %s. Nothing was '
+                'committed.' % (path, type(plan).__name__))
+    if len(plan) > COMMIT_PLAN_MAX:
+        stop(2, 'the --commits file %s names %d commits and a round is capped at %d. Nothing was committed. Each commit is a '
+                'piece of one round under one gate; %d pieces is a stack of rounds, not a round.'
+                % (path, len(plan), COMMIT_PLAN_MAX, len(plan)))
+    return plan
+
+
+def commit_plan_files(plan, files, delete=()):
+    """Check the plan against the landing's own file list and return one file list per commit, in order.
+
+    Round 14173 (w4): every commit is built from the working tree, which holds the final content of every file the round
+    touches. That is what makes a file named in two commits dangerous - the first commit would carry the final content, the second
+    would change nothing, and both would look green. So the plan's file lists must be disjoint, must name only files the landing
+    was given, and must add up to exactly that list apart from the ledger, which the landing writes itself and carries on the last
+    commit. Each refusal names the paths, so the lane can fix the plan without guessing which one it broke.
+    """
+    ledger = LEDGER
+    given = [f for f in (files or []) if f != ledger]
+    seen = {}
+    out = []
+    for i, entry in enumerate(plan, 1):
+        if not isinstance(entry, dict):
+            stop(2, 'commit %d of the plan is a %s, and every commit is an object naming message_file and files. Nothing was '
+                    'committed.' % (i, type(entry).__name__))
+        msg = entry.get('message_file')
+        if not msg or not os.path.exists(msg):
+            stop(2, 'commit %d of the plan names no message file that exists (%r), so nothing was committed. Each commit '
+                    'carries its own message.' % (i, msg))
+        mine = [str(f) for f in (entry.get('files') or [])]
+        if not mine:
+            stop(2, 'commit %d of the plan (%s) names no files, so it would commit nothing. Nothing was committed.'
+                 % (i, msg))
+        for f in mine:
+            if f == ledger:
+                stop(2, 'commit %d of the plan names %s, which the landing writes and carries on the last commit itself. '
+                        'Nothing was committed - drop it from the plan.' % (i, ledger))
+            if f not in given:
+                stop(2, 'commit %d of the plan names %s, which is not in this landing\'s file list, so the gate never saw it. '
+                        'Nothing was committed.' % (i, f))
+            if f in seen:
+                stop(2, 'commit %d of the plan names %s, and commit %d already carries it. Every commit is built from the working '
+                        'tree, which holds the final content of every file, so the first of the two would carry the second one\'s '
+                        'work. Nothing was committed.' % (i, f, seen[f]))
+            seen[f] = i
+        out.append(mine)
+    missing = [f for f in given if f not in seen]
+    if missing:
+        stop(2, 'the plan leaves %d file(s) of this landing in no commit: %s. Every file the landing was given is committed by '
+                'the plan or by the landing itself. Nothing was committed.' % (len(missing), ', '.join(missing[:4])))
+    if ledger in (files or []):
+        out[-1] = out[-1] + [ledger]
+    if delete:
+        out[-1] = out[-1] + [p for p in delete if p not in out[-1]]
+    return out
+
+
+def commit_plan_steps(plan, files, delete, root, ledger_text=None):
+    """One (message lines, additions, deletions) per commit in the plan, in the order the plan names them.
+
+    Round 14173 (w4): this is the same shape round_steps() has always returned, so the commit loop that consumes it does not
+    change: it chains each commit on the one before it through expectedHeadOid, and the branch ends up carrying the plan. The
+    ledger text rides with the last commit, and the delete list goes with the commit that names those paths, or the last one when
+    the plan names none.
+    """
+    per = commit_plan_files(plan, files, delete)
+    steps = []
+    for i, mine in enumerate(per):
+        with open(plan[i]['message_file'], encoding='utf-8') as fh:
+            msg = fh.read().rstrip().split('\n')
+        last = (i == len(per) - 1)
+        drop = [p for p in (delete or []) if p in mine]
+        additions = commit_additions(root, [f for f in mine if f not in drop], drop,
+                                     ledger_text if last else None)
+        steps.append((msg, additions, drop))
+    return steps
+
+
 def carry_ledger_row(root, base, files):
     """Add rounds/NUMBERS.md to the committed list when this tree carries a row the base does not.
 
@@ -9998,6 +10095,8 @@ def main():
                     help='do not run the node guards that name a file this landing touches. They cost a few seconds '
                          'each and catch the rot the gate does not: a guard that names a file you changed and no longer '
                          'passes.')
+    ap.add_argument('--commits', metavar='JSON',
+                    help='a JSON list of {message_file, files}: commit this round as one commit per entry, in order, under one gate, one sample and one merge')
     ap.add_argument('--stack', action='store_true',
                     help='land several rounds as one stack: a separate commit per round on one branch, one gate, one pull '
                          'request and one merge. Opt-in, so a fault in the stack path cannot reach a single-round landing, '
@@ -10209,6 +10308,7 @@ def main():
             release_claim(tok, args.break_claim, lane, args.why)
         return
     args.rounds = []
+    args.commit_plan = read_commit_plan(getattr(args, 'commits', None))
     # Round 11128: --files is not required when --from-gate is given, because the report carries the list the gate
     # approved and this call takes it from there. Requiring it here would have forced the caller to retype the very
     # list the report exists to stop them retyping.
@@ -11334,6 +11434,12 @@ def main():
                 # check only: a stack commits from blobs, so a drift here is refused rather than moved
                 settle_lane_note_total(root, files, commit=False)
                 return round_steps_from(root, args.rounds, getattr(args, 'round_blobs', None))
+            # Round 14173 (w4), from main: a round may name a plan of several commits. The gate and the sample have already
+            # run over the final tree, so the pieces are a commit shape and nothing else - each entry's files, read from that
+            # tree, under that entry's own message, chained on the commit before it.
+            if getattr(args, 'commit_plan', None):
+                settle_lane_note_total(root, files)
+                return commit_plan_steps(args.commit_plan, files, delete, root, globals().get('_LEDGER_TEXT'))
             msg = open(args.message_file, encoding='utf8').read().rstrip().split('\n')
             # Round 13138: the total is settled before a byte is read, so the commit carries the moved number
             settle_lane_note_total(root, files)
'''
HUNK_2 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index dc3e5f32c..9b370409a 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2440,3 +2440,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14118 | w6 | 2026-12-25 | Round 14118 (w6): six sandboxes learn the cap the page declares |
 | 14161 | w9-notes | 2026-12-25 | Round 14161 (w9): the calendar plan line says there is nothing to schedule |
 | 14172 | w29 | 2026-12-25 | Round 14172 (w29): the WhatsApp chip says the tab was blocked, and copies the message |
+| 14173 | w4 | 2026-12-25 | Round 14173 (w4): a round may commit its work as several small commits under one gate and one merge |
"""
F1 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDI1Ci8vIFJvdW5kIDE0MTczICh3NCksIHRvb2xpbmc6IGEgcm91bmQgbWF5IGNvbW1pdCBpdHMgd29yayBhcyBzZXZlcmFsIHNtYWxsIGNvbW1pdHMgdW5kZXIgb25lIGdhdGUsIG9uZSBzYW1wbGUgYW5kIG9uZSBtZXJnZS4KLy8KLy8gbWFpbidzIGxldmVyLCBhbmQgdGhlIHVzZXIncyBvd24gcnVsZSBmcm9tIDIwMjYtMTEtMjA6IGV2ZXJ5IGZ1bmN0aW9uIHNwbGl0IGludG8gc21hbGwgcGllY2VzLCBlYWNoIHBpZWNlIGl0cyBvd24gZGVzY3JpcHRpdmUKLy8gY29tbWl0LiBUaGUgbGFuZGluZyBpcyB0aGUgb25seSBwbGFjZSB0aGF0IGNhbiBkbyBpdCB3aXRob3V0IGEgc2Vjb25kIGdhdGUsIGEgc2Vjb25kIHNhbXBsZSBhbmQgYSBzZWNvbmQgbWVyZ2UsIHNvIGEgcm91bmQKLy8gY2FycmllcyBhIHBsYW4gLSBhIGxpc3Qgb2Yge21lc3NhZ2VfZmlsZSwgZmlsZXN9IC0gYW5kIHRoZSBjb21taXQgbG9vcCB0aGF0IGhhcyBhbHdheXMgY2hhaW5lZCBvbmUgY29tbWl0IHBlciByb3VuZCBub3cgY2hhaW5zCi8vIG9uZSBjb21taXQgcGVyIGVudHJ5LgovLwovLyBUaGlzIGRyaXZlcyB0aGUgZnVuY3Rpb25zIHRoZSBjb21taXQgbG9vcCBjb25zdW1lczogcmVhZF9jb21taXRfcGxhbiwgd2hpY2ggcmVhZHMgYW5kIGNhcHMgdGhlIHBsYW4sIGFuZCBjb21taXRfcGxhbl9zdGVwcywKLy8gd2hpY2ggdHVybnMgaXQgaW50byB0aGUgKG1lc3NhZ2UsIGFkZGl0aW9ucywgZGVsZXRpb25zKSBzdGVwcyB0aGUgbG9vcCBjb21taXRzIGluIG9yZGVyLiBJdCBhc3NlcnRzIHRoZSBwaWVjZXMgYXJlIHJlYWwgLSB0aHJlZQovLyBzdGVwcywgZWFjaCBjYXJyeWluZyBpdHMgb3duIG1lc3NhZ2UgYW5kIG9ubHkgaXRzIG93biBmaWxlcywgdGhlIGxlZGdlciBvbiB0aGUgbGFzdCAtIHRoYXQgYSBvbmUtY29tbWl0IHBsYW4gaXMgYWNjZXB0ZWQsIGFuZAovLyB0aGF0IHRoZSB0aHJlZSBwbGFucyB0aGF0IHdvdWxkIGNvbW1pdCB0aGUgd3JvbmcgdGhpbmcgYXJlIHJlZnVzZWQgYnkgbmFtZTogYSBmaWxlIGluIHR3byBjb21taXRzLCBhIGZpbGUgdGhlIGxhbmRpbmcgd2FzIG5vdAovLyBnaXZlbiwgYW5kIGEgbWVzc2FnZSBmaWxlIHRoYXQgZG9lcyBub3QgZXhpc3QuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3QgeyBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCBST09UID0gcGF0aC5yZXNvbHZlKHByb2Nlc3MuYXJndlsyXSB8fCBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7CmNvbnN0IExBTkQgPSBwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpOwpjb25zdCBUTVAgPSBmcy5ta2R0ZW1wU3luYygnL3RtcC9tY2d1YXJkLScpOwoKY29uc3QgbXNnID0gKG5hbWUsIGxpbmUpID0+IHsgY29uc3QgcCA9IHBhdGguam9pbihUTVAsIG5hbWUpOyBmcy53cml0ZUZpbGVTeW5jKHAsIGxpbmUgKyAnXG5cbmJvZHkgZm9yICcgKyBuYW1lICsgJ1xuJyk7IHJldHVybiBwOyB9Owpjb25zdCBNMSA9IG1zZygnbTEudHh0JywgJ29uZTogdGhlIHJlYWRtZSBwaWVjZScpOwpjb25zdCBNMiA9IG1zZygnbTIudHh0JywgJ3R3bzogdGhlIHNlY3VyaXR5IHBpZWNlJyk7CmNvbnN0IE0zID0gbXNnKCdtMy50eHQnLCAndGhyZWU6IHRoZSBsYW5lIG5vdGUgcGllY2UnKTsKY29uc3QgcGxhbiA9IChlbnRyaWVzKSA9PiB7IGNvbnN0IHAgPSBwYXRoLmpvaW4oVE1QLCAncGxhbi0nICsgTWF0aC5yYW5kb20oKS50b1N0cmluZygzNikuc2xpY2UoMikgKyAnLmpzb24nKTsgZnMud3JpdGVGaWxlU3luYyhwLCBKU09OLnN0cmluZ2lmeShlbnRyaWVzKSk7IHJldHVybiBwOyB9OwoKY29uc3QgR0lWRU4gPSBbJ1JFQURNRS5tZCcsICdTRUNVUklUWS5tZCcsICdkb2NzL2xhbmUtbm90ZXMvY2kubWQnLCAncm91bmRzL05VTUJFUlMubWQnXTsKCmNvbnN0IERSSVZFUiA9IFN0cmluZy5yYXdgCmltcG9ydCBpbXBvcnRsaWIudXRpbCwganNvbiwgc3lzCgpzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oJ2xhbmQnLCBzeXMuYXJndlsxXSkKbGFuZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYykKc3BlYy5sb2FkZXIuZXhlY19tb2R1bGUobGFuZCkKCmdpdmVuID0ganNvbi5sb2FkcyhzeXMuYXJndlsyXSkKY2FzZXMgPSBqc29uLmxvYWRzKHN5cy5hcmd2WzNdKQpvdXQgPSB7J2hhc19wbGFuJzogaGFzYXR0cihsYW5kLCAnY29tbWl0X3BsYW5fc3RlcHMnKSwgJ2hhc19yZWFkJzogaGFzYXR0cihsYW5kLCAncmVhZF9jb21taXRfcGxhbicpLCAnY2FzZXMnOiBbXX0KZm9yIG5hbWUsIHBsYW5fcGF0aCBpbiBjYXNlczoKICAgIHJvdyA9IHsnbmFtZSc6IG5hbWV9CiAgICB0cnk6CiAgICAgICAgaWYgbmFtZSA9PSAndGhyZWUnOgogICAgICAgICAgICBzdGVwcyA9IGxhbmQuY29tbWl0X3BsYW5fc3RlcHMobGFuZC5yZWFkX2NvbW1pdF9wbGFuKHBsYW5fcGF0aCksIGdpdmVuLCBbXSwgc3lzLmFyZ3ZbNF0sICdMRURHRVJURVhUJykKICAgICAgICAgICAgcm93WydzdGVwcyddID0gW1ttWzBdLCBbYVsncGF0aCddIGZvciBhIGluIGFkZF0sIGRdIGZvciBtLCBhZGQsIGQgaW4gc3RlcHNdCiAgICAgICAgZWxpZiBuYW1lID09ICdvbmUnOgogICAgICAgICAgICBzdGVwcyA9IGxhbmQuY29tbWl0X3BsYW5fc3RlcHMobGFuZC5yZWFkX2NvbW1pdF9wbGFuKHBsYW5fcGF0aCksIGdpdmVuLCBbXSwgc3lzLmFyZ3ZbNF0sICdMRURHRVJURVhUJykKICAgICAgICAgICAgcm93WydzdGVwcyddID0gW1ttWzBdLCBbYVsncGF0aCddIGZvciBhIGluIGFkZF0sIGRdIGZvciBtLCBhZGQsIGQgaW4gc3RlcHNdCiAgICAgICAgZWxzZToKICAgICAgICAgICAgbGFuZC5jb21taXRfcGxhbl9zdGVwcyhsYW5kLnJlYWRfY29tbWl0X3BsYW4ocGxhbl9wYXRoKSwgZ2l2ZW4sIFtdLCBzeXMuYXJndls0XSwgTm9uZSkKICAgICAgICAgICAgcm93WydzdGVwcyddID0gJ05PVCBSRUZVU0VEJwogICAgZXhjZXB0IFN5c3RlbUV4aXQgYXMgZToKICAgICAgICByb3dbJ2NvZGUnXSA9IGUuY29kZQogICAgb3V0WydjYXNlcyddLmFwcGVuZChyb3cpCnByaW50KGpzb24uZHVtcHMob3V0KSkKYDsKCmNvbnN0IGNhc2VzID0gWwogIFsndGhyZWUnLCBwbGFuKFt7IG1lc3NhZ2VfZmlsZTogTTEsIGZpbGVzOiBbJ1JFQURNRS5tZCddIH0sIHsgbWVzc2FnZV9maWxlOiBNMiwgZmlsZXM6IFsnU0VDVVJJVFkubWQnXSB9LCB7IG1lc3NhZ2VfZmlsZTogTTMsIGZpbGVzOiBbJ2RvY3MvbGFuZS1ub3Rlcy9jaS5tZCddIH1dKV0sCiAgWydvbmUnLCBwbGFuKFt7IG1lc3NhZ2VfZmlsZTogTTEsIGZpbGVzOiBbJ1JFQURNRS5tZCcsICdTRUNVUklUWS5tZCcsICdkb2NzL2xhbmUtbm90ZXMvY2kubWQnXSB9XSldLAogIFsnb3ZlcmxhcCcsIHBsYW4oW3sgbWVzc2FnZV9maWxlOiBNMSwgZmlsZXM6IFsnUkVBRE1FLm1kJ10gfSwgeyBtZXNzYWdlX2ZpbGU6IE0yLCBmaWxlczogWydSRUFETUUubWQnLCAnU0VDVVJJVFkubWQnXSB9XSldLAogIFsnbm90LWdpdmVuJywgcGxhbihbeyBtZXNzYWdlX2ZpbGU6IE0xLCBmaWxlczogWydpbmRleC5odG1sJ10gfV0pXSwKICBbJ25vLW1lc3NhZ2UnLCBwbGFuKFt7IG1lc3NhZ2VfZmlsZTogcGF0aC5qb2luKFRNUCwgJ2Fic2VudC50eHQnKSwgZmlsZXM6IFsnUkVBRE1FLm1kJ10gfV0pXSwKXTsKCmNvbnN0IHIgPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbJy1jJywgRFJJVkVSLCBMQU5ELCBKU09OLnN0cmluZ2lmeShHSVZFTiksIEpTT04uc3RyaW5naWZ5KGNhc2VzKSwgUk9PVF0sIHsgZW5jb2Rpbmc6ICd1dGY4JywgdGltZW91dDogOTAwMDAgfSk7CmxldCBvdXQ7CnRyeSB7IG91dCA9IEpTT04ucGFyc2UoKHIuc3Rkb3V0IHx8ICcnKS5zcGxpdCgnXG4nKS5tYXAoKGwpID0+IGwudHJpbSgpKS5maWx0ZXIoKGwpID0+IGwuc3RhcnRzV2l0aCgneycpKS5wb3AoKSk7IH0gY2F0Y2ggKGUpIHsKICBjb25zb2xlLmVycm9yKCd0aGUgZHJpdmVyIHByaW50ZWQgbm8gdmVyZGljdDpcbicgKyAoci5zdGRvdXQgfHwgJycpICsgKHIuc3RkZXJyIHx8ICcnKSk7CiAgcHJvY2Vzcy5leGl0KDEpOwp9CmFzc2VydC5lcXVhbChvdXQuaGFzX3BsYW4sIHRydWUsICdsYW5kLnB5IGhhcyBubyBjb21taXQgcGxhbjogYSByb3VuZCBjYW5ub3QgY29tbWl0IGl0cyB3b3JrIGFzIHNldmVyYWwgY29tbWl0cycpOwphc3NlcnQuZXF1YWwob3V0Lmhhc19yZWFkLCB0cnVlLCAnbGFuZC5weSBjYW5ub3QgcmVhZCBhIGNvbW1pdCBwbGFuIGZyb20gYSBmaWxlJyk7CmNvbnN0IGJ5ID0gT2JqZWN0LmZyb21FbnRyaWVzKG91dC5jYXNlcy5tYXAoKGMpID0+IFtjLm5hbWUsIGNdKSk7CgovLyBBLiBUaHJlZSBjb21taXRzLCB0aHJlZSBtZXNzYWdlcywgZWFjaCBvbmx5IGl0cyBvd24gZmlsZXMsIGFuZCB0aGUgbGVkZ2VyIG9uIHRoZSBsYXN0IG9uZS4KYXNzZXJ0LmVxdWFsKGJ5LnRocmVlLnN0ZXBzLmxlbmd0aCwgMywgJ2EgdGhyZWUtY29tbWl0IHBsYW4gcHJvZHVjZWQgJyArIEpTT04uc3RyaW5naWZ5KGJ5LnRocmVlKSk7CmFzc2VydC5kZWVwRXF1YWwoYnkudGhyZWUuc3RlcHMubWFwKChzKSA9PiBzWzBdKSwgWydvbmU6IHRoZSByZWFkbWUgcGllY2UnLCAndHdvOiB0aGUgc2VjdXJpdHkgcGllY2UnLCAndGhyZWU6IHRoZSBsYW5lIG5vdGUgcGllY2UnXSwKICAndGhlIGNvbW1pdHMgZG8gbm90IGVhY2ggY2FycnkgdGhlaXIgb3duIG1lc3NhZ2U6ICcgKyBKU09OLnN0cmluZ2lmeShieS50aHJlZS5zdGVwcykpOwphc3NlcnQuZGVlcEVxdWFsKGJ5LnRocmVlLnN0ZXBzLm1hcCgocykgPT4gc1sxXSksIFtbJ1JFQURNRS5tZCddLCBbJ1NFQ1VSSVRZLm1kJ10sIFsnZG9jcy9sYW5lLW5vdGVzL2NpLm1kJywgJ3JvdW5kcy9OVU1CRVJTLm1kJ11dLAogICd0aGUgY29tbWl0cyBkbyBub3QgY2FycnkgdGhlaXIgb3duIGZpbGVzIHdpdGggdGhlIGxlZGdlciBvbiB0aGUgbGFzdDogJyArIEpTT04uc3RyaW5naWZ5KGJ5LnRocmVlLnN0ZXBzKSk7CgovLyBCLiBUaGUgY2FzZSB3aGVyZSBpdCBBQ0NFUFRTIGEgcGxhbiB0aGF0IGlzIG9uZSBjb21taXQ6IGEgcm91bmQgdGhhdCBkb2VzIG5vdCBzcGxpdCBzdGlsbCBsYW5kcywgYXMgaXQgYWx3YXlzIGhhcy4KYXNzZXJ0LmVxdWFsKGJ5Lm9uZS5zdGVwcy5sZW5ndGgsIDEsICdhIG9uZS1jb21taXQgcGxhbiB3YXMgbm90IGFjY2VwdGVkIGFzIG9uZSBjb21taXQ6ICcgKyBKU09OLnN0cmluZ2lmeShieS5vbmUpKTsKCi8vIEMuIFRoZSB0aHJlZSBwbGFucyB0aGF0IHdvdWxkIGNvbW1pdCB0aGUgd3JvbmcgdGhpbmcgYXJlIHJlZnVzZWQsIGFuZCBlYWNoIHNheXMgd2hpY2ggb25lIGl0IGlzLgphc3NlcnQuZXF1YWwoYnkub3ZlcmxhcC5jb2RlLCAyLCAnYSBmaWxlIGluIHR3byBjb21taXRzIHdhcyBub3QgcmVmdXNlZDogJyArIEpTT04uc3RyaW5naWZ5KGJ5Lm92ZXJsYXApKTsKYXNzZXJ0LmVxdWFsKGJ5Wydub3QtZ2l2ZW4nXS5jb2RlLCAyLCAnYSBmaWxlIHRoZSBsYW5kaW5nIHdhcyBub3QgZ2l2ZW4gd2FzIG5vdCByZWZ1c2VkOiAnICsgSlNPTi5zdHJpbmdpZnkoYnlbJ25vdC1naXZlbiddKSk7CmFzc2VydC5lcXVhbChieVsnbm8tbWVzc2FnZSddLmNvZGUsIDIsICdhIG1pc3NpbmcgbWVzc2FnZSBmaWxlIHdhcyBub3QgcmVmdXNlZDogJyArIEpTT04uc3RyaW5naWZ5KGJ5Wyduby1tZXNzYWdlJ10pKTsKCmNvbnNvbGUubG9nKCdQQVNTIGEgdGhyZWUtY29tbWl0IHBsYW4gYmVjb21lcyB0aHJlZSBjb21taXRzLCBlYWNoIHdpdGggaXRzIG93biBtZXNzYWdlIGFuZCBvbmx5IGl0cyBvd24gZmlsZXMnKTsKY29uc29sZS5sb2coJ1BBU1MgdGhlIGxlZGdlciByaWRlcyB3aXRoIHRoZSBsYXN0IGNvbW1pdCwgc28gdGhlIHJlY29yZCBsYW5kcyB3aXRoIHRoZSB3b3JrJyk7CmNvbnNvbGUubG9nKCdQQVNTIGEgb25lLWNvbW1pdCBwbGFuIGlzIGFjY2VwdGVkIGFzIHRoZSBzaW5nbGUgY29tbWl0IGEgcm91bmQgaGFzIGFsd2F5cyBiZWVuJyk7CmNvbnNvbGUubG9nKCdQQVNTIGEgZmlsZSBuYW1lZCBieSB0d28gY29tbWl0cyBpcyByZWZ1c2VkLCBiZWNhdXNlIHRoZSBmaXJzdCB3b3VsZCBjYXJyeSB0aGUgc2Vjb25kIG9uZVwncyB3b3JrJyk7CmNvbnNvbGUubG9nKCdQQVNTIGEgZmlsZSB0aGUgbGFuZGluZyB3YXMgbm90IGdpdmVuIGlzIHJlZnVzZWQnKTsKY29uc29sZS5sb2coJ1BBU1MgYSBjb21taXQgd2hvc2UgbWVzc2FnZSBmaWxlIGRvZXMgbm90IGV4aXN0IGlzIHJlZnVzZWQnKTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14173-commit-plan.test.cjs') or '.', exist_ok=True)
io.open('tests/round14173-commit-plan.test.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
