# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "scripts/land.py 6a8bd429568fa2cf92d71fbb68caf0c722792e1be136dd8ef809a8f35297c17e 04dc69a06556821ef99b5608f25f759074afe5be463bb0baccbaa694a1c453df"
HUNKS_0 = "scripts/land.py 4 6686"
WHOLEFILE_1 = "tests/round14824-the-merge-refreshes-the-ledger-once.test.cjs absent 21b822c14b44712df7fa2f422aa59e9ffa378220c723287323cc05019ff3dfad"
BASEFILE_2 = "docs/lane-notes/w22.md 463b450b14dfc9a2e8f2ec9e9ea8599071c17f4185a318fe49a63b3d12f9c147"
HUNKS_2 = "docs/lane-notes/w22.md 1 1635"
WHOLEFILE_3 = "docs/lane-notes.md 6355da78f644b37cfc0839924adcd0106e0ff1640c77ad889b755d41016e5732 5e8577ccc1d6de856990c0f2a3d8c29f82c399c6c566ea9798fb41fd967bdacc"
HUNKS_3 = "docs/lane-notes.md 1 1536"
WHOLEFILE_4 = "scripts/prep-14824.py absent bf2e38958fdf5f5c1db8f341e00ba0b5e3ebe98206df947fd096a84422105cca"
WHOLEFILE_5 = "scripts/land-14824.sh absent 6c9b256f5141472cc85e8fd2feb054a573b45989a30847b260bbf6d23329fe1a"
BASEFILE_6 = "rounds/NUMBERS.md 7297e91aa6c9ebe3dd5f23791d55f0e16176286491d9c89a4ddfbec4da3e74df"
HUNK_0 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 968110d53..90f6db151 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -9784,6 +9784,44 @@ def merge_with_405_backoff(merge_once, pull, pr_title, sleep=None, pauses=(3, 8)
             sleep(pause)
 
 
+def refresh_ledger_blob(tok, branch, message, text):
+    """Rebuild a landed branch's head with `text` as rounds/NUMBERS.md, and return the new commit sha.
+
+    Round 14824 (w22), from main: the ledger text is derived before the commit, and a row that lands between the commit and the
+    merge is in neither copy - the last thirty to sixty seconds of a landing, the only window left after 14810. The branch head is
+    rebuilt the way the version blob is: a blob, a tree over the old one, a commit on the old head, and the branch moved to it.
+    The worktree is untouched; this is the commit the merge will carry.
+    """
+    ref = api('GET', '/repos/%s/git/ref/heads/%s' % (REPO, branch), tok=tok)
+    head = ref['object']['sha']
+    commit = api('GET', '/repos/%s/git/commits/%s' % (REPO, head), tok=tok)
+    blob = api('POST', '/repos/%s/git/blobs' % REPO, {'content': text, 'encoding': 'utf-8'}, tok=tok)
+    tree = api('POST', '/repos/%s/git/trees' % REPO,
+               {'base_tree': commit['tree']['sha'],
+                'tree': [{'path': LEDGER, 'mode': '100644', 'type': 'blob', 'sha': blob['sha']}]}, tok=tok)
+    made = api('POST', '/repos/%s/git/commits' % REPO,
+               {'message': message, 'tree': tree['sha'], 'parents': [head]}, tok=tok)
+    api('PATCH', '/repos/%s/git/refs/heads/%s' % (REPO, branch), {'sha': made['sha'], 'force': True}, tok=tok)
+    return made['sha']
+
+
+def merge_with_ledger_refresh(merge_once, pull, pr_title, refresh, sleep=None, pauses=(3, 8)):
+    """Refresh the record once, then ask for the merge - and never refresh again.
+
+    Round 14824 (w22), from main: the refresh is called exactly once, immediately before the first ask. A merge that is refused
+    after a refresh is refused for main's own reasons, and refreshing again on every refusal would loop on a fleet that lands every
+    ninety seconds. A refresh that raises is reported and the merge goes ahead with the text derived before the commit: the
+    post-merge audit names the row rather than the landing dying at the last step.
+    """
+    if refresh is not None:
+        try:
+            refresh()
+        except Exception as e:
+            print('land: the ledger could not be refreshed at merge time (%s), so this merge carries the text derived before '
+                  'the commit' % e)
+    return merge_with_405_backoff(merge_once, pull, pr_title, sleep=sleep, pauses=pauses)
+
+
 def refresh_version_blob(args, root, versioned):
     """Re-read the blob for the file this landing just wrote, in the round of a stack that carries it.
 
@@ -13134,6 +13172,36 @@ def main():
         return api('PUT', '/repos/%s/pulls/%s/merge' % (REPO, pull['number']),
                    {'merge_method': 'merge', 'commit_title': 'Merge pull request: ' + pr_title}, tok=tok)
 
+    _LEDGER_REFRESHED = {'done': False}
+
+    def refresh_ledger_at_merge():
+        """Derive the ledger text once more, just before the merge, and rebuild the branch head with it.
+
+        Round 14824 (w22), from main and 14798's row: the text derived before the commit is a snapshot of main from before the
+        pull request and the merge retries, so a row that lands in those seconds is in neither copy and the merge deletes it. This
+        runs once - the flag is set before the work, so a refused merge cannot refresh a second time - and a refresh that would
+        drop a row stops the landing instead of rebuilding.
+        """
+        if _LEDGER_REFRESHED['done'] or not _number:
+            return False
+        _LEDGER_REFRESHED['done'] = True
+        current = globals().get('_LEDGER_TEXT')
+        if not current:
+            return False
+        _now, _changed, _lost = refresh_ledger_text(
+            root, _number, _lane, _title,
+            _declared_deletions | declared_row_deletions(args.patch, root), _declared_replacements, current)
+        if _lost:
+            stop(6, 'the ledger text derived again at merge time would drop the row(s) %s that the committed text carries, so '
+                    'nothing was merged: the record is never refreshed into a loss.' % ', '.join(_lost))
+        if not _changed:
+            return False
+        _made = refresh_ledger_blob(tok, args.branch, open(args.message_file, encoding='utf8').read().strip(), _now)
+        globals()['_LEDGER_TEXT'] = _now
+        print('land: the ledger text is derived again at merge time, and the branch head is rebuilt with it as %s, so the merge '
+              'carries the row(s) that landed between the commit and now' % _made[:8], flush=True)
+        return True
+
     # Round 8610: the number is checked here, inside the lock and immediately before the push, because a number that was free at
     # prep time can be taken by the time the lock is ours - which is how w5 lost 10006 and how w10 landed on top of another lane.
     # Round 12708 (w21): each round of a stack is numbered by its OWN title - see round_title_pairs for why this loop
@@ -13215,7 +13283,7 @@ def main():
     # deploy preview, and the app-code path is unchanged.
     wait_for_merge_check(sha, tok, args.tooling, args.files, bool(getattr(args, 'pages_watch', False)))
     try:
-        merge = merge_with_405_backoff(merge_once, pr, title)
+        merge = merge_with_ledger_refresh(merge_once, pr, title, refresh_ledger_at_merge)
         # Round 8579, from main: two rounds in a row were killed at the sandbox wall after the merge, and the part that got cut was
         # the proof line at the end - so the lane had to reconstruct the merge by hand from git afterwards. The last thing a killed
         # process does is the thing nobody sees, so the proof is printed the moment the merge returns: before the lock goes back,
@@ -13389,7 +13457,7 @@ def main():
                         files2 = list(files2) + [LEDGER]
                 sha, pr, title, _stack_shas = push_and_merge(plan['base'], files2, delete2, patches2)
                 try:
-                    merge = merge_with_405_backoff(merge_once, pr, title)
+                    merge = merge_with_ledger_refresh(merge_once, pr, title, refresh_ledger_at_merge)
                     # Round 11608 (w4), from main and w6: only the lane that took the lock gives it back.
                     if _held_early:
                         release_lock_phased(tok, landed='commit %s and merge %s' % (sha, merge['sha']), lane=args.branch)
'''
HUNK_2 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index cf7140930..55f8c9b16 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -429,3 +429,18 @@ committing a record with a row missing - the one thing a refresh must never do i
 
 What this does not close: the stretch between the commit and the merge. That one needs the blob refreshed at merge time, and it is
 the next round rather than this one.
+
+## The merge refreshes the ledger once
+
+Round 14824 (w22), from main. 14810 derives the ledger text again just before the commit, which closed the gate, the sample and
+the round's own test. One window is left: the commit to the merge - the pull request, the Pages check, the 405 retries. A row that
+lands in those thirty to sixty seconds is in neither copy, and the merge deletes it. That is the window that took 14798's row.
+
+Immediately before the first merge ask the text is derived once more, and when it changed the branch head is rebuilt with the fresh
+record - the same shape as the version blob, a blob, a tree over the old one, a commit on the old head, and the branch moved to it.
+The refresh runs once and never again: a merge refused after a refresh is refused for main's own reasons, and a second rebuild on a
+fleet that lands every ninety seconds is a loop. A refresh that would drop a row is refused before anything is rebuilt, so the
+record is never refreshed into a loss.
+
+That closes the last ledger window. The record is now derived from the newest main at three points - before the gate, before the
+commit and before the merge - and each derivation refuses to drop a row.
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index bfef87237..e6423e6e1 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -46,7 +46,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 116 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 31 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+| [w22.md](lane-notes/w22.md) | 32 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
 | [w30.md](lane-notes/w30.md) | 9 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 7 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
"""
F1 = base64.b64decode(r'''Ly8gUm91bmQgUk9VTkROVU0gKHcyMiksIGZyb20gbWFpbjogdGhlIGxlZGdlciB0ZXh0IGlzIGRlcml2ZWQgYmVmb3JlIHRoZSBjb21taXQsIGFuZCBhIHJvdyB0aGF0IGxhbmRzIGJldHdlZW4gdGhlIGNvbW1pdCBhbmQgdGhlCi8vIG1lcmdlIGlzIGluIG5laXRoZXIgY29weSAtIHRoZSBwdWxsIHJlcXVlc3QsIHRoZSBQYWdlcyBjaGVjayBhbmQgdGhlIDQwNSByZXRyaWVzIGFyZSB0aGlydHkgdG8gc2l4dHkgc2Vjb25kcywgYW5kIHRoYXQgaXMgdGhlCi8vIHdpbmRvdyB0aGF0IHRvb2sgMTQ3OTgncyByb3cuIFRoZSB0ZXh0IGlzIGRlcml2ZWQgb25jZSBtb3JlIGltbWVkaWF0ZWx5IGJlZm9yZSB0aGUgZmlyc3QgbWVyZ2UgYXNrLCBhbmQgdGhlIGJyYW5jaCBoZWFkIGlzCi8vIHJlYnVpbHQgd2l0aCBpdC4KLy8KLy8gVHdvIHRoaW5ncyBtYXR0ZXIgYW5kIGJvdGggYXJlIHBpbm5lZCBoZXJlOiB0aGUgcmVmcmVzaCBoYXBwZW5zIGV4YWN0bHkgb25jZSAoYSBzZWNvbmQgcmVidWlsZCBvbiBhIGZsZWV0IHRoYXQgbGFuZHMgZXZlcnkKLy8gbmluZXR5IHNlY29uZHMgaXMgYSBsb29wKSwgYW5kIGEgcmVmcmVzaCB0aGF0IHJhaXNlcyBkb2VzIG5vdCBzdG9wIHRoZSBtZXJnZSAtIHRoZSBwb3N0LW1lcmdlIGF1ZGl0IG5hbWVzIHRoZSByb3cgcmF0aGVyIHRoYW4KLy8gdGhlIGxhbmRpbmcgZHlpbmcgYXQgaXRzIGxhc3Qgc3RlcC4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwoKY29uc3Qgcm9vdCA9IHBhdGgucmVzb2x2ZShfX2Rpcm5hbWUsICcuLicpOwpjb25zdCBwcm9iZSA9IGAKaW1wb3J0IHN5cywgdXJsbGliLmVycm9yCnN5cy5wYXRoLmluc2VydCgwLCAnc2NyaXB0cycpCmltcG9ydCBsYW5kCmNhbGxzID0geydyZWZyZXNoJzogMCwgJ21lcmdlJzogMH0KZGVmIGh0dHA0MDUoKToKICAgIHJldHVybiB1cmxsaWIuZXJyb3IuSFRUUEVycm9yKCd1JywgNDA1LCAncmVmdXNlZCcsIE5vbmUsIE5vbmUpCnNlcSA9IFs0MDUsIDQwNSwgJ21lcmdlZCddCmRlZiBtZXJnZV9vbmNlKHB1bGwsIHRpdGxlKToKICAgIGNhbGxzWydtZXJnZSddICs9IDEKICAgIHYgPSBzZXEucG9wKDApCiAgICBpZiB2ID09IDQwNToKICAgICAgICByYWlzZSBodHRwNDA1KCkKICAgIHJldHVybiB2CmRlZiByZWZyZXNoKCk6CiAgICBjYWxsc1sncmVmcmVzaCddICs9IDEKcHJpbnQoJ0EnLCBsYW5kLm1lcmdlX3dpdGhfbGVkZ2VyX3JlZnJlc2gobWVyZ2Vfb25jZSwgeydudW1iZXInOiAxfSwgJ3QnLCByZWZyZXNoLCBzbGVlcD1sYW1iZGEgczogTm9uZSksCiAgICAgIGNhbGxzWydyZWZyZXNoJ10sIGNhbGxzWydtZXJnZSddKQpjYWxsc1sncmVmcmVzaCddID0gMDsgY2FsbHNbJ21lcmdlJ10gPSAwCmRlZiBhbHdheXM0MDUocHVsbCwgdGl0bGUpOgogICAgY2FsbHNbJ21lcmdlJ10gKz0gMQogICAgcmFpc2UgaHR0cDQwNSgpCmRlZiByZWZyZXNoMigpOgogICAgY2FsbHNbJ3JlZnJlc2gnXSArPSAxCnRyeToKICAgIGxhbmQubWVyZ2Vfd2l0aF9sZWRnZXJfcmVmcmVzaChhbHdheXM0MDUsIHsnbnVtYmVyJzogMn0sICd0JywgcmVmcmVzaDIsIHNsZWVwPWxhbWJkYSBzOiBOb25lKQogICAgcHJpbnQoJ0Igbm8tcmFpc2UnKQpleGNlcHQgdXJsbGliLmVycm9yLkhUVFBFcnJvciBhcyBlOgogICAgcHJpbnQoJ0IgcmFpc2VkICVzJyAlIGUuY29kZSwgY2FsbHNbJ3JlZnJlc2gnXSwgY2FsbHNbJ21lcmdlJ10pCmNhbGxzWydyZWZyZXNoJ10gPSAwOyBjYWxsc1snbWVyZ2UnXSA9IDAKZGVmIGJvb20oKToKICAgIGNhbGxzWydyZWZyZXNoJ10gKz0gMQogICAgcmFpc2UgUnVudGltZUVycm9yKCd0aGUgYmxvYiB3cml0ZSBmYWlsZWQnKQpwcmludCgnQycsIGxhbmQubWVyZ2Vfd2l0aF9sZWRnZXJfcmVmcmVzaChsYW1iZGEgcCwgdDogJ21lcmdlZCcsIHsnbnVtYmVyJzogM30sICd0JywgYm9vbSwgc2xlZXA9bGFtYmRhIHM6IE5vbmUpLAogICAgICBjYWxsc1sncmVmcmVzaCddLCBjYWxsc1snbWVyZ2UnXSkKYDsKCmxldCBvdXQ7CnRyeSB7CiAgb3V0ID0gZXhlY0ZpbGVTeW5jKCdweXRob24zJywgWyctYycsIHByb2JlXSwgeyBjd2Q6IHJvb3QsIGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDYwMDAwLCBzdGRpbzogWydpZ25vcmUnLCAncGlwZScsICdwaXBlJ10gfSk7Cn0gY2F0Y2ggKGUpIHsKICBhc3NlcnQuZmFpbCgndGhlIG1lcmdlIHdyYXBwZXIgY291bGQgbm90IGJlIGRyaXZlbjogJyArIChlLnN0ZGVyciB8fCBlLm1lc3NhZ2UpKTsKfQphc3NlcnQubWF0Y2gob3V0LCAvXkEgbWVyZ2VkIDEgMyQvbSwKICAndGhlIHJlZnJlc2ggcnVucyBleGFjdGx5IG9uY2UgYW5kIHRoZSA0MDUgcmV0cmllcyBzdGlsbCBhc2sgdGhyZWUgdGltZXMsIHNvIGEgcmVmcmVzaCBjYW5ub3QgbG9vcCB0aGUgbWVyZ2U6ICcgKyBvdXQpOwphc3NlcnQubWF0Y2gob3V0LCAvXkIgcmFpc2VkIDQwNSAxIDMkL20sCiAgJ2EgbWVyZ2UgdGhhdCBpcyByZWZ1c2VkIG9uIGV2ZXJ5IGFzayByZWZyZXNoZXMgb25jZSwgbm90IG9uY2UgcGVyIGFzazogJyArIG91dCk7CmFzc2VydC5tYXRjaChvdXQsIC9eQyBtZXJnZWQgMSAwJC9tLAogICdhIHJlZnJlc2ggdGhhdCByYWlzZXMgaXMgcmVwb3J0ZWQgYW5kIHRoZSBtZXJnZSBzdGlsbCBoYXBwZW5zLCBzbyBhIGZhaWxlZCByZWJ1aWxkIGRvZXMgbm90IGtpbGwgYSBsYW5kaW5nIGF0IGl0cyBsYXN0IHN0ZXA6ICcKICArIG91dCk7CmNvbnNvbGUubG9nKCdQQVNTIHRoZSBtZXJnZSByZWZyZXNoZXMgdGhlIGxlZGdlciBvbmNlLCBhbmQgYSBmYWlsZWQgcmVmcmVzaCBkb2VzIG5vdCBzdG9wIHRoZSBtZXJnZScpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14824-the-merge-refreshes-the-ledger-once.test.cjs') or '.', exist_ok=True)
io.open('tests/round14824-the-merge-refreshes-the-ledger-once.test.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
F4 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDgyNCAodzIyKSBwcmVwOiB0aGUgbGVkZ2VyIGlzIHJlZnJlc2hlZCBhdCBtZXJnZSB0aW1lLCBvbmNlLiIiIgppbXBvcnQgb3MsIHJlLCBzdWJwcm9jZXNzLCBzeXMKClJPT1QgPSBvcy5wYXRoLmRpcm5hbWUob3MucGF0aC5kaXJuYW1lKG9zLnBhdGguYWJzcGF0aChfX2ZpbGVfXykpKQpvcy5jaGRpcihST09UKQpOID0gb3MuZW52aXJvbi5nZXQoJ1ZQX05VTScpIG9yICcxNDgyNCcKUEFUQ0ggPSAnc2NyaXB0cy9wYXRjaC0nICsgTiArICcucHknCkxBTkRfUFkgPSAnc2NyaXB0cy9sYW5kLnB5JwpHVUFSRCA9ICd0ZXN0cy9yb3VuZCcgKyBOICsgJy10aGUtbWVyZ2UtcmVmcmVzaGVzLXRoZS1sZWRnZXItb25jZS50ZXN0LmNqcycKTk9URSA9ICdkb2NzL2xhbmUtbm90ZXMvdzIyLm1kJwpQUkVQID0gJ3NjcmlwdHMvcHJlcC0nICsgTiArICcucHknCkxBTkQgPSAnc2NyaXB0cy9sYW5kLScgKyBOICsgJy5zaCcKU1JDID0gJy93b3Jrc3BhY2UvdnAtc3RvcmFnZS9sZWRnZXJtZXJnZScKCk5PVEVfVEVYVCA9ICIiIgojIyBUaGUgbWVyZ2UgcmVmcmVzaGVzIHRoZSBsZWRnZXIgb25jZQoKUm91bmQgMTQ4MjQgKHcyMiksIGZyb20gbWFpbi4gMTQ4MTAgZGVyaXZlcyB0aGUgbGVkZ2VyIHRleHQgYWdhaW4ganVzdCBiZWZvcmUgdGhlIGNvbW1pdCwgd2hpY2ggY2xvc2VkIHRoZSBnYXRlLCB0aGUgc2FtcGxlIGFuZAp0aGUgcm91bmQncyBvd24gdGVzdC4gT25lIHdpbmRvdyBpcyBsZWZ0OiB0aGUgY29tbWl0IHRvIHRoZSBtZXJnZSAtIHRoZSBwdWxsIHJlcXVlc3QsIHRoZSBQYWdlcyBjaGVjaywgdGhlIDQwNSByZXRyaWVzLiBBIHJvdyB0aGF0CmxhbmRzIGluIHRob3NlIHRoaXJ0eSB0byBzaXh0eSBzZWNvbmRzIGlzIGluIG5laXRoZXIgY29weSwgYW5kIHRoZSBtZXJnZSBkZWxldGVzIGl0LiBUaGF0IGlzIHRoZSB3aW5kb3cgdGhhdCB0b29rIDE0Nzk4J3Mgcm93LgoKSW1tZWRpYXRlbHkgYmVmb3JlIHRoZSBmaXJzdCBtZXJnZSBhc2sgdGhlIHRleHQgaXMgZGVyaXZlZCBvbmNlIG1vcmUsIGFuZCB3aGVuIGl0IGNoYW5nZWQgdGhlIGJyYW5jaCBoZWFkIGlzIHJlYnVpbHQgd2l0aCB0aGUgZnJlc2gKcmVjb3JkIC0gdGhlIHNhbWUgc2hhcGUgYXMgdGhlIHZlcnNpb24gYmxvYiwgYSBibG9iLCBhIHRyZWUgb3ZlciB0aGUgb2xkIG9uZSwgYSBjb21taXQgb24gdGhlIG9sZCBoZWFkLCBhbmQgdGhlIGJyYW5jaCBtb3ZlZCB0byBpdC4KVGhlIHJlZnJlc2ggcnVucyBvbmNlIGFuZCBuZXZlciBhZ2FpbjogYSBtZXJnZSByZWZ1c2VkIGFmdGVyIGEgcmVmcmVzaCBpcyByZWZ1c2VkIGZvciBtYWluJ3Mgb3duIHJlYXNvbnMsIGFuZCBhIHNlY29uZCByZWJ1aWxkIG9uIGEKZmxlZXQgdGhhdCBsYW5kcyBldmVyeSBuaW5ldHkgc2Vjb25kcyBpcyBhIGxvb3AuIEEgcmVmcmVzaCB0aGF0IHdvdWxkIGRyb3AgYSByb3cgaXMgcmVmdXNlZCBiZWZvcmUgYW55dGhpbmcgaXMgcmVidWlsdCwgc28gdGhlCnJlY29yZCBpcyBuZXZlciByZWZyZXNoZWQgaW50byBhIGxvc3MuCgpUaGF0IGNsb3NlcyB0aGUgbGFzdCBsZWRnZXIgd2luZG93LiBUaGUgcmVjb3JkIGlzIG5vdyBkZXJpdmVkIGZyb20gdGhlIG5ld2VzdCBtYWluIGF0IHRocmVlIHBvaW50cyAtIGJlZm9yZSB0aGUgZ2F0ZSwgYmVmb3JlIHRoZQpjb21taXQgYW5kIGJlZm9yZSB0aGUgbWVyZ2UgLSBhbmQgZWFjaCBkZXJpdmF0aW9uIHJlZnVzZXMgdG8gZHJvcCBhIHJvdy4KIiIiCgoKZGVmIHNoKCphKToKICAgIHJldHVybiBzdWJwcm9jZXNzLnJ1bihsaXN0KGEpLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpCgoKZGVmIHdyaXRlKHBhdGgsIHRleHQpOgogICAgd2l0aCBvcGVuKHBhdGgsICd3JywgZW5jb2Rpbmc9J3V0Zi04JywgbmV3bGluZT0nXG4nKSBhcyBmaDoKICAgICAgICBmaC53cml0ZSh0ZXh0KQoKCkJBU0UgPSBvcy5lbnZpcm9uLmdldCgnVlBfQkFTRScpIG9yIHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ29yaWdpbi9tYWluJykuc3Rkb3V0LnN0cmlwKCkKc2goJ2dpdCcsICdyZXNldCcsICctLWhhcmQnLCBCQVNFKQppZiBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdIRUFEJykucmV0dXJuY29kZSAhPSAwOgogICAgcHJpbnQoJ3ByZXA6IGNvdWxkIG5vdCByZXNldCB0byAnICsgQkFTRSwgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKaWYgb3MucGF0aC5leGlzdHMoUEFUQ0gpOgogICAgb3MucmVtb3ZlKFBBVENIKQoKbGl2ZSA9IG9wZW4oTEFORF9QWSwgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCgpCTE9CID0gJycnZGVmIHJlZnJlc2hfbGVkZ2VyX2Jsb2IodG9rLCBicmFuY2gsIG1lc3NhZ2UsIHRleHQpOgogICAgIiIiUmVidWlsZCBhIGxhbmRlZCBicmFuY2gncyBoZWFkIHdpdGggYHRleHRgIGFzIHJvdW5kcy9OVU1CRVJTLm1kLCBhbmQgcmV0dXJuIHRoZSBuZXcgY29tbWl0IHNoYS4KCiAgICBSb3VuZCAxNDgyNCAodzIyKSwgZnJvbSBtYWluOiB0aGUgbGVkZ2VyIHRleHQgaXMgZGVyaXZlZCBiZWZvcmUgdGhlIGNvbW1pdCwgYW5kIGEgcm93IHRoYXQgbGFuZHMgYmV0d2VlbiB0aGUgY29tbWl0IGFuZCB0aGUKICAgIG1lcmdlIGlzIGluIG5laXRoZXIgY29weSAtIHRoZSBsYXN0IHRoaXJ0eSB0byBzaXh0eSBzZWNvbmRzIG9mIGEgbGFuZGluZywgdGhlIG9ubHkgd2luZG93IGxlZnQgYWZ0ZXIgMTQ4MTAuIFRoZSBicmFuY2ggaGVhZCBpcwogICAgcmVidWlsdCB0aGUgd2F5IHRoZSB2ZXJzaW9uIGJsb2IgaXM6IGEgYmxvYiwgYSB0cmVlIG92ZXIgdGhlIG9sZCBvbmUsIGEgY29tbWl0IG9uIHRoZSBvbGQgaGVhZCwgYW5kIHRoZSBicmFuY2ggbW92ZWQgdG8gaXQuCiAgICBUaGUgd29ya3RyZWUgaXMgdW50b3VjaGVkOyB0aGlzIGlzIHRoZSBjb21taXQgdGhlIG1lcmdlIHdpbGwgY2FycnkuCiAgICAiIiIKICAgIHJlZiA9IGFwaSgnR0VUJywgJy9yZXBvcy8lcy9naXQvcmVmL2hlYWRzLyVzJyAlIChSRVBPLCBicmFuY2gpLCB0b2s9dG9rKQogICAgaGVhZCA9IHJlZlsnb2JqZWN0J11bJ3NoYSddCiAgICBjb21taXQgPSBhcGkoJ0dFVCcsICcvcmVwb3MvJXMvZ2l0L2NvbW1pdHMvJXMnICUgKFJFUE8sIGhlYWQpLCB0b2s9dG9rKQogICAgYmxvYiA9IGFwaSgnUE9TVCcsICcvcmVwb3MvJXMvZ2l0L2Jsb2JzJyAlIFJFUE8sIHsnY29udGVudCc6IHRleHQsICdlbmNvZGluZyc6ICd1dGYtOCd9LCB0b2s9dG9rKQogICAgdHJlZSA9IGFwaSgnUE9TVCcsICcvcmVwb3MvJXMvZ2l0L3RyZWVzJyAlIFJFUE8sCiAgICAgICAgICAgICAgIHsnYmFzZV90cmVlJzogY29tbWl0Wyd0cmVlJ11bJ3NoYSddLAogICAgICAgICAgICAgICAgJ3RyZWUnOiBbeydwYXRoJzogTEVER0VSLCAnbW9kZSc6ICcxMDA2NDQnLCAndHlwZSc6ICdibG9iJywgJ3NoYSc6IGJsb2JbJ3NoYSddfV19LCB0b2s9dG9rKQogICAgbWFkZSA9IGFwaSgnUE9TVCcsICcvcmVwb3MvJXMvZ2l0L2NvbW1pdHMnICUgUkVQTywKICAgICAgICAgICAgICAgeydtZXNzYWdlJzogbWVzc2FnZSwgJ3RyZWUnOiB0cmVlWydzaGEnXSwgJ3BhcmVudHMnOiBbaGVhZF19LCB0b2s9dG9rKQogICAgYXBpKCdQQVRDSCcsICcvcmVwb3MvJXMvZ2l0L3JlZnMvaGVhZHMvJXMnICUgKFJFUE8sIGJyYW5jaCksIHsnc2hhJzogbWFkZVsnc2hhJ10sICdmb3JjZSc6IFRydWV9LCB0b2s9dG9rKQogICAgcmV0dXJuIG1hZGVbJ3NoYSddCgoKZGVmIG1lcmdlX3dpdGhfbGVkZ2VyX3JlZnJlc2gobWVyZ2Vfb25jZSwgcHVsbCwgcHJfdGl0bGUsIHJlZnJlc2gsIHNsZWVwPU5vbmUsIHBhdXNlcz0oMywgOCkpOgogICAgIiIiUmVmcmVzaCB0aGUgcmVjb3JkIG9uY2UsIHRoZW4gYXNrIGZvciB0aGUgbWVyZ2UgLSBhbmQgbmV2ZXIgcmVmcmVzaCBhZ2Fpbi4KCiAgICBSb3VuZCAxNDgyNCAodzIyKSwgZnJvbSBtYWluOiB0aGUgcmVmcmVzaCBpcyBjYWxsZWQgZXhhY3RseSBvbmNlLCBpbW1lZGlhdGVseSBiZWZvcmUgdGhlIGZpcnN0IGFzay4gQSBtZXJnZSB0aGF0IGlzIHJlZnVzZWQKICAgIGFmdGVyIGEgcmVmcmVzaCBpcyByZWZ1c2VkIGZvciBtYWluJ3Mgb3duIHJlYXNvbnMsIGFuZCByZWZyZXNoaW5nIGFnYWluIG9uIGV2ZXJ5IHJlZnVzYWwgd291bGQgbG9vcCBvbiBhIGZsZWV0IHRoYXQgbGFuZHMgZXZlcnkKICAgIG5pbmV0eSBzZWNvbmRzLiBBIHJlZnJlc2ggdGhhdCByYWlzZXMgaXMgcmVwb3J0ZWQgYW5kIHRoZSBtZXJnZSBnb2VzIGFoZWFkIHdpdGggdGhlIHRleHQgZGVyaXZlZCBiZWZvcmUgdGhlIGNvbW1pdDogdGhlCiAgICBwb3N0LW1lcmdlIGF1ZGl0IG5hbWVzIHRoZSByb3cgcmF0aGVyIHRoYW4gdGhlIGxhbmRpbmcgZHlpbmcgYXQgdGhlIGxhc3Qgc3RlcC4KICAgICIiIgogICAgaWYgcmVmcmVzaCBpcyBub3QgTm9uZToKICAgICAgICB0cnk6CiAgICAgICAgICAgIHJlZnJlc2goKQogICAgICAgIGV4Y2VwdCBFeGNlcHRpb24gYXMgZToKICAgICAgICAgICAgcHJpbnQoJ2xhbmQ6IHRoZSBsZWRnZXIgY291bGQgbm90IGJlIHJlZnJlc2hlZCBhdCBtZXJnZSB0aW1lICglcyksIHNvIHRoaXMgbWVyZ2UgY2FycmllcyB0aGUgdGV4dCBkZXJpdmVkIGJlZm9yZSAnCiAgICAgICAgICAgICAgICAgICd0aGUgY29tbWl0JyAlIGUpCiAgICByZXR1cm4gbWVyZ2Vfd2l0aF80MDVfYmFja29mZihtZXJnZV9vbmNlLCBwdWxsLCBwcl90aXRsZSwgc2xlZXA9c2xlZXAsIHBhdXNlcz1wYXVzZXMpCgoKZGVmIHJlZnJlc2hfdmVyc2lvbl9ibG9iKGFyZ3MsIHJvb3QsIHZlcnNpb25lZCk6JycnLnJlcGxhY2UoJzE0ODI0JywgTikKCmFuY2hvcl9ibG9iID0gJ2RlZiByZWZyZXNoX3ZlcnNpb25fYmxvYihhcmdzLCByb290LCB2ZXJzaW9uZWQpOicKaWYgbGl2ZS5jb3VudChhbmNob3JfYmxvYikgIT0gMToKICAgIHByaW50KCdwcmVwOiB0aGUgcmVmcmVzaF92ZXJzaW9uX2Jsb2IgYW5jaG9yIGlzIG5vdCB0aGVyZSBleGFjdGx5IG9uY2UnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQpsaXZlID0gbGl2ZS5yZXBsYWNlKGFuY2hvcl9ibG9iLCBCTE9CLCAxKQoKYW5jaG9yX29uY2UgPSAiIiIgICAgZGVmIG1lcmdlX29uY2UocHVsbCwgcHJfdGl0bGUpOgogICAgICAgIHJldHVybiBhcGkoJ1BVVCcsICcvcmVwb3MvJXMvcHVsbHMvJXMvbWVyZ2UnICUgKFJFUE8sIHB1bGxbJ251bWJlciddKSwKICAgICAgICAgICAgICAgICAgIHsnbWVyZ2VfbWV0aG9kJzogJ21lcmdlJywgJ2NvbW1pdF90aXRsZSc6ICdNZXJnZSBwdWxsIHJlcXVlc3Q6ICcgKyBwcl90aXRsZX0sIHRvaz10b2spIiIiCmFkZF9vbmNlID0gYW5jaG9yX29uY2UgKyAiIiIKCiAgICBfTEVER0VSX1JFRlJFU0hFRCA9IHsnZG9uZSc6IEZhbHNlfQoKICAgIGRlZiByZWZyZXNoX2xlZGdlcl9hdF9tZXJnZSgpOgogICAgICAgIFwiXCJcIkRlcml2ZSB0aGUgbGVkZ2VyIHRleHQgb25jZSBtb3JlLCBqdXN0IGJlZm9yZSB0aGUgbWVyZ2UsIGFuZCByZWJ1aWxkIHRoZSBicmFuY2ggaGVhZCB3aXRoIGl0LgoKICAgICAgICBSb3VuZCAxNDgyNCAodzIyKSwgZnJvbSBtYWluIGFuZCAxNDc5OCdzIHJvdzogdGhlIHRleHQgZGVyaXZlZCBiZWZvcmUgdGhlIGNvbW1pdCBpcyBhIHNuYXBzaG90IG9mIG1haW4gZnJvbSBiZWZvcmUgdGhlCiAgICAgICAgcHVsbCByZXF1ZXN0IGFuZCB0aGUgbWVyZ2UgcmV0cmllcywgc28gYSByb3cgdGhhdCBsYW5kcyBpbiB0aG9zZSBzZWNvbmRzIGlzIGluIG5laXRoZXIgY29weSBhbmQgdGhlIG1lcmdlIGRlbGV0ZXMgaXQuIFRoaXMKICAgICAgICBydW5zIG9uY2UgLSB0aGUgZmxhZyBpcyBzZXQgYmVmb3JlIHRoZSB3b3JrLCBzbyBhIHJlZnVzZWQgbWVyZ2UgY2Fubm90IHJlZnJlc2ggYSBzZWNvbmQgdGltZSAtIGFuZCBhIHJlZnJlc2ggdGhhdCB3b3VsZAogICAgICAgIGRyb3AgYSByb3cgc3RvcHMgdGhlIGxhbmRpbmcgaW5zdGVhZCBvZiByZWJ1aWxkaW5nLgogICAgICAgIFwiXCJcIgogICAgICAgIGlmIF9MRURHRVJfUkVGUkVTSEVEWydkb25lJ10gb3Igbm90IF9udW1iZXI6CiAgICAgICAgICAgIHJldHVybiBGYWxzZQogICAgICAgIF9MRURHRVJfUkVGUkVTSEVEWydkb25lJ10gPSBUcnVlCiAgICAgICAgY3VycmVudCA9IGdsb2JhbHMoKS5nZXQoJ19MRURHRVJfVEVYVCcpCiAgICAgICAgaWYgbm90IGN1cnJlbnQ6CiAgICAgICAgICAgIHJldHVybiBGYWxzZQogICAgICAgIF9ub3csIF9jaGFuZ2VkLCBfbG9zdCA9IHJlZnJlc2hfbGVkZ2VyX3RleHQoCiAgICAgICAgICAgIHJvb3QsIF9udW1iZXIsIF9sYW5lLCBfdGl0bGUsCiAgICAgICAgICAgIF9kZWNsYXJlZF9kZWxldGlvbnMgfCBkZWNsYXJlZF9yb3dfZGVsZXRpb25zKGFyZ3MucGF0Y2gsIHJvb3QpLCBfZGVjbGFyZWRfcmVwbGFjZW1lbnRzLCBjdXJyZW50KQogICAgICAgIGlmIF9sb3N0OgogICAgICAgICAgICBzdG9wKDYsICd0aGUgbGVkZ2VyIHRleHQgZGVyaXZlZCBhZ2FpbiBhdCBtZXJnZSB0aW1lIHdvdWxkIGRyb3AgdGhlIHJvdyhzKSAlcyB0aGF0IHRoZSBjb21taXR0ZWQgdGV4dCBjYXJyaWVzLCBzbyAnCiAgICAgICAgICAgICAgICAgICAgJ25vdGhpbmcgd2FzIG1lcmdlZDogdGhlIHJlY29yZCBpcyBuZXZlciByZWZyZXNoZWQgaW50byBhIGxvc3MuJyAlICcsICcuam9pbihfbG9zdCkpCiAgICAgICAgaWYgbm90IF9jaGFuZ2VkOgogICAgICAgICAgICByZXR1cm4gRmFsc2UKICAgICAgICBfbWFkZSA9IHJlZnJlc2hfbGVkZ2VyX2Jsb2IodG9rLCBhcmdzLmJyYW5jaCwgb3BlbihhcmdzLm1lc3NhZ2VfZmlsZSwgZW5jb2Rpbmc9J3V0ZjgnKS5yZWFkKCkuc3RyaXAoKSwgX25vdykKICAgICAgICBnbG9iYWxzKClbJ19MRURHRVJfVEVYVCddID0gX25vdwogICAgICAgIHByaW50KCdsYW5kOiB0aGUgbGVkZ2VyIHRleHQgaXMgZGVyaXZlZCBhZ2FpbiBhdCBtZXJnZSB0aW1lLCBhbmQgdGhlIGJyYW5jaCBoZWFkIGlzIHJlYnVpbHQgd2l0aCBpdCBhcyAlcywgc28gdGhlIG1lcmdlICcKICAgICAgICAgICAgICAnY2FycmllcyB0aGUgcm93KHMpIHRoYXQgbGFuZGVkIGJldHdlZW4gdGhlIGNvbW1pdCBhbmQgbm93JyAlIF9tYWRlWzo4XSwgZmx1c2g9VHJ1ZSkKICAgICAgICByZXR1cm4gVHJ1ZSIiIi5yZXBsYWNlKCcxNDgyNCcsIE4pCmlmIGxpdmUuY291bnQoYW5jaG9yX29uY2UpICE9IDE6CiAgICBwcmludCgncHJlcDogdGhlIG1lcmdlX29uY2UgYW5jaG9yIGlzIG5vdCB0aGVyZSBleGFjdGx5IG9uY2UnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQpsaXZlID0gbGl2ZS5yZXBsYWNlKGFuY2hvcl9vbmNlLCBhZGRfb25jZSwgMSkKCmZvciBvbGQsIG5ldyBpbiAoKCJtZXJnZSA9IG1lcmdlX3dpdGhfNDA1X2JhY2tvZmYobWVyZ2Vfb25jZSwgcHIsIHRpdGxlKSIsCiAgICAgICAgICAgICAgICAgICJtZXJnZSA9IG1lcmdlX3dpdGhfbGVkZ2VyX3JlZnJlc2gobWVyZ2Vfb25jZSwgcHIsIHRpdGxlLCByZWZyZXNoX2xlZGdlcl9hdF9tZXJnZSkiKSwpOgogICAgaWYgbGl2ZS5jb3VudChvbGQpICE9IDI6CiAgICAgICAgcHJpbnQoJ3ByZXA6IGV4cGVjdGVkIDIgbWVyZ2UgY2FsbCBzaXRlcywgZm91bmQgJWQnICUgbGl2ZS5jb3VudChvbGQpLCBmaWxlPXN5cy5zdGRlcnIpCiAgICAgICAgc3lzLmV4aXQoMSkKICAgIGxpdmUgPSBsaXZlLnJlcGxhY2Uob2xkLCBuZXcpCgp3cml0ZShMQU5EX1BZLCBsaXZlKQpwcmludCgncHJlcDogdGhlIG1lcmdlIHJlZnJlc2hlcyB0aGUgbGVkZ2VyIG9uY2UnKQoKZ3VhcmQgPSBvcGVuKG9zLnBhdGguam9pbihTUkMsICdndWFyZC50ZXN0LmNqcycpLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkucmVwbGFjZSgnMTQ4MjQnLCBOKQp3cml0ZShHVUFSRCwgZ3VhcmQpCgpub3RlID0gb3BlbihOT1RFLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkKd3JpdGUoTk9URSwgbm90ZS5yc3RyaXAoJ1xuJykgKyAnXG4nICsgTk9URV9URVhULnJlcGxhY2UoJzE0ODI0JywgTikpCgppbmRleCA9IG9wZW4oJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQpyb3cgPSByZS5zZWFyY2gocidcW3cyMlwubWRcXVwobGFuZS1ub3Rlcy93MjJcLm1kXCkgXHwgKFxkKykgXHwnLCBpbmRleCkKaWYgbm90IHJvdzoKICAgIHByaW50KCdwcmVwOiBubyB3MjIgcm93IGluIGRvY3MvbGFuZS1ub3Rlcy5tZCAtIHJlYWQgaXQnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQppbmRleCA9IGluZGV4Wzpyb3cuc3RhcnQoMSldICsgc3RyKGludChyb3cuZ3JvdXAoMSkpICsgMSkgKyBpbmRleFtyb3cuZW5kKDEpOl0Kd3JpdGUoJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIGluZGV4KQoKYmFzZSA9IHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5zdGRvdXQuc3RyaXAoKQpmaWxlcyA9IFtMQU5EX1BZLCBHVUFSRCwgTk9URSwgJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIFBSRVAsIExBTkRdCnIgPSBzaCgncHl0aG9uMycsICdzY3JpcHRzL21rcGF0Y2gucHknLCBQQVRDSCwgYmFzZSwgKmZpbGVzKQpzeXMuc3Rkb3V0LndyaXRlKHIuc3Rkb3V0KQppZiByLnJldHVybmNvZGUgIT0gMDoKICAgIHN5cy5zdGRlcnIud3JpdGUoci5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQpwcmludCgnYmFzZSAnICsgYmFzZSkKcHJpbnQoJ2ZpbGVzICcgKyAnICcuam9pbihmaWxlcyArIFtQQVRDSF0pKQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14824.py') or '.', exist_ok=True)
io.open('scripts/prep-14824.py', 'w', encoding='utf-8', newline='\n').write(F4)
F5 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDgyNCAodzIyKSBsYW5kaW5nOiB0aGUgbWVyZ2UgcmVmcmVzaGVzIHRoZSBsZWRnZXIgb25jZS4Kc2V0IC11ClJFUE89JHsxOi0ke1ZQX1JFUE86LSRQV0R9fQpjZCAiJFJFUE8iIHx8IGV4aXQgMQpleHBvcnQgVlBfQ0FMTF9CVURHRVQ9OTAwIFZQX0xBTkRfUkVFWEVDPTEgVlBfTE9DS19XQUlUPTYwMCBQWVRIT05ET05UV1JJVEVCWVRFQ09ERT0xCmV4cG9ydCBHSVRfQVVUSE9SX05BTUU9YmhlZGFuaWtoaWxrdW1hci1jb2RlCmV4cG9ydCBHSVRfQVVUSE9SX0VNQUlMPTIyNjY0OTAxNytiaGVkYW5pa2hpbGt1bWFyLWNvZGVAdXNlcnMubm9yZXBseS5naXRodWIuY29tCmV4cG9ydCBHSVRfQ09NTUlUVEVSX05BTUU9YmhlZGFuaWtoaWxrdW1hci1jb2RlCmV4cG9ydCBHSVRfQ09NTUlUVEVSX0VNQUlMPTIyNjY0OTAxNytiaGVkYW5pa2hpbGt1bWFyLWNvZGVAdXNlcnMubm9yZXBseS5naXRodWIuY29tCk49JHtMQU5EX05VTUJFUjotMTQ4MjR9CkJBU0U9JChnaXQgcmV2LXBhcnNlIEhFQUQpCmNhdCA+IC90bXAvbXNnJE4gPDwnTVNHJwpSb3VuZCAxNDgyNCAodzIyKTogdGhlIG1lcmdlIHJlZnJlc2hlcyB0aGUgbGVkZ2VyIG9uY2UKTVNHCmNwIC90bXAvbXNnJE4gL3RtcC90aXRsZSROCmNhdCA+IC90bXAvYm9keSROIDw8J0JPRFknClRvb2xpbmcgcm91bmQ6IHRoZSBtZXJnZSByZWZyZXNoZXMgdGhlIGxlZGdlciBvbmNlLiBObyB1c2VyLWZhY2luZyBjaGFuZ2UuCgoxNDgxMCBkZXJpdmVzIHRoZSBsZWRnZXIgdGV4dCBhZ2FpbiBqdXN0IGJlZm9yZSB0aGUgY29tbWl0LCB3aGljaCBjbG9zZWQgdGhlIGdhdGUsIHRoZSBzYW1wbGUgYW5kIHRoZSByb3VuZCdzIG93biB0ZXN0LiBPbmUgd2luZG93CndhcyBsZWZ0OiB0aGUgY29tbWl0IHRvIHRoZSBtZXJnZSAtIHRoZSBwdWxsIHJlcXVlc3QsIHRoZSBQYWdlcyBjaGVjaywgdGhlIDQwNSByZXRyaWVzLiBBIHJvdyB0aGF0IGxhbmRzIGluIHRob3NlIHRoaXJ0eSB0byBzaXh0eQpzZWNvbmRzIGlzIGluIG5laXRoZXIgY29weSwgYW5kIHRoZSBtZXJnZSBkZWxldGVzIGl0LiBUaGF0IGlzIHRoZSB3aW5kb3cgdGhhdCB0b29rIDE0Nzk4J3Mgcm93LgoKSW1tZWRpYXRlbHkgYmVmb3JlIHRoZSBmaXJzdCBtZXJnZSBhc2sgdGhlIHRleHQgaXMgZGVyaXZlZCBvbmNlIG1vcmUsIGFuZCB3aGVuIGl0IGNoYW5nZWQgdGhlIGJyYW5jaCBoZWFkIGlzIHJlYnVpbHQgd2l0aCB0aGUgZnJlc2gKcmVjb3JkIC0gdGhlIHNhbWUgc2hhcGUgYXMgdGhlIHZlcnNpb24gYmxvYjogYSBibG9iLCBhIHRyZWUgb3ZlciB0aGUgb2xkIG9uZSwgYSBjb21taXQgb24gdGhlIG9sZCBoZWFkLCBhbmQgdGhlIGJyYW5jaCBtb3ZlZCB0byBpdC4KVGhlIHJlZnJlc2ggcnVucyBvbmNlIGFuZCBuZXZlciBhZ2FpbjogYSBtZXJnZSByZWZ1c2VkIGFmdGVyIGEgcmVmcmVzaCBpcyByZWZ1c2VkIGZvciBtYWluJ3Mgb3duIHJlYXNvbnMsIGFuZCBhIHNlY29uZCByZWJ1aWxkIG9uIGEKZmxlZXQgdGhhdCBsYW5kcyBldmVyeSBuaW5ldHkgc2Vjb25kcyBpcyBhIGxvb3AuIEEgcmVmcmVzaCB0aGF0IHdvdWxkIGRyb3AgYSByb3cgc3RvcHMgdGhlIGxhbmRpbmcgYmVmb3JlIGFueXRoaW5nIGlzIHJlYnVpbHQsIHNvCnRoZSByZWNvcmQgaXMgbmV2ZXIgcmVmcmVzaGVkIGludG8gYSBsb3NzLCBhbmQgYSByZWZyZXNoIHRoYXQgcmFpc2VzIGlzIHJlcG9ydGVkIHdoaWxlIHRoZSBtZXJnZSBnb2VzIGFoZWFkLgoKUmVkLWZpcnN0OiB0aGUgZ3VhcmQgaXMgcmVkIG9uIHRoZSBiYXNlICh0aGUgd3JhcHBlciBkb2VzIG5vdCBleGlzdCB0aGVyZSkgYW5kIGdyZWVuIG9uIHRoaXMgdHJlZS4KQk9EWQpweXRob24zIHNjcmlwdHMvbGFuZC5weSAtLXRvb2xpbmcgLS1ndWFyZHMtc3Vic2V0IC0tbGFuZSB3MjIgLS1icmFuY2ggdzIyL3JvdW5kLSROIC0tYmFzZSAiJEJBU0UiIFwKICAtLW1lc3NhZ2UtZmlsZSAvdG1wL21zZyROIC0tdGl0bGUtZmlsZSAvdG1wL3RpdGxlJE4gLS1ib2R5LWZpbGUgL3RtcC9ib2R5JE4gXAogIC0tZmlsZXMgc2NyaXB0cy9sYW5kLnB5IFwKICAgIHRlc3RzL3JvdW5kJE4tdGhlLW1lcmdlLXJlZnJlc2hlcy10aGUtbGVkZ2VyLW9uY2UudGVzdC5janMgZG9jcy9sYW5lLW5vdGVzL3cyMi5tZCBkb2NzL2xhbmUtbm90ZXMubWQgXAogICAgc2NyaXB0cy9wYXRjaC0kTi5weSBzY3JpcHRzL3ByZXAtJE4ucHkgc2NyaXB0cy9sYW5kLSROLnNoIFwKICAtLXBhdGNoIHNjcmlwdHMvcGF0Y2gtJE4ucHkgXAogIC0tdGVzdCB0ZXN0cy9yb3VuZCROLXRoZS1tZXJnZS1yZWZyZXNoZXMtdGhlLWxlZGdlci1vbmNlLnRlc3QuY2pzIFwKICAtLXByZXAgIlZQX05VTT0kTiBweXRob24zIHNjcmlwdHMvcHJlcC0kTi5weSIgLS1yZXBvLWRpciAiJFJFUE8iID4gL3RtcC9sYW5kJE4ubG9nIDI+JjEK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14824.sh') or '.', exist_ok=True)
io.open('scripts/land-14824.sh', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
                    merge = merge_with_405_backoff(merge_once, pr, title)
        merge = merge_with_405_backoff(merge_once, pr, title)
| [w22.md](lane-notes/w22.md) | 31 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
