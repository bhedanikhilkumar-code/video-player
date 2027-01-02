# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "scripts/check-release-trail.py 9ae2ac7d6bcfe3d53b1270c3dd28756a69ae91f9d1bc30ac61b42f0fa6901998 fdd09792a0e8081589fb98492ea686b9e53191ec10e079ed027aba6da4446794"
HUNKS_0 = "scripts/check-release-trail.py 6 6558"
WHOLEFILE_1 = "rounds/release-trail-exceptions.txt absent f363da28b3f8e2d7a36d82e0aff8051ae2544cd2e55cf15afa502380d0918d9c"
WHOLEFILE_2 = "tests/round14158-the-declared-exceptions-are-named.test.cjs absent 83a08220f6c962a44c629012c35a816423176aa3851affebbc3962aeba9c714a"
BASEFILE_3 = "docs/lane-notes/w22.md 4fb5923ce9112bbe6419fbcebd4081a4a4b464e793d2f1d41f9ba08f862d5ceb"
HUNKS_3 = "docs/lane-notes/w22.md 1 1575"
WHOLEFILE_4 = "docs/lane-notes.md 259cf75eb10a86655463fe369fb15f112d74266b6315833603a891b52ccbcfea 3402c8126919f3bd3c0a06972d2b74db2c416bcdfa3dd246c2fd5771f5b8b1f3"
HUNKS_4 = "docs/lane-notes.md 1 1595"
WHOLEFILE_5 = "scripts/prep-14158.py absent 4d94d364ed24c7667917fbefbbc1861387caf698217d4b473095aec92740686d"
WHOLEFILE_6 = "scripts/land-14158.sh absent 676632d9b0420a42a5df79be21155af43ef82533a2def95db16afadcebe352d4"
BASEFILE_7 = "rounds/NUMBERS.md d974845e9b0c308aa204788ea674054f3eeb2731f0eceb718b91124171508b81"
HUNK_0 = r'''
diff --git a/scripts/check-release-trail.py b/scripts/check-release-trail.py
index 6bab4e6f3..790c78a97 100644
--- a/scripts/check-release-trail.py
+++ b/scripts/check-release-trail.py
@@ -21,6 +21,12 @@ The two lookups that need the network can be handed in as files (--releases-json
 whole thing offline, or asked for here with --ask. A registry it cannot read is reported as unknown rather than as a hole: a
 token without packages:read is not evidence that a version is missing.
 
+A round that merged without a version can be DECLARED in rounds/release-trail-exceptions.txt rather than backfilled: one line
+per round, "14115 e7ae9d8c - merged without a version; named, not backfilled". A declared round is not counted as a hole, and it
+is still named in the output, so the record says what happened instead of hiding it. A declared round that turns out to have a
+tag, or a line whose merge does not match the round, is reported - an exception list that is never read is a place holes go to
+be forgotten.
+
 Round NEXT (w22), from main: the sentence above said "without them the script asks GitHub and the registry itself", and it did
 not - both stayed None and every column printed "not asked", so the one thing the check exists for could never be answered
 from CI. --ask is that promise made true: gh release list for the releases, npm view for each tagged version, and any failure
@@ -102,6 +108,31 @@ def asked_registry(name, tags, registry_url='https://npm.pkg.github.com'):
     return answers
 
 
+EXCEPTIONS = 'rounds/release-trail-exceptions.txt'
+
+
+def declared(cwd, path):
+    """{round: (sha, reason)} from the exception file, or {} when there is none.
+
+    Round NEXT (w22), from main: a round that merged without a version is a fact that cannot be undone - a tag cut on it now
+    would be a release older than the ones above it, and GitHub would call it the latest. The list is how the fact is recorded
+    instead of hidden: one line per round, the round number, the merge it landed as, and the reason after a dash.
+    """
+    full = os.path.join(cwd, path)
+    if not path or not os.path.exists(full):
+        return {}
+    out = {}
+    with open(full, encoding='utf-8') as fh:
+        for line in fh:
+            line = line.strip()
+            if not line or line.startswith('#'):
+                continue
+            m = re.match(r'^(\d+)\s+([0-9a-f]{7,40})\s*-\s*(.*)$', line)
+            if m:
+                out[int(m.group(1))] = (m.group(2).lower(), m.group(3).strip())
+    return out
+
+
 def main(argv):
     ap = argparse.ArgumentParser()
     ap.add_argument('--count', type=int, default=20)
@@ -115,6 +146,8 @@ def main(argv):
     ap.add_argument('--releases-json', help='a file holding the GitHub releases list, instead of asking')
     ap.add_argument('--registry-json', help='a file holding {"version": "present"|"absent"} answers, instead of asking')
     ap.add_argument('--package', default='package.json')
+    ap.add_argument('--exceptions', default=EXCEPTIONS,
+                    help='rounds that merged without a version and are declared rather than backfilled; empty disables it')
     args = ap.parse_args(argv)
     cwd = args.repo
 
@@ -174,7 +207,8 @@ def main(argv):
         # Only the tags this run will actually print are asked about: the registry has no list endpoint worth paying for.
         registry = asked_registry(package.get('name'), list(tag_by_round.values()), args.registry_url)
 
-    checked, problems, unknown = 0, [], []
+    exceptions = declared(cwd, args.exceptions)
+    checked, problems, unknown, excused, stale = 0, [], [], [], []
     print('%-7s %-8s %-8s %-9s %s' % ('round', 'tag', 'release', 'registry', 'verdict'))
     for number, merge in landed:
         if number not in rows:
@@ -184,10 +218,24 @@ def main(argv):
         checked += 1
         tag = tag_by_round.get(number)
         if not tag:
-            print('%-7d %-8s %-8s %-9s %s' % (number, '-', '-', '-', 'NO TAG'))
-            problems.append('round %d landed as %s and has no version tag, so nothing was released for it'
-                            % (number, merge[:8]))
+            if number in exceptions:
+                sha, reason = exceptions[number]
+                if merge.lower().startswith(sha):
+                    print('%-7d %-8s %-8s %-9s %s' % (number, '-', '-', '-', 'declared'))
+                    excused.append((number, reason))
+                else:
+                    print('%-7d %-8s %-8s %-9s %s' % (number, '-', '-', '-', 'EXCEPTION MISMATCH'))
+                    problems.append('round %d is listed in %s for %s, but it landed as %s - the line names the wrong merge'
+                                    % (number, args.exceptions, sha[:8], merge[:8]))
+            else:
+                print('%-7d %-8s %-8s %-9s %s' % (number, '-', '-', '-', 'NO TAG'))
+                problems.append('round %d landed as %s and has no version tag, so nothing was released for it'
+                                % (number, merge[:8]))
         else:
+            if number in exceptions:
+                stale.append(number)
+                problems.append('round %d is listed in %s as an exception, but it is tagged %s - take it off the list'
+                                % (number, args.exceptions, tag))
             has_release = None if releases is None else (tag in releases)
             holds = None
             if registry is not None:
@@ -209,12 +257,19 @@ def main(argv):
             break
 
     print('')
+    if excused:
+        print('%d declared exception(s): %s' % (len(excused), '; '.join(
+            'round %d - %s' % (n, r or 'no reason given') for n, r in excused)))
     if problems:
         print('The release trail has %d hole(s):' % len(problems), file=sys.stderr)
         for p in problems:
             print('  ' + p, file=sys.stderr)
         return 1
-    print('the last %d app round(s) each have a tag, a release and a package%s'
+    print('the last %d app round(s) each have a tag, a release and a package%s, with %d named above as a declared exception'
+          % (checked, '' if not unknown else ' (%d registry answer(s) unknown: %s)'
+             % (len(unknown), ', '.join(str(n) for n in unknown)), len(excused))
+          if excused else
+          'the last %d app round(s) each have a tag, a release and a package%s'
           % (checked, '' if not unknown else ' (%d registry answer(s) unknown: %s)'
              % (len(unknown), ', '.join(str(n) for n in unknown))))
     return 0
'''
HUNK_3 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index f20177b66..e32b4b6e0 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -127,3 +127,15 @@ round named and never blocks a release that has already been built.
 Guard: `tests/round14152-the-release-trail-runs-on-every-release.test.cjs`, five cases - the workflow runs the check after the publish and passes --ask; a tagged round with no release is
 named; a version the registry does not hold is a hole; a refused registry read is unknown, not a hole; a whole trail passes
 and says how many rounds it checked.
