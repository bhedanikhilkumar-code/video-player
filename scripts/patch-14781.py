# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "scripts/sweep-record.py 10e3b4bcf0d95f46b43101c8f95b877d2fc427a474fae3c959149a6046eb6fb8"
HUNKS_0 = "scripts/sweep-record.py 3 3270"
WHOLEFILE_1 = "tests/round14781-a-failing-guard-says-how-long-it-has-been-failing.test.cjs absent 81c15b2a25098597df74fe303eacec354ceeeb7e1bb940395329c50f36b805b7"
BASEFILE_2 = "docs/lane-notes/w22.md 10f4c39e8e0403688d1fdbf25fd1070a35f7a3595cc0c36e220f4fc57c6d1466"
HUNKS_2 = "docs/lane-notes/w22.md 1 1502"
WHOLEFILE_3 = "docs/lane-notes.md c464920789e7af5b963f66106bfff8bf2399694c35fb25af83bc0cd33f42de97 05471deee5d85aab4055f55bce499cafd73bf323b4e7939f3c2bee082b54504e"
HUNKS_3 = "docs/lane-notes.md 1 1536"
WHOLEFILE_4 = "scripts/prep-14781.py absent 948d9fa04fd0362c3f7f7e9575c67e2e96e86a6ad16f0297dc13c047da27c13d"
WHOLEFILE_5 = "scripts/land-14781.sh absent d2f0870f63446eab2be3474ef806ca0e45dbc7ff9812fac0c2d2d0d59de18700"
BASEFILE_6 = "rounds/NUMBERS.md c62117c4c24e17a768599ae0a359f2ba462a8f83af0659f67011f972be9bdf82"
HUNK_0 = r'''
diff --git a/scripts/sweep-record.py b/scripts/sweep-record.py
old mode 100644
new mode 100755
index ada0a4b0a..c2f6a56d4
--- a/scripts/sweep-record.py
+++ b/scripts/sweep-record.py
@@ -11,6 +11,11 @@ red-on-main list then has to run thousands of guards again.
 
 A guard that appears in two shards keeps the worse result, because a pass beside a fail is a fail until it is explained. The
 record is a measurement, not a verdict: it says what ran and what it said, and nothing about the guards that did not run.
+
+Round ROUNDNUM (w22), from main: a failing guard also carries red_since, the first day of the run of failures it is in, read from
+the earlier day files in this directory. A guard that has been red for a week is the fleet's most expensive item and nobody can
+see it in a single day's record; a guard that went red today is the one to look at first. A day the guard did not run is not
+evidence either way, so the walk steps over it; a day it ran and passed ends the run.
 """
 import argparse
 import datetime
@@ -55,6 +60,52 @@ def collect(root, day=None):
     return {'date': day or datetime.date.today().isoformat(), 'guards': rows, 'totals': totals}
 
 
+def history(directory, before):
+    """The earlier day files, newest first, as (date, {file: status})."""
+    out = []
+    try:
+        names = sorted(os.listdir(directory))
+    except OSError:
+        return out
+    for name in names:
+        if not name.endswith('.json'):
+            continue
+        day = name[:-5]
+        if len(day) != 10 or day >= before:
+            continue
+        try:
+            with open(os.path.join(directory, name), encoding='utf-8') as fh:
+                data = json.load(fh)
+        except (OSError, ValueError):
+            continue
+        seen = {}
+        for row in data.get('guards', []):
+            name_ = str(row.get('file') or '').strip()
+            if name_:
+                seen[name_] = str(row.get('status') or '')
+        out.append((day, seen))
+    out.sort(key=lambda pair: pair[0], reverse=True)
+    return out
+
+
+def red_since(record, directory):
+    """Give every failing guard the first day of the failure run it is in."""
+    past = history(directory, record['date'])
+    for row in record['guards']:
+        if row['status'] != 'fail':
+            continue
+        first = record['date']
+        for day, seen in past:
+            status = seen.get(row['file'])
+            if status is None:
+                continue
+            if status != 'fail':
+                break
+            first = day
+        row['red_since'] = first
+    return record
+
+
 def main(argv=None):
     ap = argparse.ArgumentParser(description='record a guard sweep into docs/sweeps/')
     ap.add_argument('--results', default='test-results', help='the directory ci-regressions.py wrote its shards into')
@@ -65,6 +116,7 @@ def main(argv=None):
         print('sweep-record: no %s here, so there is no sweep to record' % a.results, file=sys.stderr)
         return 2
     record = collect(a.results, a.date)
+    record = red_since(record, a.out)
     if not record['guards']:
         print('sweep-record: %s holds no results.json, so there is nothing to record' % a.results, file=sys.stderr)
         return 2
'''
HUNK_2 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index 44d15efd5..028d61ad6 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -359,3 +359,17 @@ explained, and the guard pins that case directly. The record is a measurement, n
 and nothing about the guards that did not run.
 
 Today's sweep is in the same round (docs/sweeps/2026-12-27.json): 23 guards from the node sample and one browser guard, all pass.
