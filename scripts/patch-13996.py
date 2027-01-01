# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "rounds/NUMBERS.md 0b99ea1ea56d9f410cab51878cbf84e7b153d11efd65814a5523a7cd4605f3e5"
HUNKS_0 = "rounds/NUMBERS.md 1 714"
WHOLEFILE_1 = "scripts/land.py 928a6acd9d09b5cb5f56cf36631686ad2b28feb46bdba79bbe42d0971c128e13 da6d635e3782ef2f062a3213e0004c59e859957f1e760235571a9e57943eb247"
HUNKS_1 = "scripts/land.py 4 5226"
WHOLEFILE_2 = "tests/round13996-node-path.test.cjs absent 6006628b95072de6677027669b53021938ca79eea23a1d71d465429ebe6d27cd"
HUNK_0 = r"""
diff --git a/rounds/NUMBERS.md b/rounds/NUMBERS.md
index 0fc42a09..f9998e39 100644
--- a/rounds/NUMBERS.md
+++ b/rounds/NUMBERS.md
@@ -2298,3 +2298,4 @@ deliberately with `--break-claim N --why`, never swept away by a machine.
 | 13980 | w19 | 2026-12-24 | Round 13980: the Copy matches chip is offered only when the search matched something |
 | 13986 | w12 | 2026-12-24 | Round 13986 (w12): a rename is one playlist, and a deleted row stays deleted |
 | 13989 | w14 | 2026-12-24 | Round 13989 (w14): the finder guard stops waiting for a What's new entry the app never makes |
+| 13996 | w4 | 2026-12-24 | Round 13996 (w4): the child env carries every module directory, and a failed load keeps its whole output |
"""
HUNK_1 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 18a8d38f..0ed73de5 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -8554,6 +8554,22 @@ def unchanged_sentence(path, base):
             'only the files that still differ.' % (path, (base or '')[:8]))
 
 