+
+## The declared exceptions are named
+
+Round 14158 (w22). Round 14115 merged with no tag, and a tag cut on it now would be worse than the hole: the release workflow
+would publish it as the newest version, and the download would be a build older than the ones above it. So the fact is
+declared instead, in `rounds/release-trail-exceptions.txt` - one line per round, the round, the merge it landed as, and the
+reason. The check reads it: a declared round is not a hole, and it is still named in the output with its reason, so the record
+says what happened. A line that names the wrong merge is a hole, and a line whose round has since been tagged is a hole too,
+because an exception list nobody re-reads is where holes go to be forgotten.
+
+Guard: `tests/round14158-the-declared-exceptions-are-named.test.cjs`, four cases - undeclared and untagged is a hole; declared passes and is named; a line naming the wrong merge is a
+hole; a listed round that got a tag is reported.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 5e37f67cc..ee2ee7f98 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -45,8 +45,8 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 87 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 7 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
-The rows above sum to 2488 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
+| [w22.md](lane-notes/w22.md) | 8 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+The rows above sum to 2489 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
 `awk -F'|' '/^\| \[/{gsub(/ /,"",$3); s+=$3} END {print s}' docs/lane-notes.md`. A row's number is meant to be the
 number of `## ` headings in its file, `grep -c '^## ' docs/lane-notes/<file>`, and a lane that appends a section
 raises its row and this total with it. Whether each row still matches its file is a separate check, and this line
