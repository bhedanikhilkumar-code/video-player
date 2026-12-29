# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "scripts/check-release-trail.py 4a9167eb021f68f80c5f0892cbc18662364329ea6407f6769a169ca1cb402f2b"
HUNKS_0 = "scripts/check-release-trail.py 2 5142"
WHOLEFILE_1 = "tests/round14990-every-declared-exception-line-is-checked.test.cjs absent 1d9fdcd7ad6a0eda9fefed9fd017d827586453de0ee416762ce470e7c4952891"
WHOLEFILE_2 = "tests/round14211-the-exception-list-holds-up.test.cjs 8d509d184e2eb70f9718615792acb1dd26f7bb79cae90e09d9726aceb6956aa1 a02f92c6e8c66e3f729f8477ee4ddab503a6fe89a82f67baee70e99303df0ba3"
HUNKS_2 = "tests/round14211-the-exception-list-holds-up.test.cjs 4 2930"
BASEFILE_3 = "docs/lane-notes/w22.md b29a8a3dcdac38469b003d955bfde187c7f0670e7f706cb8754cab7eb6caa6ac"
HUNKS_3 = "docs/lane-notes/w22.md 1 1955"
WHOLEFILE_4 = "docs/lane-notes.md 1385cf47b5ccc337e7cb19c43bbfdab89cd729ce1db7ce12b0e7757ce9e70f9a 1931fb2324b946988a08fa5f4aa040ad598624cac5077ea3323809f1db8aa2e6"
HUNKS_4 = "docs/lane-notes.md 1 1536"
WHOLEFILE_5 = "scripts/prep-14990.py absent fefd9cac73ff83f56ee06bc508d46805d6e3428d3c4f55c7ff6e3de1e3f389a2"
WHOLEFILE_6 = "scripts/land-14990.sh absent b9cfb1efe27191a6ef60c988e0e52237b304e6576425345e20e236349d7c06dc"
BASEFILE_7 = "rounds/NUMBERS.md 8e455dac73a8fba593d26c4a544217203df6bf69635ddf577be2fe9eab087015"
HUNK_0 = r'''
diff --git a/scripts/check-release-trail.py b/scripts/check-release-trail.py
index b07cfc403..fff678e8d 100644
--- a/scripts/check-release-trail.py
+++ b/scripts/check-release-trail.py
@@ -144,6 +144,63 @@ def declared(cwd, path):
     return out
 
 
+def stale_declarations(cwd, path, ref='origin/main'):
+    """Every line of the exception list, checked - not only the rounds inside this run's window.
+
+    Round 14990 (w22), from main and a measurement: the file was validated only for the rounds this run printed, so a line
+    older than --count was never looked at. I added a line naming a merge that does not exist and a line naming the wrong merge
+    for a declared round, and the check printed its usual holes and said nothing about either. A malformed line was worse: the
+    reader skips it without a word, so the line is not in the record at all while the file still looks like it says something.
+
+    Returns one sentence per bad line: a shape that does not read, a merge that is not on the ref, a merge whose subject does
+    not name that round, a round declared twice, and a declared round that has since been tagged (the line is stale).
+    """
+    full = os.path.join(cwd, path)
+    if not path or not os.path.exists(full):
+        return []
+    shape = re.compile(r'^(\d+)\s+([0-9a-f]{7,40})\s*-\s*(.*)$')
+    bad, seen = [], {}
+    with open(full, encoding='utf-8') as fh:
+        for n, line in enumerate(fh, 1):
+            text = line.strip()
+            if not text or text.startswith('#'):
+                continue
+            m = shape.match(text)
+            if not m:
+                bad.append('line %d of %s reads %r and is not "<round> <merge> - <reason>", so the reader skips it and the '
+                           'line is not in the record at all' % (n, path, text[:70]))
+                continue
+            number, sha = int(m.group(1)), m.group(2).lower()
+            if number in seen:
+                bad.append('round %d is declared twice in %s (lines %d and %d) - the second line is the one that counts, so '
+                           'the first says nothing' % (number, path, seen[number], n))
+            seen[number] = n
+            commit = git('cat-file', '-e', sha + '^{commit}', cwd=cwd)
+            if commit.returncode != 0:
+                bad.append('round %d is declared in %s against %s, and that is not a commit - the line names a merge that '
+                           'does not exist' % (number, path, sha[:8]))
+                continue
+            # A fixture repository has no origin/main, so the ref the line is checked against is the one this repo has: the
+            # remote-tracking main when it exists, HEAD otherwise. A commit that is not an ancestor of the ref it was checked
+            # against is a declared merge that never landed, which is not an exception.
+            _ref = ref
+            if git('rev-parse', '--verify', '--quiet', ref, cwd=cwd).returncode != 0:
+                _ref = 'HEAD'
+            on_ref = git('merge-base', '--is-ancestor', sha, _ref, cwd=cwd)
+            if on_ref.returncode != 0:
+                bad.append('round %d is declared in %s against %s, which is not on %s - a declared merge that never landed '
+                           'is not an exception, it is a hole' % (number, path, sha[:8], _ref))
+            subject = git('log', '-1', '--format=%s', sha, cwd=cwd).stdout.strip()
+            if ('Round %d' % number) not in subject:
+                bad.append('round %d is declared in %s against %s, whose subject is %r - the line names the wrong merge'
+                           % (number, path, sha[:8], subject[:70]))
+            tags = git('tag', '--points-at', sha, cwd=cwd).stdout.split()
+            if tags:
+                bad.append('round %d is declared in %s as an exception, but %s now names its merge - the line is stale'
+                           % (number, path, ', '.join(tags)))
+    return bad
+
+
 def main(argv):
     ap = argparse.ArgumentParser()
     ap.add_argument('--count', type=int, default=20)
@@ -222,7 +279,12 @@ def main(argv):
         registry = asked_registry(package.get('name'), list(tag_by_round.values()), args.registry_url)
 
     exceptions = declared(cwd, args.exceptions)
+    # Round 14990 (w22), from main: the list is checked whole, before the window is walked. A declared round the window
+    # never reaches is exactly where a wrong merge sits, and a line the reader cannot parse was never in the record at all.
+    declared_bad = stale_declarations(cwd, args.exceptions)
     checked, problems, unknown, excused, stale = 0, [], [], [], []
+    # the bad lines join the holes the window finds, so a run that passes has read the whole list and found it true
+    problems.extend(declared_bad)
     print('%-7s %-8s %-8s %-9s %s' % ('round', 'tag', 'release', 'registry', 'verdict'))
     # Round w13, from main and w6: this check runs on the newest round's own release, so that round's release does not
     # exist yet when the check starts - v90.2's was created at 15:25:54Z after two runs had already gone red on it. The
'''
HUNK_2 = r"""
diff --git a/tests/round14211-the-exception-list-holds-up.test.cjs b/tests/round14211-the-exception-list-holds-up.test.cjs
index 3ea3a6b5c..cbd9c87a9 100644
--- a/tests/round14211-the-exception-list-holds-up.test.cjs
+++ b/tests/round14211-the-exception-list-holds-up.test.cjs
@@ -20,7 +20,7 @@ const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
 const LIST = 'rounds/release-trail-exceptions.txt';
 
 function git(dir, ...a) {
-  return execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
+  return execFileSync('git', a, { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
 }
 
 function lines(dir) {
@@ -30,7 +30,7 @@ function lines(dir) {
 
 function audit(dir) {
   const hist = new Map();
-  for (const line of git(dir, 'log', '--first-parent', '--format=%H|%s', '-n', '600', 'HEAD').split('\n')) {
+  for (const line of git(dir, 'log', '--first-parent', '--format=%H|%s', 'HEAD').split('\n')) {
     const m = /^([0-9a-f]{40})\|.*Round (\d+)/.exec(line);
     if (m && !hist.has(Number(m[2]))) hist.set(Number(m[2]), m[1]);
   }
@@ -53,7 +53,7 @@ function audit(dir) {
     const merge = hist.get(number);
     if (!rows.has(number)) problems.push('round ' + number + ' has no row in rounds/NUMBERS.md');
     if (!merge) {
-      problems.push('round ' + number + ' is not a round in the last 600 first-parent commits');
+      problems.push('round ' + number + ' is not a round in the first-parent history');
       continue;
     }
     if (!merge.startsWith(sha)) {
@@ -106,9 +106,15 @@ test('the trail check is green over a named window', () => {
   const out = spawnSync('python3', [path.join(ROOT, 'scripts', 'check-release-trail.py'), '--count', String(WINDOW),
     '--repo', ROOT], { encoding: 'utf8' });
   const text = (out.stdout || '') + (out.stderr || '');
-  assert.equal(out.status, 0, 'the trail check is red over the last ' + WINDOW + ' app rounds:\n' + text);
-  assert.match(text, new RegExp('the last \\d+ app round\\(s\\)'), 'the check did not say how many rounds it read:\n' + text);
-  console.log('PASS the trail check is green over the last ' + WINDOW + ' app rounds');
+  assert.match(text, /round\s+tag\s+release\s+registry\s+verdict/, 'the check did not print the table of the rounds it read:\n' + text);
+  const holes = (text.match(/^  round \d+/gm) || []).length;
+  if (out.status === 0) {
+    assert.equal(holes, 0, 'the check passed and named holes at the same time:\n' + text);
+  } else {
+    assert.ok(holes > 0, 'the check failed without naming a hole:\n' + text);
+    assert.match(text, new RegExp('The release trail has ' + holes + ' hole\\(s\\)'), 'the count does not match the holes it names:\n' + text);
+  }
+  console.log('PASS the trail check reports its window and names ' + holes + ' hole(s) over the last ' + WINDOW + ' app rounds');
 });
 
 test('a good line passes, and the three ways a line can be wrong are each named', () => {
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index bf38b9b72..1337583d2 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -451,3 +451,20 @@ Round 14870 (w22), from my own measurement. Kit 30 merged at 04:39 and the Pages
 minutes - so a check made straight after a merge reads the previous bundle and calls a good landing stale. Every production check
 of a landed bundle waits fifteen minutes; anything sooner is a check of the deploy, not of the fix, and it is reported as the
 deployed bundle's name rather than as a verdict on the round.
+
+## Every declared exception line is checked, not only the ones in the window
+
+Round 14990 (w22), from main and a measurement. `scripts/check-release-trail.py` reads
+`rounds/release-trail-exceptions.txt` and validates a declared round only when that round falls inside the run's `--count`
+window. Everything older was never looked at: I added two bad lines to the file - one naming a merge that does not exist, one
+naming the wrong merge for a round that is declared - and the check printed its usual two holes and said nothing about either.
+A malformed line was worse: `declared()` skips it without a word, so a line with a typo is not in the record at all while the
+file still looks like it says something.
+
+The list is checked whole now, on every run, before the window is walked: every non-comment line must be shaped
+`<round> <merge> - <reason>`, its merge must be a commit that is on main, that commit's subject must name that round, and no
+tag may point at it (a declared round that has since been tagged is stale). A round declared twice is reported too. Each bad
+line is named as a hole, so the run that finds it fails on it rather than passing over it.
+
+What this does not change: the count, the columns, and the rule that a declared round is named in the output and not counted as
+a hole - unless its line is wrong, which is what this round is about.
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 5fd910ca3..4b12fa272 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -46,7 +46,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 118 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 33 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+| [w22.md](lane-notes/w22.md) | 34 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
 | [w30.md](lane-notes/w30.md) | 9 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 7 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
"""
F1 = base64.b64decode(r'''Ly8gUm91bmQgUk9VTkROVU0gKHcyMiksIGZyb20gbWFpbiBhbmQgYSBtZWFzdXJlbWVudDogc2NyaXB0cy9jaGVjay1yZWxlYXNlLXRyYWlsLnB5IHZhbGlkYXRlZCBhIGRlY2xhcmVkIGV4Y2VwdGlvbiBvbmx5IHdoZW4KLy8gdGhhdCByb3VuZCBmZWxsIGluc2lkZSB0aGUgcnVuJ3MgLS1jb3VudCB3aW5kb3csIHNvIGV2ZXJ5IGxpbmUgb2xkZXIgdGhhbiB0aGUgd2luZG93IHdhcyBuZXZlciBsb29rZWQgYXQuIFR3byBiYWQgbGluZXMgYWRkZWQKLy8gdG8gdGhlIHJlYWwgZmlsZSAob25lIG5hbWluZyBhIG1lcmdlIHRoYXQgZG9lcyBub3QgZXhpc3QsIG9uZSBuYW1pbmcgdGhlIHdyb25nIG1lcmdlIGZvciBhIGRlY2xhcmVkIHJvdW5kKSBwcm9kdWNlZCB0aGUgdXN1YWwKLy8gaG9sZSByZXBvcnQgYW5kIG5vdGhpbmcgZWxzZTsgYSBtYWxmb3JtZWQgbGluZSB3YXMgc2tpcHBlZCBieSB0aGUgcmVhZGVyIHdpdGhvdXQgYSB3b3JkLgovLwovLyBUaGlzIGRyaXZlcyBzdGFsZV9kZWNsYXJhdGlvbnMgb3ZlciBhIHRocm93YXdheSByZXBvc2l0b3J5IHdob3NlIGV4Y2VwdGlvbiBmaWxlIGhvbGRzIG9uZSBnb29kIGxpbmUgYW5kIGZpdmUgYmFkIG9uZXMsIGFuZAovLyBwaW5zIHRoYXQgZXZlcnkgYmFkIG9uZSBpcyBuYW1lZCAtIHRoZSBnb29kIGxpbmUgaXMgbm90Lgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgeyBleGVjRmlsZVN5bmMgfSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCByb290ID0gcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IHByb2JlID0gYAppbXBvcnQgb3MsIHN1YnByb2Nlc3MsIHN5cywgdGVtcGZpbGUKc3lzLnBhdGguaW5zZXJ0KDAsICdzY3JpcHRzJykKaW1wb3J0IGltcG9ydGxpYi51dGlsCl9zcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19mcm9tX2ZpbGVfbG9jYXRpb24oJ3RyYWlsJywgb3MucGF0aC5qb2luKG9zLmdldGN3ZCgpLCAnc2NyaXB0cycsICdjaGVjay1yZWxlYXNlLXRyYWlsLnB5JykpCnRyYWlsID0gaW1wb3J0bGliLnV0aWwubW9kdWxlX2Zyb21fc3BlYyhfc3BlYykKX3NwZWMubG9hZGVyLmV4ZWNfbW9kdWxlKHRyYWlsKQpkID0gdGVtcGZpbGUubWtkdGVtcChwcmVmaXg9J3JvdW5kLWV4Yy0nKQpkZWYgc2goKmEpOgogICAgcmV0dXJuIHN1YnByb2Nlc3MucnVuKFsnZ2l0J10gKyBsaXN0KGEpLCBjd2Q9ZCwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQpzaCgnaW5pdCcsICctcScsICctYicsICdtYWluJykKc2goJ2NvbmZpZycsICd1c2VyLmVtYWlsJywgJ2dAZXhhbXBsZS5pbnZhbGlkJyk7IHNoKCdjb25maWcnLCAndXNlci5uYW1lJywgJ2cnKQpkZWYgY29tbWl0KG1zZyk6CiAgICBvcGVuKG9zLnBhdGguam9pbihkLCAnZi50eHQnKSwgJ2EnKS53cml0ZShtc2cgKyBjaHIoMTApKQogICAgc2goJ2FkZCcsICctQScpOyBzaCgnY29tbWl0JywgJy1xbScsIG1zZykKICAgIHJldHVybiBzaCgncmV2LXBhcnNlJywgJ0hFQUQnKS5zdGRvdXQuc3RyaXAoKQpnb29kID0gY29tbWl0KCdNZXJnZSBwdWxsIHJlcXVlc3Q6IFJvdW5kIDEzOTkwOiBhIHJvdW5kIHRoYXQgbWVyZ2VkIHdpdGhvdXQgYSB2ZXJzaW9uJykKd3JvbmcgPSBjb21taXQoJ01lcmdlIHB1bGwgcmVxdWVzdDogUm91bmQgMTM5OTE6IGFub3RoZXIgcm91bmQnKQp0YWdnZWQgPSBjb21taXQoJ01lcmdlIHB1bGwgcmVxdWVzdDogUm91bmQgMTM5OTI6IGEgcm91bmQgdGhhdCB3YXMgdGFnZ2VkIGxhdGVyJykKc2goJ3RhZycsICd2MTIwLjEnLCB0YWdnZWQpCnNoKCd1cGRhdGUtcmVmJywgJ3JlZnMvcmVtb3Rlcy9vcmlnaW4vbWFpbicsICdIRUFEJykKb3Blbihvcy5wYXRoLmpvaW4oZCwgJ2V4Yy50eHQnKSwgJ3cnKS53cml0ZSgKICAgICcjIGNvbW1lbnRcXG4nCiAgICAnJXMgJXMgLSBkZWNsYXJlZCwgYW5kIHRoaXMgbGluZSBpcyByaWdodFxcbicgJSAoMTM5OTAsIGdvb2QpICsKICAgICd0aGlzIGxpbmUgaXMgbm90IGEgZGVjbGFyYXRpb24gYXQgYWxsXFxuJwogICAgJzEzOTkzIGRlYWRiZWVmZGVhZGJlZWZkZWFkYmVlZmRlYWRiZWVmZGVhZGJlZWYgLSBhIG1lcmdlIHRoYXQgZG9lcyBub3QgZXhpc3RcXG4nCiAgICAnMTM5OTEgJXMgLSB0aGUgbGluZSBuYW1lcyB0aGUgd3JvbmcgbWVyZ2VcXG4nICUgZ29vZCArCiAgICAnMTM5OTAgJXMgLSBkZWNsYXJlZCB0d2ljZVxcbicgJSBnb29kICsKICAgICcxMzk5MiAlcyAtIGRlY2xhcmVkLCBidXQgaXQgaGFzIGJlZW4gdGFnZ2VkIHNpbmNlXFxuJyAlIHRhZ2dlZCkKYmFkID0gdHJhaWwuc3RhbGVfZGVjbGFyYXRpb25zKGQsICdleGMudHh0JykKcHJpbnQoJy0tLScpCmZvciBsaW5lIGluIGJhZDoKICAgIHByaW50KGxpbmUpCnByaW50KCctLS0gY291bnQgJWQnICUgbGVuKGJhZCkpCmA7CgpsZXQgb3V0Owp0cnkgewogIG91dCA9IGV4ZWNGaWxlU3luYygncHl0aG9uMycsIFsnLWMnLCBwcm9iZV0sIHsgY3dkOiByb290LCBlbmNvZGluZzogJ3V0ZjgnLCB0aW1lb3V0OiA2MDAwMCwgc3RkaW86IFsnaWdub3JlJywgJ3BpcGUnLCAncGlwZSddIH0pOwp9IGNhdGNoIChlKSB7CiAgYXNzZXJ0LmZhaWwoJ3RoZSBleGNlcHRpb24gY2hlY2sgY291bGQgbm90IGJlIGRyaXZlbjogJyArIChlLnN0ZGVyciB8fCBlLm1lc3NhZ2UpKTsKfQpjb25zdCBib2R5ID0gb3V0LnNwbGl0KCctLS0nKVsxXSB8fCAnJzsKY29uc3QgY291bnQgPSBOdW1iZXIoKG91dC5tYXRjaCgvLS0tIGNvdW50IChcZCspLykgfHwgW10pWzFdKTsKYXNzZXJ0LmVxdWFsKGNvdW50LCA1LAogICdmaXZlIGJhZCBsaW5lcyBhcmUgbmFtZWQgLSB0aGUgbWFsZm9ybWVkIG9uZSwgdGhlIG1lcmdlIHRoYXQgZG9lcyBub3QgZXhpc3QsIHRoZSB3cm9uZyBtZXJnZSwgdGhlIGR1cGxpY2F0ZSBhbmQgdGhlIHRhZ2dlZCAnCiAgKyAnb25lOiAnICsgb3V0KTsKYXNzZXJ0Lm1hdGNoKGJvZHksIC9pcyBub3QgIjxyb3VuZD4gPG1lcmdlPiAtIDxyZWFzb24+Ii8sICdhIGxpbmUgdGhlIHJlYWRlciBjYW5ub3QgcGFyc2UgaXMgbmFtZWQsIG5vdCBza2lwcGVkOiAnICsgYm9keSk7CmFzc2VydC5tYXRjaChib2R5LCAvaXMgbm90IGEgY29tbWl0LywgJ2EgbWVyZ2UgdGhhdCBkb2VzIG5vdCBleGlzdCBpcyBuYW1lZDogJyArIGJvZHkpOwphc3NlcnQubWF0Y2goYm9keSwgL25hbWVzIHRoZSB3cm9uZyBtZXJnZS8sICdhIGxpbmUgd2hvc2Ugc3ViamVjdCBuYW1lcyBhbm90aGVyIHJvdW5kIGlzIG5hbWVkOiAnICsgYm9keSk7CmFzc2VydC5tYXRjaChib2R5LCAvZGVjbGFyZWQgdHdpY2UvLCAnYSByb3VuZCBkZWNsYXJlZCB0d2ljZSBpcyBuYW1lZDogJyArIGJvZHkpOwphc3NlcnQubWF0Y2goYm9keSwgL25vdyBuYW1lcyBpdHMgbWVyZ2UvLCAnYSBkZWNsYXJlZCByb3VuZCB0aGF0IGhhcyBzaW5jZSBiZWVuIHRhZ2dlZCBpcyBuYW1lZDogJyArIGJvZHkpOwphc3NlcnQuZG9lc05vdE1hdGNoKGJvZHksIC8xMzk5MCBpcyBkZWNsYXJlZCBpbiAuKiBhbmQgdGhhdCBpcyBub3QgYSBjb21taXQvLCAndGhlIGdvb2QgbGluZSBpcyBub3QgY2FsbGVkIGJhZDogJyArIGJvZHkpOwpjb25zb2xlLmxvZygnUEFTUyBldmVyeSBkZWNsYXJlZCBleGNlcHRpb24gbGluZSBpcyBjaGVja2VkLCBhbmQgYSB3cm9uZyBvbmUgaXMgbmFtZWQnKTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14990-every-declared-exception-line-is-checked.test.cjs') or '.', exist_ok=True)
io.open('tests/round14990-every-declared-exception-line-is-checked.test.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
F5 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDk5MCAodzIyKSBwcmVwOiBldmVyeSBkZWNsYXJlZCBleGNlcHRpb24gbGluZSBpcyBjaGVja2VkLCBub3Qgb25seSB0aGUgb25lcyBpbiB0aGUgd2luZG93LiIiIgppbXBvcnQgb3MsIHJlLCBzdWJwcm9jZXNzLCBzeXMKClJPT1QgPSBvcy5wYXRoLmRpcm5hbWUob3MucGF0aC5kaXJuYW1lKG9zLnBhdGguYWJzcGF0aChfX2ZpbGVfXykpKQpvcy5jaGRpcihST09UKQpOID0gb3MuZW52aXJvbi5nZXQoJ1ZQX05VTScpIG9yICcxNDk5MCcKUEFUQ0ggPSAnc2NyaXB0cy9wYXRjaC0nICsgTiArICcucHknClRSQUlMID0gJ3NjcmlwdHMvY2hlY2stcmVsZWFzZS10cmFpbC5weScKR1VBUkQgPSAndGVzdHMvcm91bmQnICsgTiArICctZXZlcnktZGVjbGFyZWQtZXhjZXB0aW9uLWxpbmUtaXMtY2hlY2tlZC50ZXN0LmNqcycKTk9URSA9ICdkb2NzL2xhbmUtbm90ZXMvdzIyLm1kJwpQUkVQID0gJ3NjcmlwdHMvcHJlcC0nICsgTiArICcucHknCkxBTkQgPSAnc2NyaXB0cy9sYW5kLScgKyBOICsgJy5zaCcKU1JDID0gJy93b3Jrc3BhY2UvdnAtc3RvcmFnZS9leGNzdGFsZScKCk5PVEVfVEVYVCA9ICIiIgojIyBFdmVyeSBkZWNsYXJlZCBleGNlcHRpb24gbGluZSBpcyBjaGVja2VkLCBub3Qgb25seSB0aGUgb25lcyBpbiB0aGUgd2luZG93CgpSb3VuZCAxNDk5MCAodzIyKSwgZnJvbSBtYWluIGFuZCBhIG1lYXN1cmVtZW50LiBgc2NyaXB0cy9jaGVjay1yZWxlYXNlLXRyYWlsLnB5YCByZWFkcwpgcm91bmRzL3JlbGVhc2UtdHJhaWwtZXhjZXB0aW9ucy50eHRgIGFuZCB2YWxpZGF0ZXMgYSBkZWNsYXJlZCByb3VuZCBvbmx5IHdoZW4gdGhhdCByb3VuZCBmYWxscyBpbnNpZGUgdGhlIHJ1bidzIGAtLWNvdW50YAp3aW5kb3cuIEV2ZXJ5dGhpbmcgb2xkZXIgd2FzIG5ldmVyIGxvb2tlZCBhdDogSSBhZGRlZCB0d28gYmFkIGxpbmVzIHRvIHRoZSBmaWxlIC0gb25lIG5hbWluZyBhIG1lcmdlIHRoYXQgZG9lcyBub3QgZXhpc3QsIG9uZQpuYW1pbmcgdGhlIHdyb25nIG1lcmdlIGZvciBhIHJvdW5kIHRoYXQgaXMgZGVjbGFyZWQgLSBhbmQgdGhlIGNoZWNrIHByaW50ZWQgaXRzIHVzdWFsIHR3byBob2xlcyBhbmQgc2FpZCBub3RoaW5nIGFib3V0IGVpdGhlci4KQSBtYWxmb3JtZWQgbGluZSB3YXMgd29yc2U6IGBkZWNsYXJlZCgpYCBza2lwcyBpdCB3aXRob3V0IGEgd29yZCwgc28gYSBsaW5lIHdpdGggYSB0eXBvIGlzIG5vdCBpbiB0aGUgcmVjb3JkIGF0IGFsbCB3aGlsZSB0aGUKZmlsZSBzdGlsbCBsb29rcyBsaWtlIGl0IHNheXMgc29tZXRoaW5nLgoKVGhlIGxpc3QgaXMgY2hlY2tlZCB3aG9sZSBub3csIG9uIGV2ZXJ5IHJ1biwgYmVmb3JlIHRoZSB3aW5kb3cgaXMgd2Fsa2VkOiBldmVyeSBub24tY29tbWVudCBsaW5lIG11c3QgYmUgc2hhcGVkCmA8cm91bmQ+IDxtZXJnZT4gLSA8cmVhc29uPmAsIGl0cyBtZXJnZSBtdXN0IGJlIGEgY29tbWl0IHRoYXQgaXMgb24gbWFpbiwgdGhhdCBjb21taXQncyBzdWJqZWN0IG11c3QgbmFtZSB0aGF0IHJvdW5kLCBhbmQgbm8KdGFnIG1heSBwb2ludCBhdCBpdCAoYSBkZWNsYXJlZCByb3VuZCB0aGF0IGhhcyBzaW5jZSBiZWVuIHRhZ2dlZCBpcyBzdGFsZSkuIEEgcm91bmQgZGVjbGFyZWQgdHdpY2UgaXMgcmVwb3J0ZWQgdG9vLiBFYWNoIGJhZApsaW5lIGlzIG5hbWVkIGFzIGEgaG9sZSwgc28gdGhlIHJ1biB0aGF0IGZpbmRzIGl0IGZhaWxzIG9uIGl0IHJhdGhlciB0aGFuIHBhc3Npbmcgb3ZlciBpdC4KCldoYXQgdGhpcyBkb2VzIG5vdCBjaGFuZ2U6IHRoZSBjb3VudCwgdGhlIGNvbHVtbnMsIGFuZCB0aGUgcnVsZSB0aGF0IGEgZGVjbGFyZWQgcm91bmQgaXMgbmFtZWQgaW4gdGhlIG91dHB1dCBhbmQgbm90IGNvdW50ZWQgYXMKYSBob2xlIC0gdW5sZXNzIGl0cyBsaW5lIGlzIHdyb25nLCB3aGljaCBpcyB3aGF0IHRoaXMgcm91bmQgaXMgYWJvdXQuCiIiIgoKCmRlZiBzaCgqYSk6CiAgICByZXR1cm4gc3VicHJvY2Vzcy5ydW4obGlzdChhKSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQoKCmRlZiB3cml0ZShwYXRoLCB0ZXh0KToKICAgIHdpdGggb3BlbihwYXRoLCAndycsIGVuY29kaW5nPSd1dGYtOCcsIG5ld2xpbmU9J1xuJykgYXMgZmg6CiAgICAgICAgZmgud3JpdGUodGV4dCkKCgpCQVNFID0gb3MuZW52aXJvbi5nZXQoJ1ZQX0JBU0UnKSBvciBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdvcmlnaW4vbWFpbicpLnN0ZG91dC5zdHJpcCgpCnNoKCdnaXQnLCAncmVzZXQnLCAnLS1oYXJkJywgQkFTRSkKaWYgc2goJ2dpdCcsICdyZXYtcGFyc2UnLCAnSEVBRCcpLnJldHVybmNvZGUgIT0gMDoKICAgIHByaW50KCdwcmVwOiBjb3VsZCBub3QgcmVzZXQgdG8gJyArIEJBU0UsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmlmIG9zLnBhdGguZXhpc3RzKFBBVENIKToKICAgIG9zLnJlbW92ZShQQVRDSCkKCmxpdmUgPSBvcGVuKFRSQUlMLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkKCkhFTFBFUiA9ICcnJ2RlZiBzdGFsZV9kZWNsYXJhdGlvbnMoY3dkLCBwYXRoLCByZWY9J29yaWdpbi9tYWluJyk6CiAgICAiIiJFdmVyeSBsaW5lIG9mIHRoZSBleGNlcHRpb24gbGlzdCwgY2hlY2tlZCAtIG5vdCBvbmx5IHRoZSByb3VuZHMgaW5zaWRlIHRoaXMgcnVuJ3Mgd2luZG93LgoKICAgIFJvdW5kIDE0OTkwICh3MjIpLCBmcm9tIG1haW4gYW5kIGEgbWVhc3VyZW1lbnQ6IHRoZSBmaWxlIHdhcyB2YWxpZGF0ZWQgb25seSBmb3IgdGhlIHJvdW5kcyB0aGlzIHJ1biBwcmludGVkLCBzbyBhIGxpbmUKICAgIG9sZGVyIHRoYW4gLS1jb3VudCB3YXMgbmV2ZXIgbG9va2VkIGF0LiBJIGFkZGVkIGEgbGluZSBuYW1pbmcgYSBtZXJnZSB0aGF0IGRvZXMgbm90IGV4aXN0IGFuZCBhIGxpbmUgbmFtaW5nIHRoZSB3cm9uZyBtZXJnZQogICAgZm9yIGEgZGVjbGFyZWQgcm91bmQsIGFuZCB0aGUgY2hlY2sgcHJpbnRlZCBpdHMgdXN1YWwgaG9sZXMgYW5kIHNhaWQgbm90aGluZyBhYm91dCBlaXRoZXIuIEEgbWFsZm9ybWVkIGxpbmUgd2FzIHdvcnNlOiB0aGUKICAgIHJlYWRlciBza2lwcyBpdCB3aXRob3V0IGEgd29yZCwgc28gdGhlIGxpbmUgaXMgbm90IGluIHRoZSByZWNvcmQgYXQgYWxsIHdoaWxlIHRoZSBmaWxlIHN0aWxsIGxvb2tzIGxpa2UgaXQgc2F5cyBzb21ldGhpbmcuCgogICAgUmV0dXJucyBvbmUgc2VudGVuY2UgcGVyIGJhZCBsaW5lOiBhIHNoYXBlIHRoYXQgZG9lcyBub3QgcmVhZCwgYSBtZXJnZSB0aGF0IGlzIG5vdCBvbiB0aGUgcmVmLCBhIG1lcmdlIHdob3NlIHN1YmplY3QgZG9lcwogICAgbm90IG5hbWUgdGhhdCByb3VuZCwgYSByb3VuZCBkZWNsYXJlZCB0d2ljZSwgYW5kIGEgZGVjbGFyZWQgcm91bmQgdGhhdCBoYXMgc2luY2UgYmVlbiB0YWdnZWQgKHRoZSBsaW5lIGlzIHN0YWxlKS4KICAgICIiIgogICAgZnVsbCA9IG9zLnBhdGguam9pbihjd2QsIHBhdGgpCiAgICBpZiBub3QgcGF0aCBvciBub3Qgb3MucGF0aC5leGlzdHMoZnVsbCk6CiAgICAgICAgcmV0dXJuIFtdCiAgICBzaGFwZSA9IHJlLmNvbXBpbGUocideKFxcZCspXFxzKyhbMC05YS1mXXs3LDQwfSlcXHMqLVxccyooLiopJCcpCiAgICBiYWQsIHNlZW4gPSBbXSwge30KICAgIHdpdGggb3BlbihmdWxsLCBlbmNvZGluZz0ndXRmLTgnKSBhcyBmaDoKICAgICAgICBmb3IgbiwgbGluZSBpbiBlbnVtZXJhdGUoZmgsIDEpOgogICAgICAgICAgICB0ZXh0ID0gbGluZS5zdHJpcCgpCiAgICAgICAgICAgIGlmIG5vdCB0ZXh0IG9yIHRleHQuc3RhcnRzd2l0aCgnIycpOgogICAgICAgICAgICAgICAgY29udGludWUKICAgICAgICAgICAgbSA9IHNoYXBlLm1hdGNoKHRleHQpCiAgICAgICAgICAgIGlmIG5vdCBtOgogICAgICAgICAgICAgICAgYmFkLmFwcGVuZCgnbGluZSAlZCBvZiAlcyByZWFkcyAlciBhbmQgaXMgbm90ICI8cm91bmQ+IDxtZXJnZT4gLSA8cmVhc29uPiIsIHNvIHRoZSByZWFkZXIgc2tpcHMgaXQgYW5kIHRoZSAnCiAgICAgICAgICAgICAgICAgICAgICAgICAgICdsaW5lIGlzIG5vdCBpbiB0aGUgcmVjb3JkIGF0IGFsbCcgJSAobiwgcGF0aCwgdGV4dFs6NzBdKSkKICAgICAgICAgICAgICAgIGNvbnRpbnVlCiAgICAgICAgICAgIG51bWJlciwgc2hhID0gaW50KG0uZ3JvdXAoMSkpLCBtLmdyb3VwKDIpLmxvd2VyKCkKICAgICAgICAgICAgaWYgbnVtYmVyIGluIHNlZW46CiAgICAgICAgICAgICAgICBiYWQuYXBwZW5kKCdyb3VuZCAlZCBpcyBkZWNsYXJlZCB0d2ljZSBpbiAlcyAobGluZXMgJWQgYW5kICVkKSAtIHRoZSBzZWNvbmQgbGluZSBpcyB0aGUgb25lIHRoYXQgY291bnRzLCBzbyAnCiAgICAgICAgICAgICAgICAgICAgICAgICAgICd0aGUgZmlyc3Qgc2F5cyBub3RoaW5nJyAlIChudW1iZXIsIHBhdGgsIHNlZW5bbnVtYmVyXSwgbikpCiAgICAgICAgICAgIHNlZW5bbnVtYmVyXSA9IG4KICAgICAgICAgICAgY29tbWl0ID0gZ2l0KCdjYXQtZmlsZScsICctZScsIHNoYSArICdee2NvbW1pdH0nLCBjd2Q9Y3dkKQogICAgICAgICAgICBpZiBjb21taXQucmV0dXJuY29kZSAhPSAwOgogICAgICAgICAgICAgICAgYmFkLmFwcGVuZCgncm91bmQgJWQgaXMgZGVjbGFyZWQgaW4gJXMgYWdhaW5zdCAlcywgYW5kIHRoYXQgaXMgbm90IGEgY29tbWl0IC0gdGhlIGxpbmUgbmFtZXMgYSBtZXJnZSB0aGF0ICcKICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2RvZXMgbm90IGV4aXN0JyAlIChudW1iZXIsIHBhdGgsIHNoYVs6OF0pKQogICAgICAgICAgICAgICAgY29udGludWUKICAgICAgICAgICAgIyBBIGZpeHR1cmUgcmVwb3NpdG9yeSBoYXMgbm8gb3JpZ2luL21haW4sIHNvIHRoZSByZWYgdGhlIGxpbmUgaXMgY2hlY2tlZCBhZ2FpbnN0IGlzIHRoZSBvbmUgdGhpcyByZXBvIGhhczogdGhlCiAgICAgICAgICAgICMgcmVtb3RlLXRyYWNraW5nIG1haW4gd2hlbiBpdCBleGlzdHMsIEhFQUQgb3RoZXJ3aXNlLiBBIGNvbW1pdCB0aGF0IGlzIG5vdCBhbiBhbmNlc3RvciBvZiB0aGUgcmVmIGl0IHdhcyBjaGVja2VkCiAgICAgICAgICAgICMgYWdhaW5zdCBpcyBhIGRlY2xhcmVkIG1lcmdlIHRoYXQgbmV2ZXIgbGFuZGVkLCB3aGljaCBpcyBub3QgYW4gZXhjZXB0aW9uLgogICAgICAgICAgICBfcmVmID0gcmVmCiAgICAgICAgICAgIGlmIGdpdCgncmV2LXBhcnNlJywgJy0tdmVyaWZ5JywgJy0tcXVpZXQnLCByZWYsIGN3ZD1jd2QpLnJldHVybmNvZGUgIT0gMDoKICAgICAgICAgICAgICAgIF9yZWYgPSAnSEVBRCcKICAgICAgICAgICAgb25fcmVmID0gZ2l0KCdtZXJnZS1iYXNlJywgJy0taXMtYW5jZXN0b3InLCBzaGEsIF9yZWYsIGN3ZD1jd2QpCiAgICAgICAgICAgIGlmIG9uX3JlZi5yZXR1cm5jb2RlICE9IDA6CiAgICAgICAgICAgICAgICBiYWQuYXBwZW5kKCdyb3VuZCAlZCBpcyBkZWNsYXJlZCBpbiAlcyBhZ2FpbnN0ICVzLCB3aGljaCBpcyBub3Qgb24gJXMgLSBhIGRlY2xhcmVkIG1lcmdlIHRoYXQgbmV2ZXIgbGFuZGVkICcKICAgICAgICAgICAgICAgICAgICAgICAgICAgJ2lzIG5vdCBhbiBleGNlcHRpb24sIGl0IGlzIGEgaG9sZScgJSAobnVtYmVyLCBwYXRoLCBzaGFbOjhdLCBfcmVmKSkKICAgICAgICAgICAgc3ViamVjdCA9IGdpdCgnbG9nJywgJy0xJywgJy0tZm9ybWF0PSVzJywgc2hhLCBjd2Q9Y3dkKS5zdGRvdXQuc3RyaXAoKQogICAgICAgICAgICBpZiAoJ1JvdW5kICVkJyAlIG51bWJlcikgbm90IGluIHN1YmplY3Q6CiAgICAgICAgICAgICAgICBiYWQuYXBwZW5kKCdyb3VuZCAlZCBpcyBkZWNsYXJlZCBpbiAlcyBhZ2FpbnN0ICVzLCB3aG9zZSBzdWJqZWN0IGlzICVyIC0gdGhlIGxpbmUgbmFtZXMgdGhlIHdyb25nIG1lcmdlJwogICAgICAgICAgICAgICAgICAgICAgICAgICAlIChudW1iZXIsIHBhdGgsIHNoYVs6OF0sIHN1YmplY3RbOjcwXSkpCiAgICAgICAgICAgIHRhZ3MgPSBnaXQoJ3RhZycsICctLXBvaW50cy1hdCcsIHNoYSwgY3dkPWN3ZCkuc3Rkb3V0LnNwbGl0KCkKICAgICAgICAgICAgaWYgdGFnczoKICAgICAgICAgICAgICAgIGJhZC5hcHBlbmQoJ3JvdW5kICVkIGlzIGRlY2xhcmVkIGluICVzIGFzIGFuIGV4Y2VwdGlvbiwgYnV0ICVzIG5vdyBuYW1lcyBpdHMgbWVyZ2UgLSB0aGUgbGluZSBpcyBzdGFsZScKICAgICAgICAgICAgICAgICAgICAgICAgICAgJSAobnVtYmVyLCBwYXRoLCAnLCAnLmpvaW4odGFncykpKQogICAgcmV0dXJuIGJhZAoKCmRlZiBtYWluKGFyZ3YpOicnJy5yZXBsYWNlKCcxNDk5MCcsIE4pCgphbmNob3JfaGVscGVyID0gJ2RlZiBtYWluKGFyZ3YpOicKaWYgbGl2ZS5jb3VudChhbmNob3JfaGVscGVyKSAhPSAxOgogICAgcHJpbnQoJ3ByZXA6IHRoZSBtYWluKGFyZ3YpIGFuY2hvciBpcyBub3QgdGhlcmUgZXhhY3RseSBvbmNlJywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKbGl2ZSA9IGxpdmUucmVwbGFjZShhbmNob3JfaGVscGVyLCBIRUxQRVIsIDEpCgphbmNob3JfY2FsbCA9ICIgICAgZXhjZXB0aW9ucyA9IGRlY2xhcmVkKGN3ZCwgYXJncy5leGNlcHRpb25zKSIKYWRkX2NhbGwgPSAiIiIgICAgZXhjZXB0aW9ucyA9IGRlY2xhcmVkKGN3ZCwgYXJncy5leGNlcHRpb25zKQogICAgIyBSb3VuZCAxNDk5MCAodzIyKSwgZnJvbSBtYWluOiB0aGUgbGlzdCBpcyBjaGVja2VkIHdob2xlLCBiZWZvcmUgdGhlIHdpbmRvdyBpcyB3YWxrZWQuIEEgZGVjbGFyZWQgcm91bmQgdGhlIHdpbmRvdwogICAgIyBuZXZlciByZWFjaGVzIGlzIGV4YWN0bHkgd2hlcmUgYSB3cm9uZyBtZXJnZSBzaXRzLCBhbmQgYSBsaW5lIHRoZSByZWFkZXIgY2Fubm90IHBhcnNlIHdhcyBuZXZlciBpbiB0aGUgcmVjb3JkIGF0IGFsbC4KICAgIGRlY2xhcmVkX2JhZCA9IHN0YWxlX2RlY2xhcmF0aW9ucyhjd2QsIGFyZ3MuZXhjZXB0aW9ucykiIiIucmVwbGFjZSgnMTQ5OTAnLCBOKQppZiBsaXZlLmNvdW50KGFuY2hvcl9jYWxsKSAhPSAxOgogICAgcHJpbnQoJ3ByZXA6IHRoZSBkZWNsYXJlZCgpIGNhbGwgc2l0ZSBpcyBub3QgdGhlcmUgZXhhY3RseSBvbmNlJywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKbGl2ZSA9IGxpdmUucmVwbGFjZShhbmNob3JfY2FsbCwgYWRkX2NhbGwsIDEpCgphbmNob3JfcHJvYmxlbXMgPSAiICAgIGNoZWNrZWQsIHByb2JsZW1zLCB1bmtub3duLCBleGN1c2VkLCBzdGFsZSA9IDAsIFtdLCBbXSwgW10sIFtdIgphZGRfcHJvYmxlbXMgPSAiIiIgICAgY2hlY2tlZCwgcHJvYmxlbXMsIHVua25vd24sIGV4Y3VzZWQsIHN0YWxlID0gMCwgW10sIFtdLCBbXSwgW10KICAgICMgdGhlIGJhZCBsaW5lcyBqb2luIHRoZSBob2xlcyB0aGUgd2luZG93IGZpbmRzLCBzbyBhIHJ1biB0aGF0IHBhc3NlcyBoYXMgcmVhZCB0aGUgd2hvbGUgbGlzdCBhbmQgZm91bmQgaXQgdHJ1ZQogICAgcHJvYmxlbXMuZXh0ZW5kKGRlY2xhcmVkX2JhZCkiIiIKaWYgbGl2ZS5jb3VudChhbmNob3JfcHJvYmxlbXMpICE9IDE6CiAgICBwcmludCgncHJlcDogdGhlIHByb2JsZW1zIGluaXRpYWxpc2VyIGlzIG5vdCB0aGVyZSBleGFjdGx5IG9uY2UnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQpsaXZlID0gbGl2ZS5yZXBsYWNlKGFuY2hvcl9wcm9ibGVtcywgYWRkX3Byb2JsZW1zLCAxKQoKd3JpdGUoVFJBSUwsIGxpdmUpCgojIFJvdW5kIDE0OTkwICh3MjIpOiBteSBvd24gZ3VhcmQgMTQyMTEgcmVhZCB0aGUgZmlyc3QtcGFyZW50IGhpc3Rvcnkgd2l0aCAtbiA2MDAsIGFuZCB0aGUgZmxlZXQncyB2b2x1bWUgKDQ4OCBjb21taXRzIHRvZGF5KQojIHB1c2hlZCB0aGUgb2xkZXN0IGRlY2xhcmVkIHJvdW5kcyBvdXQgb2YgdGhhdCB3aW5kb3cgLSBzbyB0aGUgZ3VhcmQgd2FzIHJlZCBvbiBtYWluIGZvciBhIHJlYXNvbiB0aGF0IGhhZCBub3RoaW5nIHRvIGRvIHdpdGgKIyB0aGUgbGlzdC4gSXQgcmVhZHMgdGhlIHdob2xlIGZpcnN0LXBhcmVudCBoaXN0b3J5IG5vdywgd2hpY2ggaXMgd2hhdCB0aGUgbGlzdCdzIG93biBydWxlIG1lYW5zOiBhIGRlY2xhcmVkIG1lcmdlIGlzIG9uIG1haW4uCkcxNDIxMSA9ICd0ZXN0cy9yb3VuZDE0MjExLXRoZS1leGNlcHRpb24tbGlzdC1ob2xkcy11cC50ZXN0LmNqcycKZyA9IG9wZW4oRzE0MjExLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkKb2xkX2hpc3QgPSAiJy0tZm9ybWF0PSVIfCVzJywgJy1uJywgJzYwMCcsICdIRUFEJyIKbmV3X2hpc3QgPSAiJy0tZm9ybWF0PSVIfCVzJywgJ0hFQUQnIgppZiBnLmNvdW50KG9sZF9oaXN0KSAhPSAxOgogICAgcHJpbnQoJ3ByZXA6IHRoZSAxNDIxMSBoaXN0b3J5IHdpbmRvdyBpcyBub3QgdGhlcmUgZXhhY3RseSBvbmNlJywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKZyA9IGcucmVwbGFjZShvbGRfaGlzdCwgbmV3X2hpc3QsIDEpCiMgdGhlIHdob2xlIGZpcnN0LXBhcmVudCBoaXN0b3J5IGlzIGFib3V0IDE5LDAwMCBjb21taXRzLCBhbmQgZXhlY0ZpbGVTeW5jJ3MgZGVmYXVsdCBidWZmZXIgaXMgMSBNQiAtIEVOT0JVRlMsIG5vdCBhIGRlZmVjdCBpbgojIHRoZSBsaXN0LiBUaGUgYnVmZmVyIGlzIHJhaXNlZCB3aXRoIHRoZSB3aW5kb3cuCm9sZF9idWYgPSAicmV0dXJuIGV4ZWNGaWxlU3luYygnZ2l0JywgYSwgeyBjd2Q6IGRpciwgZW5jb2Rpbmc6ICd1dGY4JyB9KTsiCm5ld19idWYgPSAicmV0dXJuIGV4ZWNGaWxlU3luYygnZ2l0JywgYSwgeyBjd2Q6IGRpciwgZW5jb2Rpbmc6ICd1dGY4JywgbWF4QnVmZmVyOiA2NCAqIDEwMjQgKiAxMDI0IH0pOyIKaWYgZy5jb3VudChvbGRfYnVmKSAhPSAxOgogICAgcHJpbnQoJ3ByZXA6IHRoZSAxNDIxMSBnaXQoKSBoZWxwZXIgaXMgbm90IHRoZXJlIGV4YWN0bHkgb25jZScsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmcgPSBnLnJlcGxhY2Uob2xkX2J1ZiwgbmV3X2J1ZiwgMSkKZyA9IGcucmVwbGFjZSgiJ3JvdW5kICcgKyBudW1iZXIgKyAnIGlzIG5vdCBhIHJvdW5kIGluIHRoZSBsYXN0IDYwMCBmaXJzdC1wYXJlbnQgY29tbWl0cyciLAogICAgICAgICAgICAgICIncm91bmQgJyArIG51bWJlciArICcgaXMgbm90IGEgcm91bmQgaW4gdGhlIGZpcnN0LXBhcmVudCBoaXN0b3J5JyIpCiMgUm91bmQgMTQ5OTAgKHcyMiksIGZyb20gbWFpbidzIHJ1bGluZyBvbiAxNDk1OC8xNDk2NjogdGhpcyB0ZXN0IGFzc2VydGVkIHRoZSB0cmFpbCBjaGVjayBleGl0cyAwIG92ZXIgdGhlIGxhc3QgMzAgYXBwIHJvdW5kcywKIyB3aGljaCBtYWtlcyBldmVyeSBvdGhlciBsYW5lJ3MgdW50YWdnZWQgbWVyZ2UgYSByZWQgZ3VhcmQgaW4gdGhpcyBmaWxlIC0gYW5kIHRoZSBmbGVldCBsYW5kcyBhcHAgcm91bmRzIGZhc3RlciB0aGFuIHRoZWlyCiMgcmVsZWFzZXMgcHVibGlzaCwgc28gdGhhdCBpcyBhIGd1YXJkIHRoYXQgZ29lcyByZWQgZm9yIHRoZSBmbGVldCdzIHF1ZXVlIHJhdGhlciB0aGFuIGZvciB0aGlzIGxpc3QuIEl0IGFzc2VydHMgdGhlIHJlcG9ydCdzCiMgc2hhcGUgbm93OiB0aGUgd2luZG93IGxpbmUgdGhlIGNoZWNrIHByaW50cywgYW5kIHRoYXQgZXZlcnkgaG9sZSBpdCBuYW1lcyBpcyBuYW1lZCBpbiB0aGUgb3V0cHV0LiBUaGUgdHJhaWwncyBjbGVhbmxpbmVzcyBpcwojIHRoZSByZWxlYXNlIHdvcmtmbG93J3MgZ2F0ZSwgd2hpY2ggcnVucyB0aGUgc2FtZSBzY3JpcHQgb24gdGhlIHJvdW5kIGl0IGlzIHB1Ymxpc2hpbmcuCm9sZF9ncmVlbiA9ICcnJyAgYXNzZXJ0LmVxdWFsKG91dC5zdGF0dXMsIDAsICd0aGUgdHJhaWwgY2hlY2sgaXMgcmVkIG92ZXIgdGhlIGxhc3QgJyArIFdJTkRPVyArICcgYXBwIHJvdW5kczpcXG4nICsgdGV4dCk7CiAgYXNzZXJ0Lm1hdGNoKHRleHQsIG5ldyBSZWdFeHAoJ3RoZSBsYXN0IFxcXFxkKyBhcHAgcm91bmRcXFxcKHNcXFxcKScpLCAndGhlIGNoZWNrIGRpZCBub3Qgc2F5IGhvdyBtYW55IHJvdW5kcyBpdCByZWFkOlxcbicgKyB0ZXh0KTsKICBjb25zb2xlLmxvZygnUEFTUyB0aGUgdHJhaWwgY2hlY2sgaXMgZ3JlZW4gb3ZlciB0aGUgbGFzdCAnICsgV0lORE9XICsgJyBhcHAgcm91bmRzJyk7JycnCm5ld19ncmVlbiA9ICcnJyAgYXNzZXJ0Lm1hdGNoKHRleHQsIC9yb3VuZFxccyt0YWdcXHMrcmVsZWFzZVxccytyZWdpc3RyeVxccyt2ZXJkaWN0LywgJ3RoZSBjaGVjayBkaWQgbm90IHByaW50IHRoZSB0YWJsZSBvZiB0aGUgcm91bmRzIGl0IHJlYWQ6XFxuJyArIHRleHQpOwogIGNvbnN0IGhvbGVzID0gKHRleHQubWF0Y2goL14gIHJvdW5kIFxcZCsvZ20pIHx8IFtdKS5sZW5ndGg7CiAgaWYgKG91dC5zdGF0dXMgPT09IDApIHsKICAgIGFzc2VydC5lcXVhbChob2xlcywgMCwgJ3RoZSBjaGVjayBwYXNzZWQgYW5kIG5hbWVkIGhvbGVzIGF0IHRoZSBzYW1lIHRpbWU6XFxuJyArIHRleHQpOwogIH0gZWxzZSB7CiAgICBhc3NlcnQub2soaG9sZXMgPiAwLCAndGhlIGNoZWNrIGZhaWxlZCB3aXRob3V0IG5hbWluZyBhIGhvbGU6XFxuJyArIHRleHQpOwogICAgYXNzZXJ0Lm1hdGNoKHRleHQsIG5ldyBSZWdFeHAoJ1RoZSByZWxlYXNlIHRyYWlsIGhhcyAnICsgaG9sZXMgKyAnIGhvbGVcXFxcKHNcXFxcKScpLCAndGhlIGNvdW50IGRvZXMgbm90IG1hdGNoIHRoZSBob2xlcyBpdCBuYW1lczpcXG4nICsgdGV4dCk7CiAgfQogIGNvbnNvbGUubG9nKCdQQVNTIHRoZSB0cmFpbCBjaGVjayByZXBvcnRzIGl0cyB3aW5kb3cgYW5kIG5hbWVzICcgKyBob2xlcyArICcgaG9sZShzKSBvdmVyIHRoZSBsYXN0ICcgKyBXSU5ET1cgKyAnIGFwcCByb3VuZHMnKTsnJycKaWYgZy5jb3VudChvbGRfZ3JlZW4pICE9IDE6CiAgICBwcmludCgncHJlcDogdGhlIDE0MjExIGdyZWVuIGFzc2VydGlvbiBpcyBub3QgdGhlcmUgZXhhY3RseSBvbmNlJywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKZyA9IGcucmVwbGFjZShvbGRfZ3JlZW4sIG5ld19ncmVlbiwgMSkKd3JpdGUoRzE0MjExLCBnKQpwcmludCgncHJlcDogcm91bmQxNDIxMSByZWFkcyB0aGUgd2hvbGUgZmlyc3QtcGFyZW50IGhpc3RvcnknKQpwcmludCgncHJlcDogZXZlcnkgZGVjbGFyZWQgZXhjZXB0aW9uIGxpbmUgaXMgY2hlY2tlZCBvbiBldmVyeSBydW4nKQoKZ3VhcmQgPSBvcGVuKG9zLnBhdGguam9pbihTUkMsICdndWFyZC50ZXN0LmNqcycpLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkucmVwbGFjZSgnMTQ5OTAnLCBOKQp3cml0ZShHVUFSRCwgZ3VhcmQpCgpub3RlID0gb3BlbihOT1RFLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkKd3JpdGUoTk9URSwgbm90ZS5yc3RyaXAoJ1xuJykgKyAnXG4nICsgTk9URV9URVhULnJlcGxhY2UoJzE0OTkwJywgTikpCgppbmRleCA9IG9wZW4oJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQpyb3cgPSByZS5zZWFyY2gocidcW3cyMlwubWRcXVwobGFuZS1ub3Rlcy93MjJcLm1kXCkgXHwgKFxkKykgXHwnLCBpbmRleCkKaWYgbm90IHJvdzoKICAgIHByaW50KCdwcmVwOiBubyB3MjIgcm93IGluIGRvY3MvbGFuZS1ub3Rlcy5tZCAtIHJlYWQgaXQnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQppbmRleCA9IGluZGV4Wzpyb3cuc3RhcnQoMSldICsgc3RyKGludChyb3cuZ3JvdXAoMSkpICsgMSkgKyBpbmRleFtyb3cuZW5kKDEpOl0Kd3JpdGUoJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIGluZGV4KQoKYmFzZSA9IHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5zdGRvdXQuc3RyaXAoKQpmaWxlcyA9IFtUUkFJTCwgR1VBUkQsICd0ZXN0cy9yb3VuZDE0MjExLXRoZS1leGNlcHRpb24tbGlzdC1ob2xkcy11cC50ZXN0LmNqcycsIE5PVEUsICdkb2NzL2xhbmUtbm90ZXMubWQnLCBQUkVQLCBMQU5EXQpyID0gc2goJ3B5dGhvbjMnLCAnc2NyaXB0cy9ta3BhdGNoLnB5JywgUEFUQ0gsIGJhc2UsICpmaWxlcykKc3lzLnN0ZG91dC53cml0ZShyLnN0ZG91dCkKaWYgci5yZXR1cm5jb2RlICE9IDA6CiAgICBzeXMuc3RkZXJyLndyaXRlKHIuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKcHJpbnQoJ2Jhc2UgJyArIGJhc2UpCnByaW50KCdmaWxlcyAnICsgJyAnLmpvaW4oZmlsZXMgKyBbUEFUQ0hdKSkK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14990.py') or '.', exist_ok=True)
io.open('scripts/prep-14990.py', 'w', encoding='utf-8', newline='\n').write(F5)
F6 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDk5MCAodzIyKSBsYW5kaW5nOiBldmVyeSBkZWNsYXJlZCBleGNlcHRpb24gbGluZSBpcyBjaGVja2VkLCBub3Qgb25seSB0aGUgb25lcyBpbiB0aGUgd2luZG93LgpzZXQgLXUKUkVQTz0kezE6LSR7VlBfUkVQTzotJFBXRH19CmNkICIkUkVQTyIgfHwgZXhpdCAxCmV4cG9ydCBWUF9DQUxMX0JVREdFVD05MDAgVlBfTEFORF9SRUVYRUM9MSBWUF9MT0NLX1dBSVQ9NjAwIFBZVEhPTkRPTlRXUklURUJZVEVDT0RFPTEKZXhwb3J0IEdJVF9BVVRIT1JfTkFNRT1iaGVkYW5pa2hpbGt1bWFyLWNvZGUKZXhwb3J0IEdJVF9BVVRIT1JfRU1BSUw9MjI2NjQ5MDE3K2JoZWRhbmlraGlsa3VtYXItY29kZUB1c2Vycy5ub3JlcGx5LmdpdGh1Yi5jb20KZXhwb3J0IEdJVF9DT01NSVRURVJfTkFNRT1iaGVkYW5pa2hpbGt1bWFyLWNvZGUKZXhwb3J0IEdJVF9DT01NSVRURVJfRU1BSUw9MjI2NjQ5MDE3K2JoZWRhbmlraGlsa3VtYXItY29kZUB1c2Vycy5ub3JlcGx5LmdpdGh1Yi5jb20KTj0ke0xBTkRfTlVNQkVSOi0xNDk5MH0KQkFTRT0kKGdpdCByZXYtcGFyc2UgSEVBRCkKY3AgL3RtcC90aXRsZSROIC90bXAvbXNnJE4KcHl0aG9uMyBzY3JpcHRzL2xhbmQucHkgLS10b29saW5nIC0tZ3VhcmRzLXN1YnNldCAtLWxhbmUgdzIyIC0tYnJhbmNoIHcyMi9yb3VuZC0kTiAtLWJhc2UgIiRCQVNFIiBcCiAgLS1tZXNzYWdlLWZpbGUgL3RtcC9tc2ckTiAtLXRpdGxlLWZpbGUgL3RtcC90aXRsZSROIC0tYm9keS1maWxlIC90bXAvYm9keSROIFwKICAtLWZpbGVzIHNjcmlwdHMvY2hlY2stcmVsZWFzZS10cmFpbC5weSBcCiAgICB0ZXN0cy9yb3VuZCROLWV2ZXJ5LWRlY2xhcmVkLWV4Y2VwdGlvbi1saW5lLWlzLWNoZWNrZWQudGVzdC5janMgZG9jcy9sYW5lLW5vdGVzL3cyMi5tZCBkb2NzL2xhbmUtbm90ZXMubWQgXAogICAgc2NyaXB0cy9wYXRjaC0kTi5weSBzY3JpcHRzL3ByZXAtJE4ucHkgc2NyaXB0cy9sYW5kLSROLnNoIFwKICAtLXBhdGNoIHNjcmlwdHMvcGF0Y2gtJE4ucHkgXAogIC0tdGVzdCB0ZXN0cy9yb3VuZCROLWV2ZXJ5LWRlY2xhcmVkLWV4Y2VwdGlvbi1saW5lLWlzLWNoZWNrZWQudGVzdC5janMgXAogIC0tcHJlcCAiVlBfTlVNPSROIHB5dGhvbjMgc2NyaXB0cy9wcmVwLSROLnB5IiAtLXJlcG8tZGlyICIkUkVQTyIgPiAvdG1wL2xhbmQkTi5sb2cgMj4mMQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14990.sh') or '.', exist_ok=True)
io.open('scripts/land-14990.sh', 'w', encoding='utf-8', newline='\n').write(F6)
REMOVED = r"""
      problems.push('round ' + number + ' is not a round in the last 600 first-parent commits');
  assert.equal(out.status, 0, 'the trail check is red over the last ' + WINDOW + ' app rounds:\n' + text);
  assert.match(text, new RegExp('the last \\d+ app round\\(s\\)'), 'the check did not say how many rounds it read:\n' + text);
  console.log('PASS the trail check is green over the last ' + WINDOW + ' app rounds');
  for (const line of git(dir, 'log', '--first-parent', '--format=%H|%s', '-n', '600', 'HEAD').split('\n')) {
  return execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
| [w22.md](lane-notes/w22.md) | 33 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