+def keep_child_output(text, label='child'):
+    """Write a child process's whole output to a file and return the path, for a refusal that used to carry only its last line.
+
+    Round 13996 (w4), from w16: "Node.js v22.24.0" is the bottom of a crash dump, and the line that says why is above it. A
+    refusal that names a file is one a lane can read; one that carries a tail is one a lane guesses at.
+    """
+    try:
+        import tempfile
+        fh = tempfile.NamedTemporaryFile('w', prefix='land-%s-' % label, suffix='.txt', delete=False, encoding='utf-8')
+        fh.write(text or '')
+        fh.close()
+        return fh.name
+    except Exception:
+        return ''
+
+
 def test_failed_sentence(test, code, where=''):
     """The line a lane reads when its own test fails, with the test's name in it.
 
@@ -10326,17 +10342,27 @@ def main():
     # the only way through was to set VP_NODE_PATH by hand. Resolve it whenever it exists, not only when playwright is
     # about to run.
     acorn = module_dir('acorn')
-    if acorn and os.path.realpath(acorn) != os.path.realpath(os.path.join(root, 'node_modules')):
-        env['NODE_PATH'] = acorn
-        print('land: NODE_PATH=%s (the static checks need acorn, and the repo has no devDependencies installed)' % acorn)
     if with_load or args.test:
         pw = module_dir('playwright')
         if not pw:
             stop(2, 'playwright is not loadable, so the page-load guard and the --test files cannot run. Looked in: '
                     '%s. Set VP_NODE_PATH to a node_modules directory that contains it.' % ', '.join(dict.fromkeys(want)))
-        if os.path.realpath(pw) != os.path.realpath(os.path.join(root, 'node_modules')):
-            env['NODE_PATH'] = ':'.join(dict.fromkeys([pw] + ([acorn] if acorn and acorn != pw else [])))
-            print('land: NODE_PATH=%s (playwright is not in the repo; found there)' % env['NODE_PATH'])
+
+
+    # Round 13996 (w4), from w16's two refusals: the landing resolved acorn for its own static checks and playwright for the load,
+    # and then exported ONE of them as NODE_PATH - so a child that needed the other could not resolve it, and the landing refused with
+    # the last line of a crash dump. NODE_PATH_CARRIES_EVERY_DIR. What a child gets now is every directory the landing resolved, plus
+    # the repo's own and whatever the box keeps for the test tools, so a lane does not have to know where its box put a module.
+    _dirs = [os.path.join(root, 'node_modules')]
+    for _d in (os.environ.get('VP_NODE_PATH'), acorn, pw if (with_load or args.test) else None,
+               '/tmp/vp-test-tools/node_modules'):
+        if _d and os.path.isdir(_d):
+            _dirs.append(_d)
+    _dirs += [d for d in os.environ.get('NODE_PATH', '').split(':') if d and os.path.isdir(d)]
+    _node_path = ':'.join(dict.fromkeys(os.path.realpath(d) for d in _dirs))
+    if _node_path:
+        env['NODE_PATH'] = _node_path
+        print('land: NODE_PATH=%s (every directory this landing resolved, so a child that needs one of them has it)' % _node_path)
 
     # 1. The gate. Its verdict is the condition for everything after it. Round 8578: it gates a tree it is handed, and it says
     # which tree, because a tree produced later inside the lock has to be gated again before it is committed.
@@ -10384,8 +10410,9 @@ def main():
             smoke_line = ((smoke.stdout + smoke.stderr).strip().splitlines() or ['SMOKE-FAIL no output'])[-1]
             print('land: ' + smoke_line)
             if smoke.returncode != 0:
+                _kept = keep_child_output(smoke.stdout + smoke.stderr, 'load')
                 stop(5, 'the tree does not load cleanly, so no gate report was written and nothing will be committed. '
-                        + smoke_line)
+                        + smoke_line + ((' The load guard\'s whole output is in %s.' % _kept) if _kept else ''))
             digest = tree_hash(root)
             with open(args.gate_report, 'w', encoding='utf8') as fh:
                 json.dump({'base': args.base, 'tree_hash': digest, 'gate': gate,
@@ -10548,7 +10575,9 @@ def main():
         smoke_line = ((smoke.stdout + smoke.stderr).strip().splitlines() or ['SMOKE-FAIL no output'])[-1]
         print('land: ' + smoke_line)
         if smoke.returncode != 0:
-            stop(5, 'the tree does not load cleanly, so nothing was committed and no test was run. ' + smoke_line)
+            _kept = keep_child_output(smoke.stdout + smoke.stderr, 'load')
+            stop(5, 'the tree does not load cleanly, so nothing was committed and no test was run. ' + smoke_line
+                 + ((' The load guard\'s whole output is in %s.' % _kept) if _kept else ''))
 
     # 1b. The round's own test, before anything is committed. Worker 4 ran it by hand through its ship.sh and that was
     # the only thing its ship.sh did that this script did not; a manual step is a step that gets skipped at 3am.
'''
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDIwCi8vIFJvdW5kIDEzOTk2ICh3NCksIHRvb2xpbmc6IHRoZSBjaGlsZCBlbnYgY2FycmllcyBldmVyeSBtb2R1bGUgZGlyZWN0b3J5LCBhbmQgYSBmYWlsZWQgbG9hZCBrZWVwcyBpdHMgd2hvbGUgb3V0cHV0LgovLwovLyB3MTYncyBsYW5kaW5nIHJlZnVzZWQgdHdpY2Ugd2l0aCAidGhlIHRyZWUgZG9lcyBub3QgbG9hZCBjbGVhbmx5IC4uLiBOb2RlLmpzIHYyMi4yNC4wIiAtIHRoZSBib3R0b20gb2YgYSBjcmFzaCBkdW1wLCB3aGlsZSB0aGUgcmVhc29uCi8vIChzbW9rZS1sb2FkLmNqcyBjb3VsZCBub3QgcmVzb2x2ZSBwbGF5d3JpZ2h0LCB3aGljaCB0aGlzIGJveCBrZWVwcyBhdCAvdG1wL3ZwLXRlc3QtdG9vbHMvbm9kZV9tb2R1bGVzKSB3YXMgYWJvdmUgaXQuIFRoZSBsYW5kaW5nCi8vIGV4cG9ydGVkIE9ORSBkaXJlY3RvcnkgYXMgTk9ERV9QQVRILCBzbyB0aGUgY2hpbGQgdGhhdCBuZWVkZWQgYW5vdGhlciBjb3VsZCBub3QgcmVzb2x2ZSBpdC4gVGhpcyBkcml2ZXMga2VlcF9jaGlsZF9vdXRwdXQgZm9yIHJlYWwKLy8gYW5kIGFza3MgdGhlIHNvdXJjZSB3aGV0aGVyIGJvdGggbG9hZCByZWZ1c2FscyBuYW1lIHRoZSBmaWxlIHRoZXkga2VwdCwgYW5kIHdoZXRoZXIgb25lIE5PREVfUEFUSCBpcyBidWlsdCBmcm9tIGV2ZXJ5IGRpcmVjdG9yeS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgc3Bhd25TeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLnJlc29sdmUocHJvY2Vzcy5hcmd2WzJdIHx8IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKY29uc3QgTEFORCA9IHBhdGguam9pbihST09ULCAnc2NyaXB0cycsICdsYW5kLnB5Jyk7Cgpjb25zdCBEUklWRVIgPSBTdHJpbmcucmF3YAppbXBvcnQgaW1wb3J0bGliLnV0aWwsIGpzb24sIG9zLCBzeXMKCnNwZWMgPSBpbXBvcnRsaWIudXRpbC5zcGVjX2Zyb21fZmlsZV9sb2NhdGlvbignbGFuZCcsIHN5cy5hcmd2WzFdKQpsYW5kID0gaW1wb3J0bGliLnV0aWwubW9kdWxlX2Zyb21fc3BlYyhzcGVjKQpzcGVjLmxvYWRlci5leGVjX21vZHVsZShsYW5kKQoKb3V0ID0geydoYXNfaGVscGVyJzogaGFzYXR0cihsYW5kLCAna2VlcF9jaGlsZF9vdXRwdXQnKX0KdGV4dCA9ICdTTU9LRS1GQUlMIHRoZSB0cmVlIGRvZXMgbm90IGxvYWQgY2xlYW5seVxuJyArICdhdCBPYmplY3QuPGFub255bW91cz4gKC94L3kuY2pzOjE6MSlcbicgKiA1ICsgJ05vZGUuanMgdjIyLjI0LjBcbicKaWYgb3V0WydoYXNfaGVscGVyJ106CiAgICBwID0gbGFuZC5rZWVwX2NoaWxkX291dHB1dCh0ZXh0LCAnbG9hZCcpCiAgICBvdXRbJ3BhdGgnXSA9IHAKICAgIG91dFsnZXhpc3RzJ10gPSBib29sKHApIGFuZCBvcy5wYXRoLmV4aXN0cyhwKQogICAgb3V0Wyd3aG9sZSddID0gb3BlbihwLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkgaWYgb3V0WydleGlzdHMnXSBlbHNlICcnCiAgICBvdXRbJ2VtcHR5J10gPSBsYW5kLmtlZXBfY2hpbGRfb3V0cHV0KCcnLCAnbG9hZCcpCnByaW50KGpzb24uZHVtcHMob3V0KSkKYDsKCmNvbnN0IHJ1biA9IHNwYXduU3luYygncHl0aG9uMycsIFsnLUInLCAnLWMnLCBEUklWRVIsIExBTkRdLCB7IGN3ZDogUk9PVCwgZW5jb2Rpbmc6ICd1dGY4JywgdGltZW91dDogNjAwMDAgfSk7CmlmIChydW4uc3RhdHVzICE9PSAwKSB7CiAgY29uc29sZS5sb2coJ0ZBSUwgdGhlIGhlbHBlciBjb3VsZCBub3QgYmUgZHJpdmVuIDo6ICcgKyAoKHJ1bi5zdGRlcnIgfHwgJycpICsgKHJ1bi5zdGRvdXQgfHwgJycpKS5zcGxpdCgnXG4nKS5maWx0ZXIoQm9vbGVhbikuc2xpY2UoLTMpLmpvaW4oJyB8ICcpKTsKICBwcm9jZXNzLmV4aXQoMSk7Cn0KY29uc3QgciA9IEpTT04ucGFyc2UocnVuLnN0ZG91dC50cmltKCkuc3BsaXQoJ1xuJykucG9wKCkpOwpjb25zdCBzcmMgPSBmcy5yZWFkRmlsZVN5bmMoTEFORCwgJ3V0ZjgnKTsKbGV0IGZhaWxlZCA9IDA7CmNvbnN0IGNoZWNrID0gKG5hbWUsIGZuKSA9PiB7IHRyeSB7IGZuKCk7IGNvbnNvbGUubG9nKCdQQVNTICcgKyBuYW1lKTsgfSBjYXRjaCAoZSkgeyBmYWlsZWQrKzsgY29uc29sZS5sb2coJ0ZBSUwgJyArIG5hbWUgKyAnIDo6ICcgKyBlLm1lc3NhZ2UpOyB9IH07CgpjaGVjaygnYSBjaGlsZFwncyB3aG9sZSBvdXRwdXQgY2FuIGJlIGtlcHQgaW4gYSBmaWxlIGEgbGFuZSBjYW4gcmVhZCcsICgpID0+IHsKICBhc3NlcnQuZXF1YWwoci5oYXNfaGVscGVyLCB0cnVlLCAndGhlIGxhbmRpbmcgaGFzIG5vIGtlZXBfY2hpbGRfb3V0cHV0LCBzbyBhIHJlZnVzYWwgc3RpbGwgY2FycmllcyBvbmx5IGEgdGFpbCcpOwogIGFzc2VydC5vayhyLmV4aXN0cywgJ2l0IHJldHVybmVkIG5vIGZpbGU6ICcgKyBKU09OLnN0cmluZ2lmeShyLnBhdGgpKTsKICBhc3NlcnQubWF0Y2goU3RyaW5nKHIud2hvbGUpLCAvU01PS0UtRkFJTC8sICd0aGUgZmlsZSBkb2VzIG5vdCBjYXJyeSB0aGUgZmlyc3QgbGluZScpOwogIGFzc2VydC5tYXRjaChTdHJpbmcoci53aG9sZSksIC9Ob2RlXC5qcyB2MjJcLjI0XC4wLywgJ3RoZSBmaWxlIGRvZXMgbm90IGNhcnJ5IHRoZSBsYXN0IGxpbmUnKTsKfSk7CgpjaGVjaygnYm90aCBsb2FkIHJlZnVzYWxzIG5hbWUgdGhlIGZpbGUgdGhleSBrZXB0JywgKCkgPT4gewogIGNvbnN0IG4gPSAoc3JjLm1hdGNoKC9rZWVwX2NoaWxkX291dHB1dFwoc21va2VcLnN0ZG91dCBcKyBzbW9rZVwuc3RkZXJyL2cpIHx8IFtdKS5sZW5ndGg7CiAgYXNzZXJ0LmVxdWFsKG4sIDIsICdvbmx5ICcgKyBuICsgJyBvZiB0aGUgdHdvIGxvYWQgcmVmdXNhbHMga2VlcHMgdGhlIG91dHB1dCcpOwogIGFzc2VydC5tYXRjaChzcmMsIC93aG9sZSBvdXRwdXQgaXMgaW4gJXMvLCAndGhlIHJlZnVzYWwgZG9lcyBub3QgbmFtZSB0aGUgZmlsZScpOwp9KTsKCmNoZWNrKCdvbmUgTk9ERV9QQVRIIGlzIGJ1aWx0IGZyb20gZXZlcnkgZGlyZWN0b3J5IHRoZSBsYW5kaW5nIHJlc29sdmVkJywgKCkgPT4gewogIGFzc2VydC5tYXRjaChzcmMsIC9OT0RFX1BBVEhfQ0FSUklFU19FVkVSWV9ESVIvLCAndGhlIHNpbmdsZSBOT0RFX1BBVEggaXMgbm90IHRoZXJlJyk7CiAgYXNzZXJ0Lm9rKCEvZW52XFsnTk9ERV9QQVRIJ1xdID0gYWNvcm5cYi8udGVzdChzcmMpLCAnYSBzaW5nbGUgZGlyZWN0b3J5IGlzIHN0aWxsIGV4cG9ydGVkIGZvciBhY29ybicpOwogIGFzc2VydC5vayghL2VudlxbJ05PREVfUEFUSCdcXSA9ICc6Jy5qb2luXChkaWN0XC5mcm9ta2V5c1woXFtwd1xdLy50ZXN0KHNyYyksICdhIHNpbmdsZSBkaXJlY3RvcnkgaXMgc3RpbGwgZXhwb3J0ZWQgZm9yIHBsYXl3cmlnaHQnKTsKICBhc3NlcnQubWF0Y2goc3JjLCAvXC90bXBcL3ZwLXRlc3QtdG9vbHNcL25vZGVfbW9kdWxlcy8sICd0aGUgdGVzdC10b29scyBkaXJlY3RvcnkgdGhlIGJveCBrZWVwcyBpcyBub3QgaW4gdGhlIGxpc3QnKTsKfSk7CgppZiAoZmFpbGVkKSB7IGNvbnNvbGUubG9nKCdGQUlMRUQgJyArIGZhaWxlZCArICcgY2hlY2socyknKTsgcHJvY2Vzcy5leGl0KDEpOyB9Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13996-node-path.test.cjs') or '.', exist_ok=True)
io.open('tests/round13996-node-path.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
REMOVED = r"""
                        + smoke_line)
            env['NODE_PATH'] = ':'.join(dict.fromkeys([pw] + ([acorn] if acorn and acorn != pw else [])))
            print('land: NODE_PATH=%s (playwright is not in the repo; found there)' % env['NODE_PATH'])
            stop(5, 'the tree does not load cleanly, so nothing was committed and no test was run. ' + smoke_line)
        env['NODE_PATH'] = acorn
        if os.path.realpath(pw) != os.path.realpath(os.path.join(root, 'node_modules')):
        print('land: NODE_PATH=%s (the static checks need acorn, and the repo has no devDependencies installed)' % acorn)
    if acorn and os.path.realpath(acorn) != os.path.realpath(os.path.join(root, 'node_modules')):
"""