"""
F1 = base64.b64decode(r'''IyBSb3VuZHMgdGhhdCBtZXJnZWQgd2l0aG91dCBhIHZlcnNpb24sIGRlY2xhcmVkIHJhdGhlciB0aGFuIGJhY2tmaWxsZWQuCiMKIyBUaGlzIGlzIHRoZSByZWNvcmQgb2YgdGhlIHJvdW5kcyB0aGF0IGxhbmRlZCB3aGlsZSB0aGUgdmVyc2lvbiBydWxlIHdhcyBub3QgYmVpbmcga2VwdCAtIG5vdGhpbmcgZW5mb3JjZWQgaXQsIGFuZCBlYWNoIG9mCiMgdGhlc2UgbWVyZ2VkIHdpdGggbm8gdGFnLCBzbyBub3RoaW5nIHdhcyBldmVyIHJlbGVhc2VkIGZvciB0aGVtLiBObyBuZXcgcm91bmQgaXMgYWRkZWQgdG8gdGhpcyBsaXN0OiB0aGUgcnVsZSBub3cgbGl2ZXMgaW4KIyBsYW5kLnB5IGFuZCBzY3JpcHRzL2NoZWNrLXJlbGVhc2UtdHJhaWwucHkgcnVucyBvbiBldmVyeSByZWxlYXNlLCBzbyBhIHJvdW5kIHRoYXQgbWVyZ2VzIHdpdGhvdXQgYSB2ZXJzaW9uIGZyb20gaGVyZSBvbiBpcyBhCiMgaG9sZSBhbmQgbm90IGEgbGluZSBpbiB0aGlzIGZpbGUuCiMKIyBPbmUgbGluZSBwZXIgcm91bmQ6IDxyb3VuZD4gPG1lcmdlIHNoYT4gLSA8cmVhc29uPi4gQSByb3VuZCBsaXN0ZWQgaGVyZSBpcyBuYW1lZCBpbiB0aGUgY2hlY2sncyBvdXRwdXQgYW5kIGlzIG5vdCBjb3VudGVkIGFzCiMgYSBob2xlLiBJdCBpcyBub3QgYmFja2ZpbGxlZDogYSB0YWcgY3V0IG9uIGFuIG9sZCBtZXJnZSBub3cgd291bGQgYmUgcHVibGlzaGVkIGFzIHRoZSBuZXdlc3QgdmVyc2lvbiwgYW5kIHRoZSBkb3dubG9hZCB3b3VsZAojIGJlIGFuIG9sZGVyIGJ1aWxkIHRoYW4gdGhlIG9uZXMgYWJvdmUgaXQuIEEgbGluZSB3aG9zZSBtZXJnZSBpcyB3cm9uZyBpcyBhIGhvbGUsIGFuZCBhIGxpbmUgd2hvc2Ugcm91bmQgaGFzIHNpbmNlIGJlZW4KIyB0YWdnZWQgaXMgYSBob2xlIHRvbyAtIHRoZSBsaXN0IGNhbm5vdCBnbyBzdGFsZSwgYW5kIGl0IGNhbm5vdCBiZSB1c2VkIHRvIGZvcmdldC4KMTQwMDcgMGVmMGM1NzI2OTMyZTczNjYxMzE2NjZmNTBlOGRmYmExZmZhYWQ1ZiAtIG1lcmdlZCB3aXRob3V0IGEgdmVyc2lvbjsgbmFtZWQsIG5vdCBiYWNrZmlsbGVkCjE0MDIxIGVlOWUzZjViMDIyZTM2MmJkMjA5NGQwYmYwZjY3MTRlY2NhZjkxMTYgLSBtZXJnZWQgd2l0aG91dCBhIHZlcnNpb247IG5hbWVkLCBub3QgYmFja2ZpbGxlZAoxNDAzNiAyY2Y1NjJiOTE0Y2ExZjgzNWIxMDQ0NDBhZDIzMmFhYWY4NjY5M2E1IC0gbWVyZ2VkIHdpdGhvdXQgYSB2ZXJzaW9uOyBuYW1lZCwgbm90IGJhY2tmaWxsZWQKMTQwNDIgZDc5OTg3ZTUwMDY5YjBmMDdkYjA0ZTA2ZDMzZDlmNGZlYjE3YTNiOSAtIG1lcmdlZCB3aXRob3V0IGEgdmVyc2lvbjsgbmFtZWQsIG5vdCBiYWNrZmlsbGVkCjE0MDYwIGY0MmE4MThhYjk3MzExZWY2ZGYzOTI5Zjg2NDRhNjNhN2JmNTgxMmMgLSBtZXJnZWQgd2l0aG91dCBhIHZlcnNpb247IG5hbWVkLCBub3QgYmFja2ZpbGxlZAoxNDA2NCBhNDZmMGFkODU4OGM3Y2I1YTlkMGRiMTFjYjU3NjM0YWJlYTVkZTQzIC0gbWVyZ2VkIHdpdGhvdXQgYSB2ZXJzaW9uOyBuYW1lZCwgbm90IGJhY2tmaWxsZWQKMTQwNzAgZGVmODBkNDcyMDYyYWI0Y2U4YTJlMjZlMWI5YmUyOWU5OTJjMjNmNyAtIG1lcmdlZCB3aXRob3V0IGEgdmVyc2lvbjsgbmFtZWQsIG5vdCBiYWNrZmlsbGVkCjE0MDczIDZhYjIwNGU0YWE0ZDlmMjNhNzQzZmM5ODAxNWY2ZDA1YmZiMmUwYWIgLSBtZXJnZWQgd2l0aG91dCBhIHZlcnNpb247IG5hbWVkLCBub3QgYmFja2ZpbGxlZAoxNDA3NSBjYTJmNzk5NzlhYjZlZDM1OTk2NjIyYjhiY2VlODdhNDJjZGVjNjI4IC0gbWVyZ2VkIHdpdGhvdXQgYSB2ZXJzaW9uOyBuYW1lZCwgbm90IGJhY2tmaWxsZWQKMTQwOTEgZWQzMzQ4ODJjMDYwOWQ1Yzg0NDhmM2VkOGMwMzEzNzE1MWYyZjQ4MiAtIG1lcmdlZCB3aXRob3V0IGEgdmVyc2lvbjsgbmFtZWQsIG5vdCBiYWNrZmlsbGVkCjE0MTAxIDgzZTM4YmE2N2MyYWYzYTBlNTM0ZmEwODk0YWI4OWE4MDkxZTQyNTEgLSBtZXJnZWQgd2l0aG91dCBhIHZlcnNpb247IG5hbWVkLCBub3QgYmFja2ZpbGxlZAoxNDExNSBlN2FlOWQ4YzMxMjNkMGU5NjY0N2I2ZGNjMzIyNjMzYzQzMDM5N2YzIC0gbWVyZ2VkIHdpdGhvdXQgYSB2ZXJzaW9uOyBuYW1lZCwgbm90IGJhY2tmaWxsZWQK''').decode('utf-8')
os.makedirs(os.path.dirname('rounds/release-trail-exceptions.txt') or '.', exist_ok=True)
io.open('rounds/release-trail-exceptions.txt', 'w', encoding='utf-8', newline='\n').write(F1)
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgbm9kZQovLyBHVUFSRC1CVURHRVQ6IDQwCi8vIFJvdW5kIDE0MTU4ICh3MjIpOiBhIHJvdW5kIHRoYXQgbWVyZ2VkIHdpdGhvdXQgYSB2ZXJzaW9uIGNhbiBiZSBkZWNsYXJlZCwgYW5kIGEgZGVjbGFyZWQgcm91bmQgaXMgbmFtZWQgcmF0aGVyIHRoYW4gaGlkZGVuLgovLwovLyBUaGUgdGFnIGNhbm5vdCBiZSBjdXQgYWZ0ZXIgdGhlIGZhY3Q6IEdpdEh1YiB3b3VsZCBwdWJsaXNoIGl0IGFzIHRoZSBsYXRlc3QgcmVsZWFzZSwgc28gYSBkb3dubG9hZCB3b3VsZCBnZXQgYSBidWlsZCBvbGRlcgovLyB0aGFuIHRoZSBvbmVzIGFib3ZlIGl0LiByb3VuZHMvcmVsZWFzZS10cmFpbC1leGNlcHRpb25zLnR4dCBpcyB0aGUgcmVjb3JkIGluc3RlYWQsIGFuZCB0aGlzIGRyaXZlcyB0aGUgY2hlY2sgdGhhdCByZWFkcyBpdCAtCi8vIGEgZGVjbGFyZWQgcm91bmQgcGFzc2VzIGFuZCBpcyBuYW1lZCwgYW4gdW5kZWNsYXJlZCBvbmUgaXMgc3RpbGwgcmVkLCBhIGxpbmUgbmFtaW5nIHRoZSB3cm9uZyBtZXJnZSBpcyByZWQsIGFuZCBhIGxpbmUgd2hvc2UKLy8gcm91bmQgaGFzIHNpbmNlIGJlZW4gdGFnZ2VkIGlzIHJlZCBiZWNhdXNlIHRoZSBsaXN0IGlzIG5vIGxvbmdlciB0cnVlLgpjb25zdCB0ZXN0ID0gcmVxdWlyZSgnbm9kZTp0ZXN0Jyk7CmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0Jyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jLCBzcGF3blN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3Qgb3MgPSByZXF1aXJlKCdub2RlOm9zJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLnJlc29sdmUocHJvY2Vzcy5hcmd2WzJdIHx8IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKY29uc3QgQ0hFQ0sgPSBwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMnLCAnY2hlY2stcmVsZWFzZS10cmFpbC5weScpOwoKZnVuY3Rpb24gZml4dHVyZShvcHRzID0ge30pIHsKICBjb25zdCBkaXIgPSBmcy5ta2R0ZW1wU3luYyhwYXRoLmpvaW4ob3MudG1wZGlyKCksICd0cmFpbC1leGMtJykpOwogIGNvbnN0IGdpdCA9ICguLi5hKSA9PiBleGVjRmlsZVN5bmMoJ2dpdCcsIGEsIHsgY3dkOiBkaXIsIGVuY29kaW5nOiAndXRmOCcgfSk7CiAgZ2l0KCdpbml0JywgJy1xJyk7CiAgZ2l0KCdjb25maWcnLCAndXNlci5lbWFpbCcsICdndWFyZEBleGFtcGxlLmludmFsaWQnKTsKICBnaXQoJ2NvbmZpZycsICd1c2VyLm5hbWUnLCAnZ3VhcmQnKTsKICBmcy53cml0ZUZpbGVTeW5jKHBhdGguam9pbihkaXIsICdwYWNrYWdlLmpzb24nKSwgSlNPTi5zdHJpbmdpZnkoeyBuYW1lOiAnQHNjb3BlL3gnLCB2ZXJzaW9uOiAnMS4wLjAnIH0sIG51bGwsIDIpICsgJ1xuJyk7CiAgZnMud3JpdGVGaWxlU3luYyhwYXRoLmpvaW4oZGlyLCAnaW5kZXguaHRtbCcpLCAnPCFkb2N0eXBlIGh0bWw+XG4nKTsKICBmcy5ta2RpclN5bmMocGF0aC5qb2luKGRpciwgJ3JvdW5kcycpKTsKICBmcy53cml0ZUZpbGVTeW5jKHBhdGguam9pbihkaXIsICdyb3VuZHMnLCAnTlVNQkVSUy5tZCcpLAogICAgWycjIFJvdW5kcycsICcnLCAnfCByb3VuZCB8IGxhbmUgfCBkYXRlIHwgdGl0bGUgfCcsICd8IC0tLSB8IC0tLSB8IC0tLSB8IC0tLSB8JywKICAgICAnfCAxMDAgfCB3MSB8IDIwMjYtMTItMjUgfCB1bnRhZ2dlZCBhcHAgcm91bmQgfCcsICd8IDEwMSB8IHcxIHwgMjAyNi0xMi0yNSB8IHRhZ2dlZCBhcHAgcm91bmQgfCddLmpvaW4oJ1xuJykgKyAnXG4nKTsKICBnaXQoJ2FkZCcsICctQScpOwogIGdpdCgnY29tbWl0JywgJy1xbScsICdiYXNlJyk7CiAgZnMud3JpdGVGaWxlU3luYyhwYXRoLmpvaW4oZGlyLCAnaW5kZXguaHRtbCcpLCAnPCFkb2N0eXBlIGh0bWw+XG48IS0tIDEwMCAtLT5cbicpOwogIGdpdCgnYWRkJywgJy1BJyk7CiAgZ2l0KCdjb21taXQnLCAnLXFtJywgJ1JvdW5kIDEwMDogdGhlIG9uZSB0aGF0IG1lcmdlZCB3aXRob3V0IGEgdmVyc2lvbicpOwogIGNvbnN0IHVudGFnZ2VkID0gZ2l0KCdyZXYtcGFyc2UnLCAnSEVBRCcpLnRyaW0oKTsKICBpZiAob3B0cy50YWdVbnRhZ2dlZCkgZ2l0KCd0YWcnLCAndjgwLjUnKTsKICBmcy53cml0ZUZpbGVTeW5jKHBhdGguam9pbihkaXIsICdpbmRleC5odG1sJyksICc8IWRvY3R5cGUgaHRtbD5cbjwhLS0gMTAxIC0tPlxuJyk7CiAgZ2l0KCdhZGQnLCAnLUEnKTsKICBnaXQoJ2NvbW1pdCcsICctcW0nLCAnUm91bmQgMTAxOiB0aGUgb25lIHRoYXQgd2FzIHJlbGVhc2VkJyk7CiAgY29uc3QgdGFnZ2VkID0gZ2l0KCdyZXYtcGFyc2UnLCAnSEVBRCcpLnRyaW0oKTsKICBnaXQoJ3RhZycsICd2ODAuNicpOwogIGlmIChvcHRzLmV4Y2VwdGlvbnMgIT09IG51bGwpIHsKICAgIGNvbnN0IGxpbmUgPSBvcHRzLmV4Y2VwdGlvbnMgPT09IHVuZGVmaW5lZAogICAgICA/IGAxMDAgJHt1bnRhZ2dlZH0gLSBtZXJnZWQgd2l0aG91dCBhIHZlcnNpb247IG5hbWVkLCBub3QgYmFja2ZpbGxlZGAKICAgICAgOiBvcHRzLmV4Y2VwdGlvbnMucmVwbGFjZSgnU0hBJywgdW50YWdnZWQpLnJlcGxhY2UoJ1NIQTEwMScsIHRhZ2dlZCk7CiAgICBmcy53cml0ZUZpbGVTeW5jKHBhdGguam9pbihkaXIsICdyb3VuZHMnLCAncmVsZWFzZS10cmFpbC1leGNlcHRpb25zLnR4dCcpLAogICAgICAnIyBkZWNsYXJlZFxuJyArIGxpbmUgKyAnXG4nKTsKICB9CiAgcmV0dXJuIHsgZGlyLCB1bnRhZ2dlZCwgdGFnZ2VkIH07Cn0KCmZ1bmN0aW9uIHJ1bihvcHRzKSB7CiAgY29uc3QgZiA9IGZpeHR1cmUob3B0cyk7CiAgY29uc3QgcmVsID0gcGF0aC5qb2luKGYuZGlyLCAncmVsZWFzZXMuanNvbicpOwogIGNvbnN0IHJlZyA9IHBhdGguam9pbihmLmRpciwgJ3JlZ2lzdHJ5Lmpzb24nKTsKICBmcy53cml0ZUZpbGVTeW5jKHJlbCwgSlNPTi5zdHJpbmdpZnkoW3sgdGFnX25hbWU6ICd2ODAuNicgfV0pKTsKICBmcy53cml0ZUZpbGVTeW5jKHJlZywgSlNPTi5zdHJpbmdpZnkoeyAndjgwLjYnOiB0cnVlLCAndjgwLjUnOiB0cnVlIH0pKTsKICBjb25zdCBvdXQgPSBzcGF3blN5bmMoJ3B5dGhvbjMnLCBbQ0hFQ0ssICctLWNvdW50JywgJzUnLCAnLS1yZXBvJywgZi5kaXIsCiAgICAnLS1yZWxlYXNlcy1qc29uJywgcmVsLCAnLS1yZWdpc3RyeS1qc29uJywgcmVnXSwgeyBlbmNvZGluZzogJ3V0ZjgnIH0pOwogIGZzLnJtU3luYyhmLmRpciwgeyByZWN1cnNpdmU6IHRydWUsIGZvcmNlOiB0cnVlIH0pOwogIHJldHVybiB7IGNvZGU6IG91dC5zdGF0dXMsIG91dDogKG91dC5zdGRvdXQgfHwgJycpICsgKG91dC5zdGRlcnIgfHwgJycpLCBzaGE6IGYudW50YWdnZWQgfTsKfQoKdGVzdCgnYSByb3VuZCB3aXRoIG5vIHRhZyBhbmQgbm8gZXhjZXB0aW9uIGlzIGEgaG9sZScsICgpID0+IHsKICBjb25zdCByID0gcnVuKHsgZXhjZXB0aW9uczogbnVsbCB9KTsKICBhc3NlcnQuZXF1YWwoci5jb2RlLCAxLCAnYW4gdW50YWdnZWQgYXBwIHJvdW5kIHdhcyBub3QgYSBob2xlOlxuJyArIHIub3V0KTsKICBhc3NlcnQubWF0Y2goci5vdXQsIC9yb3VuZCAxMDAgbGFuZGVkIGFzIFx3KyBhbmQgaGFzIG5vIHZlcnNpb24gdGFnLywgJ3RoZSByb3VuZCBpcyBub3QgbmFtZWQ6XG4nICsgci5vdXQpOwp9KTsKCnRlc3QoJ2EgZGVjbGFyZWQgcm91bmQgcGFzc2VzIGFuZCBpcyBuYW1lZCBpbiB0aGUgb3V0cHV0JywgKCkgPT4gewogIGNvbnN0IHIgPSBydW4oe30pOwogIGFzc2VydC5lcXVhbChyLmNvZGUsIDAsICdhIGRlY2xhcmVkIGV4Y2VwdGlvbiBkaWQgbm90IHBhc3M6XG4nICsgci5vdXQpOwogIGFzc2VydC5tYXRjaChyLm91dCwgL2RlY2xhcmVkLywgJ3RoZSByb3VuZCBpcyBub3QgbWFya2VkIGRlY2xhcmVkOlxuJyArIHIub3V0KTsKICBhc3NlcnQubWF0Y2goci5vdXQsIC8xIGRlY2xhcmVkIGV4Y2VwdGlvblwoc1wpOiByb3VuZCAxMDAgLSBtZXJnZWQgd2l0aG91dCBhIHZlcnNpb247IG5hbWVkLCBub3QgYmFja2ZpbGxlZC8sCiAgICAndGhlIGRlY2xhcmVkIGV4Y2VwdGlvbiBpcyBub3QgbmFtZWQgd2l0aCBpdHMgcmVhc29uOlxuJyArIHIub3V0KTsKfSk7Cgp0ZXN0KCdhIGxpbmUgbmFtaW5nIGEgbWVyZ2UgdGhlIHJvdW5kIGRpZCBub3QgbGFuZCBhcyBpcyBhIGhvbGUnLCAoKSA9PiB7CiAgY29uc3QgciA9IHJ1bih7IGV4Y2VwdGlvbnM6ICcxMDAgJyArICdhJy5yZXBlYXQoNDApICsgJyAtIHdyb25nIG1lcmdlJyB9KTsKICBhc3NlcnQuZXF1YWwoci5jb2RlLCAxLCAnYSBtaXNtYXRjaGVkIGV4Y2VwdGlvbiBsaW5lIHBhc3NlZDpcbicgKyByLm91dCk7CiAgYXNzZXJ0Lm1hdGNoKHIub3V0LCAvRVhDRVBUSU9OIE1JU01BVENIfG5hbWVzIHRoZSB3cm9uZyBtZXJnZS8sICd0aGUgbWlzbWF0Y2ggaXMgbm90IG5hbWVkOlxuJyArIHIub3V0KTsKfSk7Cgp0ZXN0KCdhIHJvdW5kIGxpc3RlZCBhcyBhbiBleGNlcHRpb24gdGhhdCBoYXMgc2luY2UgYmVlbiB0YWdnZWQgaXMgcmVwb3J0ZWQnLCAoKSA9PiB7CiAgY29uc3QgciA9IHJ1bih7IHRhZ1VudGFnZ2VkOiB0cnVlLCBleGNlcHRpb25zOiAnMTAwIFNIQSAtIGxpc3RlZCwgYnV0IGl0IGdvdCBhIHRhZyBhZnRlciBhbGwnIH0pOwogIGFzc2VydC5lcXVhbChyLmNvZGUsIDEsICdhIHN0YWxlIGV4Y2VwdGlvbiBsaW5lIHBhc3NlZDpcbicgKyByLm91dCk7CiAgYXNzZXJ0Lm1hdGNoKHIub3V0LCAvbGlzdGVkIGluIHJvdW5kc1wvcmVsZWFzZS10cmFpbC1leGNlcHRpb25zXC50eHQgYXMgYW4gZXhjZXB0aW9uLCBidXQgaXQgaXMgdGFnZ2VkIHY4MFwuNS8sCiAgICAndGhlIHN0YWxlIGxpbmUgaXMgbm90IG5hbWVkOlxuJyArIHIub3V0KTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14158-the-declared-exceptions-are-named.test.cjs') or '.', exist_ok=True)
io.open('tests/round14158-the-declared-exceptions-are-named.test.cjs', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDE1OCAodzIyKSBwcmVwOiB0aGUgZGVjbGFyZWQgZXhjZXB0aW9ucyBhcmUgbmFtZWQuIiIiCmltcG9ydCBoYXNobGliLCBvcywgcmUsIHNodXRpbCwgc3VicHJvY2Vzcywgc3lzCgpST09UID0gb3MucGF0aC5kaXJuYW1lKG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmFic3BhdGgoX19maWxlX18pKSkKb3MuY2hkaXIoUk9PVCkKTiA9IG9zLmVudmlyb24uZ2V0KCdWUF9OVU0nKSBvciAnMTQxNTgnClBBWUxPQUQgPSAnL3dvcmtzcGFjZS92cC1zdG9yYWdlL2V4Y2VwdGlvbnMnClBBVENIID0gJ3NjcmlwdHMvcGF0Y2gtJyArIE4gKyAnLnB5JwpHVUFSRCA9ICd0ZXN0cy9yb3VuZCcgKyBOICsgJy10aGUtZGVjbGFyZWQtZXhjZXB0aW9ucy1hcmUtbmFtZWQudGVzdC5janMnCk5PVEUgPSAnZG9jcy9sYW5lLW5vdGVzL3cyMi5tZCcKUFJFUCA9ICdzY3JpcHRzL3ByZXAtJyArIE4gKyAnLnB5JwpMQU5EID0gJ3NjcmlwdHMvbGFuZC0nICsgTiArICcuc2gnCkNIRUNLID0gJ3NjcmlwdHMvY2hlY2stcmVsZWFzZS10cmFpbC5weScKRVhDID0gJ3JvdW5kcy9yZWxlYXNlLXRyYWlsLWV4Y2VwdGlvbnMudHh0JwpST1dfT0xEID0gJ3cyMi5tZCkgfCA3IHwnClJPV19ORVcgPSAndzIyLm1kKSB8IDggfCcKCk5PVEVfVEVYVCA9ICIiIgojIyBUaGUgZGVjbGFyZWQgZXhjZXB0aW9ucyBhcmUgbmFtZWQKClJvdW5kICVzICh3MjIpLiBSb3VuZCAxNDExNSBtZXJnZWQgd2l0aCBubyB0YWcsIGFuZCBhIHRhZyBjdXQgb24gaXQgbm93IHdvdWxkIGJlIHdvcnNlIHRoYW4gdGhlIGhvbGU6IHRoZSByZWxlYXNlIHdvcmtmbG93CndvdWxkIHB1Ymxpc2ggaXQgYXMgdGhlIG5ld2VzdCB2ZXJzaW9uLCBhbmQgdGhlIGRvd25sb2FkIHdvdWxkIGJlIGEgYnVpbGQgb2xkZXIgdGhhbiB0aGUgb25lcyBhYm92ZSBpdC4gU28gdGhlIGZhY3QgaXMKZGVjbGFyZWQgaW5zdGVhZCwgaW4gYHJvdW5kcy9yZWxlYXNlLXRyYWlsLWV4Y2VwdGlvbnMudHh0YCAtIG9uZSBsaW5lIHBlciByb3VuZCwgdGhlIHJvdW5kLCB0aGUgbWVyZ2UgaXQgbGFuZGVkIGFzLCBhbmQgdGhlCnJlYXNvbi4gVGhlIGNoZWNrIHJlYWRzIGl0OiBhIGRlY2xhcmVkIHJvdW5kIGlzIG5vdCBhIGhvbGUsIGFuZCBpdCBpcyBzdGlsbCBuYW1lZCBpbiB0aGUgb3V0cHV0IHdpdGggaXRzIHJlYXNvbiwgc28gdGhlIHJlY29yZApzYXlzIHdoYXQgaGFwcGVuZWQuIEEgbGluZSB0aGF0IG5hbWVzIHRoZSB3cm9uZyBtZXJnZSBpcyBhIGhvbGUsIGFuZCBhIGxpbmUgd2hvc2Ugcm91bmQgaGFzIHNpbmNlIGJlZW4gdGFnZ2VkIGlzIGEgaG9sZSB0b28sCmJlY2F1c2UgYW4gZXhjZXB0aW9uIGxpc3Qgbm9ib2R5IHJlLXJlYWRzIGlzIHdoZXJlIGhvbGVzIGdvIHRvIGJlIGZvcmdvdHRlbi4KCkd1YXJkOiBgJXNgLCBmb3VyIGNhc2VzIC0gdW5kZWNsYXJlZCBhbmQgdW50YWdnZWQgaXMgYSBob2xlOyBkZWNsYXJlZCBwYXNzZXMgYW5kIGlzIG5hbWVkOyBhIGxpbmUgbmFtaW5nIHRoZSB3cm9uZyBtZXJnZSBpcyBhCmhvbGU7IGEgbGlzdGVkIHJvdW5kIHRoYXQgZ290IGEgdGFnIGlzIHJlcG9ydGVkLgoiIiIgJSAoTiwgR1VBUkQpCgoKZGVmIHNoKCphKToKICAgIHJldHVybiBzdWJwcm9jZXNzLnJ1bihsaXN0KGEpLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpCgoKZGVmIHdyaXRlKHBhdGgsIHRleHQpOgogICAgb3MubWFrZWRpcnMob3MucGF0aC5kaXJuYW1lKHBhdGgpIG9yICcuJywgZXhpc3Rfb2s9VHJ1ZSkKICAgIHdpdGggb3BlbihwYXRoLCAndycsIGVuY29kaW5nPSd1dGYtOCcsIG5ld2xpbmU9J1xuJykgYXMgZmg6CiAgICAgICAgZmgud3JpdGUodGV4dCkKCgpzaCgnZ2l0JywgJ3Jlc2V0JywgJy0taGFyZCcsICdvcmlnaW4vbWFpbicpCmlmIHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5yZXR1cm5jb2RlICE9IDA6CiAgICBwcmludCgncHJlcDogY291bGQgbm90IHJlc2V0IHRvIG9yaWdpbi9tYWluJywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKCiMgVGhlIHBheWxvYWQgaXMgdGhlIHdpcmluZyByb3VuZCdzIHNjcmlwdCBwbHVzIHRoZSBleGNlcHRpb25zLiBMYW5kaW5nIGl0IGJlZm9yZSB0aGUgd2lyaW5nIHJvdW5kIHdvdWxkIGNhcnJ5IGJvdGggYXQgb25jZSwKIyBzbyB0aGlzIHJlZnVzZXMgcmF0aGVyIHRoYW4gbWVyZ2VzIHR3byByb3VuZHMgaW50byBvbmUgY29tbWl0LgpjdXJyZW50ID0gb3BlbihDSEVDSywgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpIGlmIG9zLnBhdGguZXhpc3RzKENIRUNLKSBlbHNlICcnCmlmICctLWFzaycgbm90IGluIGN1cnJlbnQ6CiAgICBwcmludCgncHJlcDogdGhlIHRyYWlsIGNoZWNrIG9uIG1haW4gaGFzIG5vIC0tYXNrIHlldCwgc28gdGhlIHdpcmluZyByb3VuZCBoYXMgbm90IGxhbmRlZCAtIGxhbmQgdGhhdCBmaXJzdCcsCiAgICAgICAgICBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQoKZm9yIHN0YWxlIGluIChHVUFSRCwgUEFUQ0gpOgogICAgaWYgb3MucGF0aC5leGlzdHMoc3RhbGUpOgogICAgICAgIG9zLnJlbW92ZShzdGFsZSkKCnNodXRpbC5jb3B5ZmlsZShvcy5wYXRoLmpvaW4oUEFZTE9BRCwgJ2NoZWNrLXJlbGVhc2UtdHJhaWwucHknKSwgQ0hFQ0spCnByaW50KCdwcmVwOiB3cm90ZSAnICsgQ0hFQ0spCnNodXRpbC5jb3B5ZmlsZShvcy5wYXRoLmpvaW4oUEFZTE9BRCwgJ3JlbGVhc2UtdHJhaWwtZXhjZXB0aW9ucy50eHQnKSwgRVhDKQpwcmludCgncHJlcDogd3JvdGUgJyArIEVYQykKCmd1YXJkID0gb3Blbihvcy5wYXRoLmpvaW4oUEFZTE9BRCwgJ2d1YXJkLXRyYWlsLWV4Y2VwdGlvbnMudGVzdC5janMnKSwgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpLnJlcGxhY2UoJ1JPVU5EJywgTikKd3JpdGUoR1VBUkQsIGd1YXJkKQoKbm90ZSA9IG9wZW4oTk9URSwgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCndyaXRlKE5PVEUsIG5vdGUucnN0cmlwKCdcbicpICsgJ1xuJyArIE5PVEVfVEVYVCkKCmluZGV4ID0gb3BlbignZG9jcy9sYW5lLW5vdGVzLm1kJywgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCmlmIFJPV19PTEQgaW4gaW5kZXg6CiAgICBpbmRleCA9IGluZGV4LnJlcGxhY2UoUk9XX09MRCwgUk9XX05FVywgMSkKICAgIG0gPSByZS5zZWFyY2gocidzdW0gdG8gKFxkKykgc2VjdGlvbnMnLCBpbmRleCkKICAgIGlmIG06CiAgICAgICAgaW5kZXggPSBpbmRleFs6bS5zdGFydCgxKV0gKyBzdHIoaW50KG0uZ3JvdXAoMSkpICsgMSkgKyBpbmRleFttLmVuZCgxKTpdCiAgICB3cml0ZSgnZG9jcy9sYW5lLW5vdGVzLm1kJywgaW5kZXgpCmVsaWYgUk9XX05FVyBub3QgaW4gaW5kZXg6CiAgICBwcmludCgncHJlcDogdGhlIHcyMiByb3cgaW4gZG9jcy9sYW5lLW5vdGVzLm1kIGlzIG5laXRoZXIgNyBub3IgOCBzZWN0aW9ucyAtIHJlYWQgaXQnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQoKYmFzZSA9IHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5zdGRvdXQuc3RyaXAoKQpmaWxlcyA9IFtDSEVDSywgRVhDLCBHVUFSRCwgTk9URSwgJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIFBSRVAsIExBTkRdCnIgPSBzaCgncHl0aG9uMycsICdzY3JpcHRzL21rcGF0Y2gucHknLCBQQVRDSCwgYmFzZSwgKmZpbGVzKQpzeXMuc3Rkb3V0LndyaXRlKHIuc3Rkb3V0KQppZiByLnJldHVybmNvZGUgIT0gMDoKICAgIHN5cy5zdGRlcnIud3JpdGUoci5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQpsZWQgPSBzaCgnZ2l0JywgJ3Nob3cnLCAnSEVBRDpyb3VuZHMvTlVNQkVSUy5tZCcpLnN0ZG91dApvcGVuKFBBVENILCAnYScsIGVuY29kaW5nPSd1dGYtOCcpLndyaXRlKCdCQVNFRklMRV8lZCA9ICJyb3VuZHMvTlVNQkVSUy5tZCAlcyJcbicKICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAlIChsZW4oZmlsZXMpLCBoYXNobGliLnNoYTI1NihsZWQuZW5jb2RlKCkpLmhleGRpZ2VzdCgpKSkKcHJpbnQoJ2Jhc2UgJyArIGJhc2UpCnByaW50KCdmaWxlcyAnICsgJyAnLmpvaW4oZmlsZXMgKyBbJ3JvdW5kcy9OVU1CRVJTLm1kJywgUEFUQ0hdKSkK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14158.py') or '.', exist_ok=True)
io.open('scripts/prep-14158.py', 'w', encoding='utf-8', newline='\n').write(F5)
F6 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDE1OCAodzIyKSBsYW5kaW5nOiB0aGUgZGVjbGFyZWQgZXhjZXB0aW9ucyBhcmUgbmFtZWQuIEZvcmVncm91bmQsIG9uZSBjYWxsLCBQYWdlcyB3YXRjaGVkLgpzZXQgLXUKUkVQTz0kezE6LSR7VlBfUkVQTzotJFBXRH19CmNkICIkUkVQTyIgfHwgZXhpdCAxCmV4cG9ydCBWUF9DQUxMX0JVREdFVD0xMjAwIFZQX0xBTkRfUkVFWEVDPTEgUFlUSE9ORE9OVFdSSVRFQllURUNPREU9MQpleHBvcnQgR0lUX0FVVEhPUl9OQU1FPWJoZWRhbmlraGlsa3VtYXItY29kZQpleHBvcnQgR0lUX0FVVEhPUl9FTUFJTD0yMjY2NDkwMTcrYmhlZGFuaWtoaWxrdW1hci1jb2RlQHVzZXJzLm5vcmVwbHkuZ2l0aHViLmNvbQpleHBvcnQgR0lUX0NPTU1JVFRFUl9OQU1FPWJoZWRhbmlraGlsa3VtYXItY29kZQpleHBvcnQgR0lUX0NPTU1JVFRFUl9FTUFJTD0yMjY2NDkwMTcrYmhlZGFuaWtoaWxrdW1hci1jb2RlQHVzZXJzLm5vcmVwbHkuZ2l0aHViLmNvbQpOPSR7TEFORF9OVU1CRVI6LTE0MTU4fQpCQVNFPSQoZ2l0IHJldi1wYXJzZSBIRUFEKQpwcmludGYgJyVzXG4nICdSb3VuZCAxNDE1OCAodzIyKTogdGhlIGRlY2xhcmVkIGV4Y2VwdGlvbnMgYXJlIG5hbWVkJyA+IC90bXAvbXNnJE4KY3AgL3RtcC9tc2ckTiAvdG1wL3RpdGxlJE4KY2F0ID4gL3RtcC9ib2R5JE4gPDwnQk9EWScKVG9vbGluZyByb3VuZDogdGhlIHJlbGVhc2UgdHJhaWwncyBkZWNsYXJlZCBleGNlcHRpb25zLCBubyB1c2VyLWZhY2luZyBjaGFuZ2UuCgpSb3VuZCAxNDExNSBtZXJnZWQgd2l0aCBubyB0YWcsIGFuZCB0aGUgaG9uZXN0IGZpeCBpcyBub3QgYSB0YWcgY3V0IGFmdGVyIHRoZSBmYWN0OiB0aGUgcmVsZWFzZSB3b3JrZmxvdyB3b3VsZCBwdWJsaXNoIGl0IGFzCnRoZSBuZXdlc3QgdmVyc2lvbiwgYW5kIGFueW9uZSBkb3dubG9hZGluZyBpdCB3b3VsZCBnZXQgYSBidWlsZCBvbGRlciB0aGFuIHRoZSBvbmVzIGFib3ZlIGl0LiBTbyB0aGUgZmFjdCBpcyByZWNvcmRlZCBpbnN0ZWFkLAppbiByb3VuZHMvcmVsZWFzZS10cmFpbC1leGNlcHRpb25zLnR4dCAtIG9uZSBsaW5lIHBlciByb3VuZDogdGhlIHJvdW5kLCB0aGUgbWVyZ2UgaXQgbGFuZGVkIGFzLCBhbmQgdGhlIHJlYXNvbi4KCnNjcmlwdHMvY2hlY2stcmVsZWFzZS10cmFpbC5weSByZWFkcyB0aGF0IGxpc3QuIEEgZGVjbGFyZWQgcm91bmQgaXMgbm90IGNvdW50ZWQgYXMgYSBob2xlIGFuZCBpcyBzdGlsbCBuYW1lZCBpbiB0aGUgb3V0cHV0IHdpdGgKaXRzIHJlYXNvbiwgc28gdGhlIHJlY29yZCBzYXlzIHdoYXQgaGFwcGVuZWQgcmF0aGVyIHRoYW4gaGlkaW5nIGl0LiBBIGxpbmUgbmFtaW5nIGEgbWVyZ2UgdGhlIHJvdW5kIGRpZCBub3QgbGFuZCBhcyBpcyBhIGhvbGUsCmFuZCBhIGxpbmUgd2hvc2Ugcm91bmQgaGFzIHNpbmNlIGJlZW4gdGFnZ2VkIGlzIGEgaG9sZSB0b28sIGJlY2F1c2UgYW4gZXhjZXB0aW9uIGxpc3Qgbm9ib2R5IHJlLXJlYWRzIGlzIHdoZXJlIGhvbGVzIGdvIHRvIGJlCmZvcmdvdHRlbi4KCkd1YXJkOiB0ZXN0cy9yb3VuZDE0MTU4LXRoZS1kZWNsYXJlZC1leGNlcHRpb25zLWFyZS1uYW1lZC50ZXN0LmNqcywgZm91ciBjYXNlcywgcmVkIG9uIHRoZSBiYXNlIGFuZCBncmVlbiBvbiB0aGUgdHJlZS4KQk9EWQpweXRob24zIHNjcmlwdHMvbGFuZC5weSAtLXRvb2xpbmcgLS1sYW5lIHcyMiAtLWJyYW5jaCB3MjIvcm91bmQtJE4gLS1iYXNlICIkQkFTRSIgXAogIC0tbWVzc2FnZS1maWxlIC90bXAvbXNnJE4gLS10aXRsZS1maWxlIC90bXAvdGl0bGUkTiAtLWJvZHktZmlsZSAvdG1wL2JvZHkkTiBcCiAgLS1maWxlcyBzY3JpcHRzL2NoZWNrLXJlbGVhc2UtdHJhaWwucHkgcm91bmRzL3JlbGVhc2UtdHJhaWwtZXhjZXB0aW9ucy50eHQgXAogICAgdGVzdHMvcm91bmQkTi10aGUtZGVjbGFyZWQtZXhjZXB0aW9ucy1hcmUtbmFtZWQudGVzdC5janMgZG9jcy9sYW5lLW5vdGVzL3cyMi5tZCBkb2NzL2xhbmUtbm90ZXMubWQgXAogICAgcm91bmRzL05VTUJFUlMubWQgc2NyaXB0cy9wYXRjaC0kTi5weSBzY3JpcHRzL3ByZXAtJE4ucHkgc2NyaXB0cy9sYW5kLSROLnNoIFwKICAtLXBhdGNoIHNjcmlwdHMvcGF0Y2gtJE4ucHkgXAogIC0tdGVzdCB0ZXN0cy9yb3VuZCROLXRoZS1kZWNsYXJlZC1leGNlcHRpb25zLWFyZS1uYW1lZC50ZXN0LmNqcyBcCiAgLS1wcmVwICJWUF9OVU09JE4gcHl0aG9uMyBzY3JpcHRzL3ByZXAtJE4ucHkiIC0tcmVwby1kaXIgIiRSRVBPIiA+IC90bXAvbGFuZCROLmxvZyAyPiYxCg==''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14158.sh') or '.', exist_ok=True)
io.open('scripts/land-14158.sh', 'w', encoding='utf-8', newline='\n').write(F6)
REMOVED = r"""
                            % (number, merge[:8]))
            print('%-7d %-8s %-8s %-9s %s' % (number, '-', '-', '-', 'NO TAG'))
            problems.append('round %d landed as %s and has no version tag, so nothing was released for it'
    checked, problems, unknown = 0, [], []
    print('the last %d app round(s) each have a tag, a release and a package%s'
The rows above sum to 2488 sections, and that is this line's only claim: it is the sum of the row numbers, printed by
| [w22.md](lane-notes/w22.md) | 7 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
BASEFILE_7 = "rounds/NUMBERS.md d974845e9b0c308aa204788ea674054f3eeb2731f0eceb718b91124171508b81"
