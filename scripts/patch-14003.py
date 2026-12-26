# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 906723df7cd053719a0b5a82233a64adff29ab449f37ebfd0f5a7e91b49973a5"
HUNKS_0 = "rounds/NUMBERS.md 1 658"
BASEFILE_1 = "scripts/land.py da6d635e3782ef2f062a3213e0004c59e859957f1e760235571a9e57943eb247"
HUNKS_1 = "scripts/land.py 4 7327"
WHOLEFILE_2 = "tests/round14003-named-bundles.test.cjs absent c6ccba0db98aecce3687e3ec663893568eb05f89268a42ff4dfe86880753a5e6"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index ab5594b65..076af723a 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2305,3 +2305,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 14007 | w11 | 2026-12-25 | Round 14007: a commit that names a bundle must carry it |
 | 14008 | w6 | 2026-12-25 | Round 14008 (w6): the Practice circuit card sees a local file's saved loops |
 | 13999 | w3-storage | 2026-12-25 | Round 13999 (w3-storage): a damaged media shelf is copied before a link replaces it |
+| 14003 | w4 | 2026-12-24 | Round 14003 (w4): every bundle the page names is in the commit before it merges |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 0ed73de59..652b098f6 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -7248,6 +7248,73 @@ def patches_for_check(args):
     return every or list(getattr(args, 'patch', None) or [])
 
 