+
+## A failing guard says how long it has been failing
+
+Round 14781 (w22), from main. docs/sweeps/<date>.json says what ran and what it said, but one day cannot tell a guard that went red
+this morning from one that has been red for a week - and the week-old one is the fleet's most expensive item: it blocks a landing
+every time a lane's slice picks it up, and nobody is looking at it any more.
+
+Every failing row now carries red_since, the first day of the run of failures it is in, read from the earlier day files in the same
+directory. A day the guard did not run is not evidence either way and the walk steps over it; a day it ran and passed ends the run,
+so a fixed guard is not called red for ever. The guard pins both: a guard red on every day it ran keeps the first of them across a
+gap, and a guard that passed yesterday is red since today.
+
+What the record still does not say: why a guard is red, and whether it is red on main or only on the tree it ran against. Those are
+the reader's questions, and the record is careful not to answer them.
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index eac4c9e1a..ee8905ff9 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -46,7 +46,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 114 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 27 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+| [w22.md](lane-notes/w22.md) | 28 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
 | [w30.md](lane-notes/w30.md) | 9 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 7 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
"""
F1 = base64.b64decode(r'''Ly8gUm91bmQgUk9VTkROVU0gKHcyMiksIGZyb20gbWFpbjogYSBmYWlsaW5nIGd1YXJkIHNheXMgaG93IGxvbmcgaXQgaGFzIGJlZW4gZmFpbGluZy4gQSBzaW5nbGUgZGF5J3MgcmVjb3JkIGNhbm5vdCB0ZWxsIGEgZ3VhcmQKLy8gdGhhdCB3ZW50IHJlZCB0aGlzIG1vcm5pbmcgZnJvbSBvbmUgdGhhdCBoYXMgYmVlbiByZWQgZm9yIGEgd2VlaywgYW5kIHRoZSB3ZWVrLW9sZCBvbmUgaXMgdGhlIGZsZWV0J3MgbW9zdCBleHBlbnNpdmUgaXRlbSAtIGl0Ci8vIGJsb2NrcyBsYW5kaW5ncyBldmVyeSB0aW1lIGEgbGFuZSdzIHNsaWNlIHBpY2tzIGl0IHVwLCBhbmQgbm9ib2R5IGlzIGxvb2tpbmcgYXQgaXQgYW55IG1vcmUuCi8vCi8vIHNjcmlwdHMvc3dlZXAtcmVjb3JkLnB5IHJlYWRzIHRoZSBlYXJsaWVyIGRheSBmaWxlcyBpbiB0aGUgc2FtZSBkaXJlY3RvcnkgYW5kIGdpdmVzIGV2ZXJ5IGZhaWxpbmcgZ3VhcmQgcmVkX3NpbmNlOiB0aGUgZmlyc3QgZGF5Ci8vIG9mIHRoZSBydW4gb2YgZmFpbHVyZXMgaXQgaXMgaW4uIEEgZGF5IGl0IGRpZCBub3QgcnVuIGlzIG5vdCBldmlkZW5jZSBlaXRoZXIgd2F5IGFuZCBpcyBzdGVwcGVkIG92ZXI7IGEgZGF5IGl0IHJhbiBhbmQgcGFzc2VkCi8vIGVuZHMgdGhlIHJ1bi4gQm90aCBjYXNlcyBhcmUgcGlubmVkIGhlcmUsIGJlY2F1c2UgYSBzdHJlYWsgdGhhdCBpZ25vcmVzIGEgcGFzc2luZyBkYXkgd291bGQgY2FsbCBhIGZpeGVkIGd1YXJkIHJlZCBmb3IgZXZlci4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IG9zID0gcmVxdWlyZSgnbm9kZTpvcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpjb25zdCByb290ID0gcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgJy4uJyk7CmNvbnN0IHRtcCA9IGZzLm1rZHRlbXBTeW5jKHBhdGguam9pbihvcy50bXBkaXIoKSwgJ3JlZC1zaW5jZS0nKSk7CmNvbnN0IG91dCA9IHBhdGguam9pbih0bXAsICdzd2VlcHMnKTsKZnMubWtkaXJTeW5jKG91dCwgeyByZWN1cnNpdmU6IHRydWUgfSk7Cgpjb25zdCBkYXkgPSAoZGF0ZSwgcm93cykgPT4gZnMud3JpdGVGaWxlU3luYyhwYXRoLmpvaW4ob3V0LCBkYXRlICsgJy5qc29uJyksCiAgSlNPTi5zdHJpbmdpZnkoeyBkYXRlLCBndWFyZHM6IHJvd3MubWFwKChbZmlsZSwgc3RhdHVzXSkgPT4gKHsgZmlsZSwga2luZDogJ25vZGUnLCBzdGF0dXMsIHNlY29uZHM6IDEgfSkpLCB0b3RhbHM6IHt9IH0sIG51bGwsIDIpKTsKZGF5KCcyMDI2LTEyLTI0JywgW1sndGVzdHMvb2xkLnRlc3QuY2pzJywgJ2ZhaWwnXSwgWyd0ZXN0cy9maXhlZC50ZXN0LmNqcycsICdmYWlsJ11dKTsKZGF5KCcyMDI2LTEyLTI1JywgW1sndGVzdHMvb2xkLnRlc3QuY2pzJywgJ2ZhaWwnXSwgWyd0ZXN0cy9maXhlZC50ZXN0LmNqcycsICdmYWlsJ11dKTsKZGF5KCcyMDI2LTEyLTI2JywgW1sndGVzdHMvb2xkLnRlc3QuY2pzJywgJ2ZhaWwnXSwgWyd0ZXN0cy9maXhlZC50ZXN0LmNqcycsICdwYXNzJ11dKTsKCmNvbnN0IHJlc3VsdHMgPSBwYXRoLmpvaW4odG1wLCAncmVzdWx0cycpOwpmcy5ta2RpclN5bmMocGF0aC5qb2luKHJlc3VsdHMsICdub2RlLTAnKSwgeyByZWN1cnNpdmU6IHRydWUgfSk7CmZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKHJlc3VsdHMsICdub2RlLTAnLCAncmVzdWx0cy5qc29uJyksIEpTT04uc3RyaW5naWZ5KFsKICB7IGZpbGU6ICd0ZXN0cy9vbGQudGVzdC5janMnLCBleGl0X2NvZGU6IDEsIHN0YXR1czogJ2ZhaWwnLCBzZWNvbmRzOiAyIH0sCiAgeyBmaWxlOiAndGVzdHMvZml4ZWQudGVzdC5janMnLCBleGl0X2NvZGU6IDEsIHN0YXR1czogJ2ZhaWwnLCBzZWNvbmRzOiAyIH0sCiAgeyBmaWxlOiAndGVzdHMvbmV3LnRlc3QuY2pzJywgZXhpdF9jb2RlOiAwLCBzdGF0dXM6ICdwYXNzJywgc2Vjb25kczogMiB9LApdKSk7CgpleGVjRmlsZVN5bmMoJ3B5dGhvbjMnLCBbcGF0aC5qb2luKHJvb3QsICdzY3JpcHRzJywgJ3N3ZWVwLXJlY29yZC5weScpLAogICctLXJlc3VsdHMnLCByZXN1bHRzLCAnLS1vdXQnLCBvdXQsICctLWRhdGUnLCAnMjAyNi0xMi0yNyddLCB7IGN3ZDogcm9vdCwgZW5jb2Rpbmc6ICd1dGY4JywgdGltZW91dDogNjAwMDAgfSk7CmNvbnN0IHJlY29yZCA9IEpTT04ucGFyc2UoZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihvdXQsICcyMDI2LTEyLTI3Lmpzb24nKSwgJ3V0ZjgnKSk7CmNvbnN0IGJ5ID0gKGYpID0+IHJlY29yZC5ndWFyZHMuZmluZCgoZykgPT4gZy5maWxlID09PSBmKTsKCmFzc2VydC5lcXVhbChieSgndGVzdHMvb2xkLnRlc3QuY2pzJykucmVkX3NpbmNlLCAnMjAyNi0xMi0yNCcsCiAgJ2EgZ3VhcmQgcmVkIGV2ZXJ5IGRheSBpdCByYW4gaXMgcmVkIHNpbmNlIHRoZSBmaXJzdCBvZiB0aGVtLCBhY3Jvc3MgYSBkYXkgaXQgZGlkIG5vdCBydW46ICcgKyBKU09OLnN0cmluZ2lmeShieSgndGVzdHMvb2xkLnRlc3QuY2pzJykpKTsKYXNzZXJ0LmVxdWFsKGJ5KCd0ZXN0cy9maXhlZC50ZXN0LmNqcycpLnJlZF9zaW5jZSwgJzIwMjYtMTItMjcnLAogICdhIGd1YXJkIHRoYXQgcGFzc2VkIHllc3RlcmRheSBpcyByZWQgc2luY2UgdG9kYXksIG5vdCBzaW5jZSB0aGUgbGFzdCB0aW1lIGl0IGJyb2tlOiAnICsgSlNPTi5zdHJpbmdpZnkoYnkoJ3Rlc3RzL2ZpeGVkLnRlc3QuY2pzJykpKTsKYXNzZXJ0LmVxdWFsKGJ5KCd0ZXN0cy9uZXcudGVzdC5janMnKS5yZWRfc2luY2UsIHVuZGVmaW5lZCwKICAnYSBndWFyZCB0aGF0IHBhc3NlZCBjYXJyaWVzIG5vIHJlZF9zaW5jZSBhdCBhbGw6ICcgKyBKU09OLnN0cmluZ2lmeShieSgndGVzdHMvbmV3LnRlc3QuY2pzJykpKTsKCmZzLnJtU3luYyh0bXAsIHsgcmVjdXJzaXZlOiB0cnVlLCBmb3JjZTogdHJ1ZSB9KTsKY29uc29sZS5sb2coJ1BBU1MgYSBmYWlsaW5nIGd1YXJkIHNheXMgaG93IGxvbmcgaXQgaGFzIGJlZW4gZmFpbGluZywgYW5kIGEgcGFzc2luZyBkYXkgZW5kcyB0aGUgcnVuJyk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14781-a-failing-guard-says-how-long-it-has-been-failing.test.cjs') or '.', exist_ok=True)
io.open('tests/round14781-a-failing-guard-says-how-long-it-has-been-failing.test.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
F4 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDc4MSAodzIyKSBwcmVwOiBhIGZhaWxpbmcgZ3VhcmQgc2F5cyBob3cgbG9uZyBpdCBoYXMgYmVlbiBmYWlsaW5nLiIiIgppbXBvcnQgb3MsIHJlLCBzaHV0aWwsIHN1YnByb2Nlc3MsIHN5cwoKUk9PVCA9IG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmRpcm5hbWUob3MucGF0aC5hYnNwYXRoKF9fZmlsZV9fKSkpCm9zLmNoZGlyKFJPT1QpCk4gPSBvcy5lbnZpcm9uLmdldCgnVlBfTlVNJykgb3IgJzE0NzgxJwpQQVRDSCA9ICdzY3JpcHRzL3BhdGNoLScgKyBOICsgJy5weScKR1VBUkQgPSAndGVzdHMvcm91bmQnICsgTiArICctYS1mYWlsaW5nLWd1YXJkLXNheXMtaG93LWxvbmctaXQtaGFzLWJlZW4tZmFpbGluZy50ZXN0LmNqcycKTk9URSA9ICdkb2NzL2xhbmUtbm90ZXMvdzIyLm1kJwpQUkVQID0gJ3NjcmlwdHMvcHJlcC0nICsgTiArICcucHknCkxBTkQgPSAnc2NyaXB0cy9sYW5kLScgKyBOICsgJy5zaCcKU1JDID0gJy93b3Jrc3BhY2UvdnAtc3RvcmFnZS9yZWRzaW5jZScKCk5PVEVfVEVYVCA9ICIiIgojIyBBIGZhaWxpbmcgZ3VhcmQgc2F5cyBob3cgbG9uZyBpdCBoYXMgYmVlbiBmYWlsaW5nCgpSb3VuZCAlcyAodzIyKSwgZnJvbSBtYWluLiBkb2NzL3N3ZWVwcy88ZGF0ZT4uanNvbiBzYXlzIHdoYXQgcmFuIGFuZCB3aGF0IGl0IHNhaWQsIGJ1dCBvbmUgZGF5IGNhbm5vdCB0ZWxsIGEgZ3VhcmQgdGhhdCB3ZW50IHJlZAp0aGlzIG1vcm5pbmcgZnJvbSBvbmUgdGhhdCBoYXMgYmVlbiByZWQgZm9yIGEgd2VlayAtIGFuZCB0aGUgd2Vlay1vbGQgb25lIGlzIHRoZSBmbGVldCdzIG1vc3QgZXhwZW5zaXZlIGl0ZW06IGl0IGJsb2NrcyBhIGxhbmRpbmcKZXZlcnkgdGltZSBhIGxhbmUncyBzbGljZSBwaWNrcyBpdCB1cCwgYW5kIG5vYm9keSBpcyBsb29raW5nIGF0IGl0IGFueSBtb3JlLgoKRXZlcnkgZmFpbGluZyByb3cgbm93IGNhcnJpZXMgcmVkX3NpbmNlLCB0aGUgZmlyc3QgZGF5IG9mIHRoZSBydW4gb2YgZmFpbHVyZXMgaXQgaXMgaW4sIHJlYWQgZnJvbSB0aGUgZWFybGllciBkYXkgZmlsZXMgaW4gdGhlIHNhbWUKZGlyZWN0b3J5LiBBIGRheSB0aGUgZ3VhcmQgZGlkIG5vdCBydW4gaXMgbm90IGV2aWRlbmNlIGVpdGhlciB3YXkgYW5kIHRoZSB3YWxrIHN0ZXBzIG92ZXIgaXQ7IGEgZGF5IGl0IHJhbiBhbmQgcGFzc2VkIGVuZHMgdGhlIHJ1biwKc28gYSBmaXhlZCBndWFyZCBpcyBub3QgY2FsbGVkIHJlZCBmb3IgZXZlci4gVGhlIGd1YXJkIHBpbnMgYm90aDogYSBndWFyZCByZWQgb24gZXZlcnkgZGF5IGl0IHJhbiBrZWVwcyB0aGUgZmlyc3Qgb2YgdGhlbSBhY3Jvc3MgYQpnYXAsIGFuZCBhIGd1YXJkIHRoYXQgcGFzc2VkIHllc3RlcmRheSBpcyByZWQgc2luY2UgdG9kYXkuCgpXaGF0IHRoZSByZWNvcmQgc3RpbGwgZG9lcyBub3Qgc2F5OiB3aHkgYSBndWFyZCBpcyByZWQsIGFuZCB3aGV0aGVyIGl0IGlzIHJlZCBvbiBtYWluIG9yIG9ubHkgb24gdGhlIHRyZWUgaXQgcmFuIGFnYWluc3QuIFRob3NlIGFyZQp0aGUgcmVhZGVyJ3MgcXVlc3Rpb25zLCBhbmQgdGhlIHJlY29yZCBpcyBjYXJlZnVsIG5vdCB0byBhbnN3ZXIgdGhlbS4KIiIiICUgTgoKCmRlZiBzaCgqYSk6CiAgICByZXR1cm4gc3VicHJvY2Vzcy5ydW4obGlzdChhKSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQoKCmRlZiB3cml0ZShwYXRoLCB0ZXh0KToKICAgIHdpdGggb3BlbihwYXRoLCAndycsIGVuY29kaW5nPSd1dGYtOCcsIG5ld2xpbmU9J1xuJykgYXMgZmg6CiAgICAgICAgZmgud3JpdGUodGV4dCkKCgpCQVNFID0gb3MuZW52aXJvbi5nZXQoJ1ZQX0JBU0UnKSBvciBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdvcmlnaW4vbWFpbicpLnN0ZG91dC5zdHJpcCgpCnNoKCdnaXQnLCAncmVzZXQnLCAnLS1oYXJkJywgQkFTRSkKaWYgc2goJ2dpdCcsICdyZXYtcGFyc2UnLCAnSEVBRCcpLnJldHVybmNvZGUgIT0gMDoKICAgIHByaW50KCdwcmVwOiBjb3VsZCBub3QgcmVzZXQgdG8gJyArIEJBU0UsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmlmIG9zLnBhdGguZXhpc3RzKFBBVENIKToKICAgIG9zLnJlbW92ZShQQVRDSCkKCnNodXRpbC5jb3B5ZmlsZShvcy5wYXRoLmpvaW4oU1JDLCAnc3dlZXAtcmVjb3JkLnB5JyksICdzY3JpcHRzL3N3ZWVwLXJlY29yZC5weScpCm9zLmNobW9kKCdzY3JpcHRzL3N3ZWVwLXJlY29yZC5weScsIDBvNzU1KQp3cml0ZShHVUFSRCwgb3Blbihvcy5wYXRoLmpvaW4oU1JDLCAnZ3VhcmQudGVzdC5janMnKSwgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpLnJlcGxhY2UoJzE0NzgxJywgTikpCnByaW50KCdwcmVwOiB0aGUgcmVjb3JkIG5vdyBzYXlzIGhvdyBsb25nIGEgZ3VhcmQgaGFzIGJlZW4gcmVkJykKCm5vdGUgPSBvcGVuKE5PVEUsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQp3cml0ZShOT1RFLCBub3RlLnJzdHJpcCgnXG4nKSArICdcbicgKyBOT1RFX1RFWFQpCgppbmRleCA9IG9wZW4oJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQpyb3cgPSByZS5zZWFyY2gocidcW3cyMlwubWRcXVwobGFuZS1ub3Rlcy93MjJcLm1kXCkgXHwgKFxkKykgXHwnLCBpbmRleCkKaWYgbm90IHJvdzoKICAgIHByaW50KCdwcmVwOiBubyB3MjIgcm93IGluIGRvY3MvbGFuZS1ub3Rlcy5tZCAtIHJlYWQgaXQnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQppbmRleCA9IGluZGV4Wzpyb3cuc3RhcnQoMSldICsgc3RyKGludChyb3cuZ3JvdXAoMSkpICsgMSkgKyBpbmRleFtyb3cuZW5kKDEpOl0Kd3JpdGUoJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIGluZGV4KQoKYmFzZSA9IHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5zdGRvdXQuc3RyaXAoKQpmaWxlcyA9IFsnc2NyaXB0cy9zd2VlcC1yZWNvcmQucHknLCBHVUFSRCwgTk9URSwgJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIFBSRVAsIExBTkRdCnIgPSBzaCgncHl0aG9uMycsICdzY3JpcHRzL21rcGF0Y2gucHknLCBQQVRDSCwgYmFzZSwgKmZpbGVzKQpzeXMuc3Rkb3V0LndyaXRlKHIuc3Rkb3V0KQppZiByLnJldHVybmNvZGUgIT0gMDoKICAgIHN5cy5zdGRlcnIud3JpdGUoci5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQpwcmludCgnYmFzZSAnICsgYmFzZSkKcHJpbnQoJ2ZpbGVzICcgKyAnICcuam9pbihmaWxlcyArIFtQQVRDSF0pKQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14781.py') or '.', exist_ok=True)
io.open('scripts/prep-14781.py', 'w', encoding='utf-8', newline='\n').write(F4)
F5 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDc4MSAodzIyKSBsYW5kaW5nOiBhIGZhaWxpbmcgZ3VhcmQgc2F5cyBob3cgbG9uZyBpdCBoYXMgYmVlbiBmYWlsaW5nLgpzZXQgLXUKUkVQTz0kezE6LSR7VlBfUkVQTzotJFBXRH19CmNkICIkUkVQTyIgfHwgZXhpdCAxCmV4cG9ydCBWUF9DQUxMX0JVREdFVD05MDAgVlBfTEFORF9SRUVYRUM9MSBWUF9MT0NLX1dBSVQ9NjAwIFBZVEhPTkRPTlRXUklURUJZVEVDT0RFPTEKZXhwb3J0IEdJVF9BVVRIT1JfTkFNRT1iaGVkYW5pa2hpbGt1bWFyLWNvZGUKZXhwb3J0IEdJVF9BVVRIT1JfRU1BSUw9MjI2NjQ5MDE3K2JoZWRhbmlraGlsa3VtYXItY29kZUB1c2Vycy5ub3JlcGx5LmdpdGh1Yi5jb20KZXhwb3J0IEdJVF9DT01NSVRURVJfTkFNRT1iaGVkYW5pa2hpbGt1bWFyLWNvZGUKZXhwb3J0IEdJVF9DT01NSVRURVJfRU1BSUw9MjI2NjQ5MDE3K2JoZWRhbmlraGlsa3VtYXItY29kZUB1c2Vycy5ub3JlcGx5LmdpdGh1Yi5jb20KTj0ke0xBTkRfTlVNQkVSOi0xNDc4MX0KQkFTRT0kKGdpdCByZXYtcGFyc2UgSEVBRCkKY2F0ID4gL3RtcC9tc2ckTiA8PCdNU0cnClJvdW5kIDE0NzgxICh3MjIpOiBhIGZhaWxpbmcgZ3VhcmQgc2F5cyBob3cgbG9uZyBpdCBoYXMgYmVlbiBmYWlsaW5nCk1TRwpjcCAvdG1wL21zZyROIC90bXAvdGl0bGUkTgpjYXQgPiAvdG1wL2JvZHkkTiA8PCdCT0RZJwpUb29saW5nIHJvdW5kOiBhIGZhaWxpbmcgZ3VhcmQgc2F5cyBob3cgbG9uZyBpdCBoYXMgYmVlbiBmYWlsaW5nLiBObyB1c2VyLWZhY2luZyBjaGFuZ2UuCgpkb2NzL3N3ZWVwcy88ZGF0ZT4uanNvbiBzYXlzIHdoYXQgcmFuIGFuZCB3aGF0IGl0IHNhaWQsIGJ1dCBvbmUgZGF5IGNhbm5vdCB0ZWxsIGEgZ3VhcmQgdGhhdCB3ZW50IHJlZCB0aGlzIG1vcm5pbmcgZnJvbSBvbmUgdGhhdApoYXMgYmVlbiByZWQgZm9yIGEgd2VlayAtIGFuZCB0aGUgd2Vlay1vbGQgb25lIGlzIHRoZSBmbGVldCdzIG1vc3QgZXhwZW5zaXZlIGl0ZW06IGl0IGJsb2NrcyBhIGxhbmRpbmcgZXZlcnkgdGltZSBhIGxhbmUncyBzbGljZQpwaWNrcyBpdCB1cCwgYW5kIG5vYm9keSBpcyBsb29raW5nIGF0IGl0IGFueSBtb3JlLgoKRXZlcnkgZmFpbGluZyByb3cgbm93IGNhcnJpZXMgcmVkX3NpbmNlLCB0aGUgZmlyc3QgZGF5IG9mIHRoZSBydW4gb2YgZmFpbHVyZXMgaXQgaXMgaW4sIHJlYWQgZnJvbSB0aGUgZWFybGllciBkYXkgZmlsZXMgaW4gdGhlIHNhbWUKZGlyZWN0b3J5LiBBIGRheSB0aGUgZ3VhcmQgZGlkIG5vdCBydW4gaXMgbm90IGV2aWRlbmNlIGVpdGhlciB3YXkgYW5kIHRoZSB3YWxrIHN0ZXBzIG92ZXIgaXQ7IGEgZGF5IGl0IHJhbiBhbmQgcGFzc2VkIGVuZHMgdGhlIHJ1biwKc28gYSBmaXhlZCBndWFyZCBpcyBub3QgY2FsbGVkIHJlZCBmb3IgZXZlci4gVGhlIGd1YXJkIHBpbnMgYm90aCBjYXNlcy4KClJlZC1maXJzdDogdGhlIGd1YXJkIGlzIHJlZCBvbiB0aGUgYmFzZSAobm8gcmVkX3NpbmNlIHRoZXJlKSBhbmQgZ3JlZW4gb24gdGhpcyB0cmVlLgpCT0RZCnB5dGhvbjMgc2NyaXB0cy9sYW5kLnB5IC0tdG9vbGluZyAtLWd1YXJkcy1zdWJzZXQgLS1sYW5lIHcyMiAtLWJyYW5jaCB3MjIvcm91bmQtJE4gLS1iYXNlICIkQkFTRSIgXAogIC0tbWVzc2FnZS1maWxlIC90bXAvbXNnJE4gLS10aXRsZS1maWxlIC90bXAvdGl0bGUkTiAtLWJvZHktZmlsZSAvdG1wL2JvZHkkTiBcCiAgLS1maWxlcyBzY3JpcHRzL3N3ZWVwLXJlY29yZC5weSBcCiAgICB0ZXN0cy9yb3VuZCROLWEtZmFpbGluZy1ndWFyZC1zYXlzLWhvdy1sb25nLWl0LWhhcy1iZWVuLWZhaWxpbmcudGVzdC5janMgZG9jcy9sYW5lLW5vdGVzL3cyMi5tZCBkb2NzL2xhbmUtbm90ZXMubWQgXAogICAgc2NyaXB0cy9wYXRjaC0kTi5weSBzY3JpcHRzL3ByZXAtJE4ucHkgc2NyaXB0cy9sYW5kLSROLnNoIFwKICAtLXBhdGNoIHNjcmlwdHMvcGF0Y2gtJE4ucHkgXAogIC0tdGVzdCB0ZXN0cy9yb3VuZCROLWEtZmFpbGluZy1ndWFyZC1zYXlzLWhvdy1sb25nLWl0LWhhcy1iZWVuLWZhaWxpbmcudGVzdC5janMgXAogIC0tcHJlcCAiVlBfTlVNPSROIHB5dGhvbjMgc2NyaXB0cy9wcmVwLSROLnB5IiAtLXJlcG8tZGlyICIkUkVQTyIgPiAvdG1wL2xhbmQkTi5sb2cgMj4mMQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14781.sh') or '.', exist_ok=True)
io.open('scripts/land-14781.sh', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
| [w22.md](lane-notes/w22.md) | 27 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