+TEST_READ_FILES = ('.gitleaks.toml',)
+
+NAMED_BUNDLE_SOURCES = ('index.html', 'scripts/bundles.manifest')
+BUNDLE_NAME_RE = re.compile(r'\bapp-\d+\.[0-9a-f]{6,}\.js\b')
+
+
+def ensure_test_files_present(root):
+    """Make sure the files the tree's own tests read are checked out, and say which are still missing.
+
+    Round 14003 (w4), from w11: a sparse worktree does not check out .gitleaks.toml, so
+    tests/gitleaks-storage-key-shape.test.cjs fails four times on a clean base and every lane that touches index.html or a bundle walks
+    through a false red. TEST_FILES_ARE_CHECKED_OUT. The list is about files the TESTS read, not files a round writes, so it is short
+    and it is the tree's business rather than any one round's.
+    """
+    missing = [p for p in TEST_READ_FILES if not os.path.exists(os.path.join(root, p))]
+    if not missing:
+        return []
+    sparse = subprocess.run(['git', 'config', '--get', 'core.sparseCheckout'], cwd=root, capture_output=True, text=True)
+    if (sparse.stdout or '').strip().lower() not in ('true', '1'):
+        return missing
+    add = subprocess.run(['git', 'sparse-checkout', 'add'] + missing, cwd=root, capture_output=True, text=True)
+    still = [p for p in missing if not os.path.exists(os.path.join(root, p))]
+    if not still:
+        print('land: checked out %s in this sparse worktree, because the tree\'s own tests read it and the gate would have '
+              'reported four reds that say nothing about the round' % ', '.join(missing))
+    elif add.returncode != 0:
+        print('land: this is a sparse worktree and %s could not be checked out (%s), so a test that reads it will be red for a '
+              'reason that is not this round' % (', '.join(still), (add.stderr or add.stdout or '').strip().splitlines()[-1:]))
+    return still
+
+
+def named_bundles(root):
+    """Every bundle name the page or the manifest gives the browser, in the order it first appears.
+
+    Round 14003 (w4), from main: index.html says by name which file the browser will ask for, and scripts/bundles.manifest
+    repeats the list. Those two lists are the only place the landing can learn what the page needs, and nothing in this file
+    compared them with what the tree - or the commit - actually carries.
+    """
+    names = []
+    for rel in NAMED_BUNDLE_SOURCES:
+        full = os.path.join(root, rel)
+        if not os.path.exists(full):
+            continue
+        with open(full, encoding='utf-8', errors='replace') as fh:
+            for m in BUNDLE_NAME_RE.finditer(fh.read()):
+                if m.group(0) not in names:
+                    names.append(m.group(0))
+    return names
+
+
+def missing_named_bundles(names, present):
+    """The names the caller's present() does not have.
+
+    present is a predicate because the two places answer differently: a worktree answers with os.path.exists at the root, a
+    commit answers with membership in the paths its tree carries. A name that only exists under dist/ is not the name the page
+    asks for, so a predicate that walks the tree is not the same check as one that looks at the root.
+    """
+    return [n for n in names if not present(n)]
+
+
+def named_bundles_sentence(missing, where, tail):
+    return ('index.html or scripts/bundles.manifest names %d bundle(s) that %s does not carry: %s. The browser asks for exactly '
+            'the name the page gives it, so the page and its bundle travel together or the page ships a script that 404s. %s'
+            % (len(missing), where, ', '.join(missing), tail))
+
+
+
 def preflight(root, base, patches, touched, markers_path, trust_plan=False, committing=True, deletes=()):
     """Refuse a patch written against a file that has moved, and a tree that lost another lane's work.
 
@@ -7341,6 +7408,14 @@ def preflight(root, base, patches, touched, markers_path, trust_plan=False, comm
             stop(4, 'the patch was written against a different %s: it declares base sha256 %s, and %s has %s. '
                     'The file moved since the patch was made - re-apply the patch on a fresh fetch, do not force it.'
                     % (path, got, base[:8], want))
+    # Round 14003 (w4), from main: the page names the bundles the browser will ask for, so the tree has to carry them by
+    # the name the page gives. This is the hole the merge of 13993 went through - index.html named app-1.9bd47c391c.js and the
+    # tree carried no app-1 at all, while the worktree the gate read still held the old bundle under its old name.
+    _named_gone = missing_named_bundles(named_bundles(root), lambda n: os.path.exists(os.path.join(root, n)))
+    if _named_gone:
+        stop(4, named_bundles_sentence(_named_gone, 'this tree',
+                                       'Nothing was committed.' if committing else 'Nothing was gated.'))
+
     if not markers_path or not os.path.exists(os.path.join(root, markers_path)):
         return 0
     missing = []
@@ -10364,6 +10439,10 @@ def main():
         env['NODE_PATH'] = _node_path
         print('land: NODE_PATH=%s (every directory this landing resolved, so a child that needs one of them has it)' % _node_path)
 
+    # Round 14003 (w4), from w11: before anything is gated, the files the tree's own tests read are made present. A sparse
+    # worktree that has never checked out .gitleaks.toml reports four reds on a clean base, and those reds are the checkout's.
+    ensure_test_files_present(root)
+
     # 1. The gate. Its verdict is the condition for everything after it. Round 8578: it gates a tree it is handed, and it says
     # which tree, because a tree produced later inside the lock has to be gated again before it is committed.
     # Round 8583: one budget, two claimants, and the split decided by whether anyone holds the lock.
@@ -10889,6 +10968,13 @@ def main():
             _declared_missing = declared_but_not_carried(module_declared_paths(args.patch, root), carried, delete or [])
             if _declared_missing:
                 stop(2, declared_missing_sentence(_declared_missing, args.patch, 'the commit %s' % new_sha))
+            # Round 14003 (w4), from main: and the bundles the page itself names. The commit's own file list is the
+            # authority for what main gets, so the page's list is read against it here - after the commit exists, before any
+            # pull request is merged. This is the check that would have stopped 13993: the page named app-1.9bd47c391c.js and
+            # the commit carried no app-1, so the merge put a page on main whose own script was not in the tree.
+            _named_gone = missing_named_bundles(named_bundles(root), lambda n: n in carried)
+            if _named_gone:
+                stop(2, named_bundles_sentence(_named_gone, 'the commit %s' % new_sha, 'Nothing was merged.'))
         ver = commit_info['commit']['verification']
         base_tree = api('GET', '/repos/%s/commits/%s' % (REPO, args.base), tok=tok)['commit']['tree']['sha']
         if trees_equal(base_tree, commit_info['commit']['tree']['sha']):
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDI1Ci8vIFJvdW5kIDE0MDAzICh3NCksIHRvb2xpbmc6IHRoZSBwYWdlJ3Mgb3duIGJ1bmRsZSBsaXN0IGlzIGNoZWNrZWQgYWdhaW5zdCB0aGUgdHJlZSBiZWZvcmUgdGhlIGdhdGUgYW5kIGFnYWluc3QgdGhlIGNvbW1pdAovLyBiZWZvcmUgdGhlIG1lcmdlLCBhbmQgYSBzcGFyc2Ugd29ya3RyZWUgZ2V0cyB0aGUgZmlsZXMgaXRzIG93biB0ZXN0cyByZWFkLgovLwovLyBUd28gaG9sZXMsIG9uZSBzaGFwZTogYSBsYW5kaW5nIHRydXN0cyB0aGUgd29ya3RyZWUgaXQgd2FzIGhhbmRlZC4KLy8gICAtIG1haW4ncyBmaW5kOiBpbmRleC5odG1sIG5hbWVkIGFwcC0xLjliZDQ3YzM5MWMuanMsIGEgcm91bmQgZGVsZXRlZCBhcHAtMSwgdGhlIGdhdGUgcmFuIG9uIGEgd29ya3RyZWUgdGhhdCBzdGlsbCBoZWxkIHRoZQovLyAgICAgb2xkIGJ1bmRsZSB1bmRlciBpdHMgb2xkIG5hbWUsIGFuZCB0aGUgbWVyZ2Ugd2FzIHN0b3BwZWQgYnkgYSBzdGFsZSBsYW5lIG1hcmtlciByYXRoZXIgdGhhbiBieSBhbnl0aGluZyBhYm91dCB0aGUgcGFnZS4KLy8gICAtIHcxMSdzIGZpbmQ6IGEgc3BhcnNlIGNsb25lIGRvZXMgbm90IGNoZWNrIG91dCAuZ2l0bGVha3MudG9tbCwgc28gYSBnaXRsZWFrcyB0ZXN0IGZhaWxzIDQvNCBvbiBhIGNsZWFuIGJhc2UuCi8vIFRoaXMgZHJpdmVzIGxhbmQucHJlZmxpZ2h0KCkgLSB0aGUgY2FsbCB0aGUgQ0xJIG1ha2VzIGJlZm9yZSBpdCBnYXRlcyAtIG9uIHJlYWwgcmVwb3NpdG9yaWVzLCBhbmQgY2hlY2tzIHRoZSBjYXNlIHdoZXJlIGl0Ci8vIEFDQ0VQVFMgYXMgd2VsbCBhcyB0aGUgb25lcyB3aGVyZSBpdCByZWZ1c2VzLiBBIGd1YXJkIHRoYXQgb25seSBldmVyIHNlZXMgYSByZWZ1c2FsIGNhbm5vdCB0ZWxsIGEgY2hlY2sgZnJvbSBhIHdhbGwuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCB7IHNwYXduU3luYyB9ID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLnJlc29sdmUocHJvY2Vzcy5hcmd2WzJdIHx8IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKY29uc3QgTEFORCA9IHBhdGguam9pbihST09ULCAnc2NyaXB0cycsICdsYW5kLnB5Jyk7Cgpjb25zdCBEUklWRVIgPSBTdHJpbmcucmF3YAppbXBvcnQgY29udGV4dGxpYiwgaW1wb3J0bGliLnV0aWwsIGlvLCBqc29uLCBvcywgc3VicHJvY2Vzcywgc3lzLCB0ZW1wZmlsZQoKc3BlYyA9IGltcG9ydGxpYi51dGlsLnNwZWNfZnJvbV9maWxlX2xvY2F0aW9uKCdsYW5kJywgc3lzLmFyZ3ZbMV0pCmxhbmQgPSBpbXBvcnRsaWIudXRpbC5tb2R1bGVfZnJvbV9zcGVjKHNwZWMpCnNwZWMubG9hZGVyLmV4ZWNfbW9kdWxlKGxhbmQpCgpCVU5ETEUgPSAnYXBwLTkuYWJjZGVmMTIzNC5qcycKCmRlZiBzaCgqYSwgY3dkPU5vbmUpOgogICAgcmV0dXJuIHN1YnByb2Nlc3MucnVuKGxpc3QoYSksIGN3ZD1jd2QsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSkKCmRlZiByZXBvKHNwYXJzZT1GYWxzZSwgYnVuZGxlPUZhbHNlLCBkaXN0X29ubHk9RmFsc2UsIG5hbWVzPVRydWUpOgogICAgZCA9IHRlbXBmaWxlLm1rZHRlbXAocHJlZml4PSdyb3VuZC1uYW1lZC0nKQogICAgc2goJ2dpdCcsICdpbml0JywgJy1xJywgZCkKICAgIGZvciBrLCB2IGluICgoJ3VzZXIuZW1haWwnLCAnZ0BleGFtcGxlLmludmFsaWQnKSwgKCd1c2VyLm5hbWUnLCAnZycpKToKICAgICAgICBzaCgnZ2l0JywgJ2NvbmZpZycsIGssIHYsIGN3ZD1kKQogICAgb3Blbihvcy5wYXRoLmpvaW4oZCwgJy5naXRsZWFrcy50b21sJyksICd3Jykud3JpdGUoJ1thbGxvd2xpc3RdXG4nKQogICAgb3MubWFrZWRpcnMob3MucGF0aC5qb2luKGQsICdzY3JpcHRzJyksIGV4aXN0X29rPVRydWUpCiAgICBvcGVuKG9zLnBhdGguam9pbihkLCAnc2NyaXB0cycsICd4LnB5JyksICd3Jykud3JpdGUoJ3ggPSAxXG4nKQogICAgaWYgbmFtZXM6CiAgICAgICAgb3Blbihvcy5wYXRoLmpvaW4oZCwgJ2luZGV4Lmh0bWwnKSwgJ3cnKS53cml0ZSgnPGh0bWw+PHNjcmlwdCBzcmM9IiVzIj48L3NjcmlwdD48L2h0bWw+XG4nICUgQlVORExFKQogICAgICAgIG9wZW4ob3MucGF0aC5qb2luKGQsICdzY3JpcHRzJywgJ2J1bmRsZXMubWFuaWZlc3QnKSwgJ3cnKS53cml0ZSgnJXMgYWJjZGVmMTIzNFxuJyAlIEJVTkRMRSkKICAgIGVsc2U6CiAgICAgICAgb3Blbihvcy5wYXRoLmpvaW4oZCwgJ2luZGV4Lmh0bWwnKSwgJ3cnKS53cml0ZSgnPGh0bWw+PHNjcmlwdCBzcmM9Im1haW4uanMiPjwvc2NyaXB0PjwvaHRtbD5cbicpCiAgICBpZiBidW5kbGU6CiAgICAgICAgb3Blbihvcy5wYXRoLmpvaW4oZCwgQlVORExFKSwgJ3cnKS53cml0ZSgnLy8gYnVuZGxlXG4nKQogICAgaWYgZGlzdF9vbmx5OgogICAgICAgIG9zLm1ha2VkaXJzKG9zLnBhdGguam9pbihkLCAnZGlzdCcsICd2aWRlby1wbGF5ZXInKSwgZXhpc3Rfb2s9VHJ1ZSkKICAgICAgICBvcGVuKG9zLnBhdGguam9pbihkLCAnZGlzdCcsICd2aWRlby1wbGF5ZXInLCBCVU5ETEUpLCAndycpLndyaXRlKCcvLyBidW5kbGVcbicpCiAgICBzaCgnZ2l0JywgJ2FkZCcsICctQScsIGN3ZD1kKTsgc2goJ2dpdCcsICdjb21taXQnLCAnLXFtJywgJ2Jhc2UnLCBjd2Q9ZCkKICAgIGlmIHNwYXJzZToKICAgICAgICBzaCgnZ2l0JywgJ3NwYXJzZS1jaGVja291dCcsICdpbml0JywgJy0tbm8tY29uZScsIGN3ZD1kKQogICAgICAgIG9wZW4ob3MucGF0aC5qb2luKGQsICcuZ2l0JywgJ2luZm8nLCAnc3BhcnNlLWNoZWNrb3V0JyksICd3Jykud3JpdGUoJy9zY3JpcHRzL1xuJykKICAgICAgICBzaCgnZ2l0JywgJ3JlYWQtdHJlZScsICctbXUnLCAnSEVBRCcsIGN3ZD1kKQogICAgICAgIGlmIG9zLnBhdGguZXhpc3RzKG9zLnBhdGguam9pbihkLCAnLmdpdGxlYWtzLnRvbWwnKSk6CiAgICAgICAgICAgIG9zLnVubGluayhvcy5wYXRoLmpvaW4oZCwgJy5naXRsZWFrcy50b21sJykpCiAgICByZXR1cm4gZAoKZGVmIHZlcmRpY3QoZCk6CiAgICBvdXQgPSBpby5TdHJpbmdJTygpCiAgICB0cnk6CiAgICAgICAgd2l0aCBjb250ZXh0bGliLnJlZGlyZWN0X3N0ZG91dChvdXQpLCBjb250ZXh0bGliLnJlZGlyZWN0X3N0ZGVycihvdXQpOgogICAgICAgICAgICBsYW5kLnByZWZsaWdodChkLCBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdIRUFEJywgY3dkPWQpLnN0ZG91dC5zdHJpcCgpLCBbXSwgW10sCiAgICAgICAgICAgICAgICAgICAgICAgICAgICdzY3JpcHRzL2xhbmQtbWFya2Vycy50eHQnLCBjb21taXR0aW5nPVRydWUpCiAgICBleGNlcHQgU3lzdGVtRXhpdCBhcyBlOgogICAgICAgIHJldHVybiB7J2NvZGUnOiBlLmNvZGUsICd0ZXh0Jzogb3V0LmdldHZhbHVlKCl9CiAgICByZXR1cm4geydjb2RlJzogMCwgJ3RleHQnOiBvdXQuZ2V0dmFsdWUoKX0KCm91dCA9IHsnaGFzX2hlbHBlcic6IGhhc2F0dHIobGFuZCwgJ2Vuc3VyZV90ZXN0X2ZpbGVzX3ByZXNlbnQnKSwKICAgICAgICdoYXNfbmFtZWQnOiBoYXNhdHRyKGxhbmQsICduYW1lZF9idW5kbGVzJykgYW5kIGhhc2F0dHIobGFuZCwgJ21pc3NpbmdfbmFtZWRfYnVuZGxlcycpfQoKaWYgb3V0WydoYXNfaGVscGVyJ106CiAgICBkID0gcmVwbyhzcGFyc2U9VHJ1ZSkKICAgIG91dFsnc3BhcnNlX2JlZm9yZSddID0gb3MucGF0aC5leGlzdHMob3MucGF0aC5qb2luKGQsICcuZ2l0bGVha3MudG9tbCcpKQogICAgb3V0WydzcGFyc2VfcmV0dXJuJ10gPSBsYW5kLmVuc3VyZV90ZXN0X2ZpbGVzX3ByZXNlbnQoZCkKICAgIG91dFsnc3BhcnNlX2FmdGVyJ10gPSBvcy5wYXRoLmV4aXN0cyhvcy5wYXRoLmpvaW4oZCwgJy5naXRsZWFrcy50b21sJykpCiAgICBzaCgncm0nLCAnLXJmJywgZCkKCiAgICBkID0gcmVwbygpCiAgICBvcy51bmxpbmsob3MucGF0aC5qb2luKGQsICcuZ2l0bGVha3MudG9tbCcpKQogICAgb3V0WydwbGFpbl9yZXR1cm4nXSA9IGxhbmQuZW5zdXJlX3Rlc3RfZmlsZXNfcHJlc2VudChkKQogICAgb3V0WydwbGFpbl9jcmVhdGVkJ10gPSBvcy5wYXRoLmV4aXN0cyhvcy5wYXRoLmpvaW4oZCwgJy5naXRsZWFrcy50b21sJykpCiAgICBzaCgncm0nLCAnLXJmJywgZCkKCiAgICBkID0gcmVwbygpCiAgICBvdXRbJ3ByZXNlbnRfcmV0dXJuJ10gPSBsYW5kLmVuc3VyZV90ZXN0X2ZpbGVzX3ByZXNlbnQoZCkKICAgIHNoKCdybScsICctcmYnLCBkKQplbHNlOgogICAgb3V0LnVwZGF0ZSh7J3NwYXJzZV9iZWZvcmUnOiBOb25lLCAnc3BhcnNlX3JldHVybic6IE5vbmUsICdzcGFyc2VfYWZ0ZXInOiBOb25lLAogICAgICAgICAgICAgICAgJ3BsYWluX3JldHVybic6IE5vbmUsICdwbGFpbl9jcmVhdGVkJzogTm9uZSwgJ3ByZXNlbnRfcmV0dXJuJzogTm9uZX0pCgppZiBvdXRbJ2hhc19uYW1lZCddOgogICAgZCA9IHJlcG8oYnVuZGxlPUZhbHNlKQogICAgb3V0WyduYW1lcyddID0gbGFuZC5uYW1lZF9idW5kbGVzKGQpCiAgICBvdXRbJ2Fic2VudCddID0gdmVyZGljdChkKQogICAgc2goJ3JtJywgJy1yZicsIGQpCgogICAgZCA9IHJlcG8oYnVuZGxlPVRydWUpCiAgICBvdXRbJ3ByZXNlbnQnXSA9IHZlcmRpY3QoZCkKICAgIHNoKCdybScsICctcmYnLCBkKQoKICAgIGQgPSByZXBvKGJ1bmRsZT1GYWxzZSwgZGlzdF9vbmx5PVRydWUpCiAgICBvdXRbJ2Rpc3Rfb25seSddID0gdmVyZGljdChkKQogICAgc2goJ3JtJywgJy1yZicsIGQpCgogICAgZCA9IHJlcG8obmFtZXM9RmFsc2UpCiAgICBvdXRbJ3VubmFtZWQnXSA9IHZlcmRpY3QoZCkKICAgIHNoKCdybScsICctcmYnLCBkKQoKICAgIG91dFsnbWlzc2luZ19jYXJyaWVkJ10gPSBsYW5kLm1pc3NpbmdfbmFtZWRfYnVuZGxlcyhbQlVORExFXSwgbGFtYmRhIG46IG4gaW4gKCdpbmRleC5odG1sJywpKQogICAgb3V0WydjYXJyaWVkX29rJ10gPSBsYW5kLm1pc3NpbmdfbmFtZWRfYnVuZGxlcyhbQlVORExFXSwgbGFtYmRhIG46IG4gaW4gKCdpbmRleC5odG1sJywgQlVORExFKSkKZWxzZToKICAgIG91dC51cGRhdGUoeyduYW1lcyc6IE5vbmUsICdhYnNlbnQnOiBOb25lLCAncHJlc2VudCc6IE5vbmUsICdkaXN0X29ubHknOiBOb25lLCAndW5uYW1lZCc6IE5vbmUsCiAgICAgICAgICAgICAgICAnbWlzc2luZ19jYXJyaWVkJzogTm9uZSwgJ2NhcnJpZWRfb2snOiBOb25lfSkKcHJpbnQoanNvbi5kdW1wcyhvdXQpKQpgOwoKY29uc3QgcnVuID0gc3Bhd25TeW5jKCdweXRob24zJywgWyctQicsICctYycsIERSSVZFUiwgTEFORF0sIHsgY3dkOiBST09ULCBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiAxMjAwMDAgfSk7CmlmIChydW4uc3RhdHVzICE9PSAwKSB7CiAgY29uc29sZS5sb2coJ0ZBSUwgdGhlIHByZWZsaWdodCBjb3VsZCBub3QgYmUgZHJpdmVuIDo6ICcgKyAoKHJ1bi5zdGRlcnIgfHwgJycpICsgKHJ1bi5zdGRvdXQgfHwgJycpKS5zcGxpdCgnXG4nKS5maWx0ZXIoQm9vbGVhbikuc2xpY2UoLTMpLmpvaW4oJyB8ICcpKTsKICBwcm9jZXNzLmV4aXQoMSk7Cn0KY29uc3QgciA9IEpTT04ucGFyc2UocnVuLnN0ZG91dC50cmltKCkuc3BsaXQoJ1xuJykucG9wKCkpOwpsZXQgZmFpbGVkID0gMDsKY29uc3QgY2hlY2sgPSAobmFtZSwgZm4pID0+IHsgdHJ5IHsgZm4oKTsgY29uc29sZS5sb2coJ1BBU1MgJyArIG5hbWUpOyB9IGNhdGNoIChlKSB7IGZhaWxlZCsrOyBjb25zb2xlLmxvZygnRkFJTCAnICsgbmFtZSArICcgOjogJyArIGUubWVzc2FnZSk7IH0gfTsKCmNoZWNrKCdhIHNwYXJzZSB3b3JrdHJlZSBnZXRzIHRoZSBmaWxlIGl0cyB0ZXN0cyByZWFkJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmhhc19oZWxwZXIsIHRydWUsICd0aGUgbGFuZGluZyBoYXMgbm8gZW5zdXJlX3Rlc3RfZmlsZXNfcHJlc2VudCcpOwogIGFzc2VydC5lcXVhbChyLnNwYXJzZV9iZWZvcmUsIGZhbHNlLCAndGhlIGZpeHR1cmUgZGlkIG5vdCBleGNsdWRlIHRoZSBmaWxlLCBzbyBub3RoaW5nIHdhcyBwcm92ZWQnKTsKICBhc3NlcnQuZGVlcEVxdWFsKHIuc3BhcnNlX3JldHVybiwgW10sICdpdCBzdGlsbCByZXBvcnRzIHRoZSBmaWxlIG1pc3Npbmc6ICcgKyBKU09OLnN0cmluZ2lmeShyLnNwYXJzZV9yZXR1cm4pKTsKICBhc3NlcnQuZXF1YWwoci5zcGFyc2VfYWZ0ZXIsIHRydWUsICd0aGUgZmlsZSBpcyBub3QgaW4gdGhlIHdvcmt0cmVlIGFmdGVyIHRoZSBjYWxsJyk7Cn0pOwoKY2hlY2soJ2Egbm9ybWFsIHdvcmt0cmVlIHRoYXQgZG9lcyBub3QgY2FycnkgdGhlIGZpbGUgaXMgbGVmdCBhbG9uZScsICgpID0+IHsKICBhc3NlcnQuZGVlcEVxdWFsKHIucGxhaW5fcmV0dXJuLCBbJy5naXRsZWFrcy50b21sJ10sICdpdCBhbnN3ZXJlZCAnICsgSlNPTi5zdHJpbmdpZnkoci5wbGFpbl9yZXR1cm4pKTsKICBhc3NlcnQuZXF1YWwoci5wbGFpbl9jcmVhdGVkLCBmYWxzZSwgJ2l0IGNyZWF0ZWQgYSBmaWxlIGluIGEgd29ya3RyZWUgdGhhdCB3YXMgbm90IHNwYXJzZScpOwp9KTsKCmNoZWNrKCdhIHdvcmt0cmVlIHRoYXQgYWxyZWFkeSBoYXMgaXQgaXMgdW50b3VjaGVkJywgKCkgPT4gewogIGFzc2VydC5kZWVwRXF1YWwoci5wcmVzZW50X3JldHVybiwgW10sICdpdCBhbnN3ZXJlZCAnICsgSlNPTi5zdHJpbmdpZnkoci5wcmVzZW50X3JldHVybikpOwp9KTsKCmNoZWNrKCd0aGUgcGFnZSBuYW1lcyBhIGJ1bmRsZSB0aGUgdHJlZSBkb2VzIG5vdCBjYXJyeSwgc28gdGhlIHByZWZsaWdodCByZWZ1c2VzJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmhhc19uYW1lZCwgdHJ1ZSwgJ3RoZSBsYW5kaW5nIHJlYWRzIG5vIGJ1bmRsZSBuYW1lcyBhdCBhbGwnKTsKICBhc3NlcnQuZGVlcEVxdWFsKHIubmFtZXMsIFsnYXBwLTkuYWJjZGVmMTIzNC5qcyddLCAnaXQgcmVhZCAnICsgSlNPTi5zdHJpbmdpZnkoci5uYW1lcykgKyAnIGZyb20gaW5kZXguaHRtbCBhbmQgdGhlIG1hbmlmZXN0Jyk7CiAgYXNzZXJ0LmVxdWFsKHIuYWJzZW50LmNvZGUsIDQsICdpdCBkaWQgbm90IHJlZnVzZTogJyArIEpTT04uc3RyaW5naWZ5KHIuYWJzZW50KSk7CiAgYXNzZXJ0Lm1hdGNoKHIuYWJzZW50LnRleHQsIC9hcHAtOVwuYWJjZGVmMTIzNFwuanMvLCAndGhlIHJlZnVzYWwgZG9lcyBub3QgbmFtZSB0aGUgYnVuZGxlOiAnICsgci5hYnNlbnQudGV4dC5zbGljZSgtMzAwKSk7Cn0pOwoKY2hlY2soJ2EgYnVuZGxlIHRoYXQgaXMgb25seSB1bmRlciBkaXN0IGlzIG5vdCB0aGUgYnVuZGxlIHRoZSBwYWdlIGFza3MgZm9yJywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLmRpc3Rfb25seS5jb2RlLCA0LCAnaXQgYWNjZXB0ZWQgYSBwYWdlIHdob3NlIGJ1bmRsZSBsaXZlcyBvbmx5IHVuZGVyIGRpc3QvOiAnICsgSlNPTi5zdHJpbmdpZnkoci5kaXN0X29ubHkpKTsKICBhc3NlcnQubWF0Y2goci5kaXN0X29ubHkudGV4dCwgL2FwcC05XC5hYmNkZWYxMjM0XC5qcy8sICd0aGUgcmVmdXNhbCBkb2VzIG5vdCBuYW1lIHRoZSBidW5kbGU6ICcgKyByLmRpc3Rfb25seS50ZXh0LnNsaWNlKC0zMDApKTsKfSk7CgpjaGVjaygndGhlIHBhZ2UgY2FycmllcyBpdHMgYnVuZGxlLCBzbyB0aGUgcHJlZmxpZ2h0IEFDQ0VQVFMnLCAoKSA9PiB7CiAgYXNzZXJ0LmVxdWFsKHIucHJlc2VudC5jb2RlLCAwLCAnaXQgcmVmdXNlZCBhIHRyZWUgdGhhdCBjYXJyaWVzIHdoYXQgdGhlIHBhZ2UgbmFtZXM6ICcgKyBKU09OLnN0cmluZ2lmeShyLnByZXNlbnQpLnNsaWNlKDAsIDQwMCkpOwp9KTsKCmNoZWNrKCdhIHBhZ2UgdGhhdCBuYW1lcyBubyBidW5kbGUgaXMgbm90IHJlZnVzZWQgZm9yIGl0JywgKCkgPT4gewogIGFzc2VydC5lcXVhbChyLnVubmFtZWQuY29kZSwgMCwgJ2l0IHJlZnVzZWQgYSBwYWdlIHdpdGggbm8gYnVuZGxlIG5hbWVzOiAnICsgSlNPTi5zdHJpbmdpZnkoci51bm5hbWVkKS5zbGljZSgwLCA0MDApKTsKfSk7CgpjaGVjaygndGhlIGNvbW1pdCBzaWRlOiBhIGNvbW1pdCB0aGF0IGRvZXMgbm90IGNhcnJ5IHRoZSBuYW1lIGlzIHJlcG9ydGVkLCBvbmUgdGhhdCBkb2VzIGlzIG5vdCcsICgpID0+IHsKICBhc3NlcnQuZGVlcEVxdWFsKHIubWlzc2luZ19jYXJyaWVkLCBbJ2FwcC05LmFiY2RlZjEyMzQuanMnXSwgJ2EgY29tbWl0IHdpdGhvdXQgdGhlIGJ1bmRsZSBhbnN3ZXJlZCAnICsgSlNPTi5zdHJpbmdpZnkoci5taXNzaW5nX2NhcnJpZWQpKTsKICBhc3NlcnQuZGVlcEVxdWFsKHIuY2FycmllZF9vaywgW10sICdhIGNvbW1pdCBjYXJyeWluZyB0aGUgYnVuZGxlIGFuc3dlcmVkICcgKyBKU09OLnN0cmluZ2lmeShyLmNhcnJpZWRfb2spKTsKfSk7CgppZiAoZmFpbGVkKSB7IGNvbnNvbGUubG9nKCdGQUlMRUQgJyArIGZhaWxlZCArICcgY2hlY2socyknKTsgcHJvY2Vzcy5leGl0KDEpOyB9Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14003-named-bundles.test.cjs') or '.', exist_ok=True)
io.open('tests/round14003-named-bundles.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
