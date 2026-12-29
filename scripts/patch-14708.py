# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "scripts/land.py cc25159a677a08051c9c8bf18c693a72026786e454ced904274c981eac93525f eb9656561e23902434a6c3a38ee1c33d1eea3e6a679c190913b43251fbef53be"
HUNKS_0 = "scripts/land.py 3 3348"
WHOLEFILE_1 = "tests/round14708-the-ledger-fills-a-hole-with-its-lane.test.cjs absent 6ca7b72ffa70e9dcef831b4d3e879832bbb291a9bb9bed5b80a6409888db5271"
BASEFILE_2 = "docs/lane-notes/w22.md 6e6a6fe1268dc75e8ca237881782fd35182bd4960c33c71774b5b12ac4f149fc"
HUNKS_2 = "docs/lane-notes/w22.md 1 1853"
WHOLEFILE_3 = "docs/lane-notes.md 6990923a95724ba378df82932e7f9a8751cb74515c842608cf6b0e71cd0b8bae 8a7aefb940c2dca530e9f5fd7431d48511ecd06078f93ed57234a579f30abf60"
HUNKS_3 = "docs/lane-notes.md 1 1536"
WHOLEFILE_4 = "scripts/prep-14708.py absent 53a660b598d2debf243629280e711a3a18bc2c5335db8a24045cb32ebc2eff93"
WHOLEFILE_5 = "scripts/land-14708.sh absent 6db28fc558718be91ab076e88cf66b63d72697f17b3897628f7359ba84fa73f0"
BASEFILE_6 = "rounds/NUMBERS.md b446dae1dedd16921b515cb803f82d13fe01a4d9555b9757c732f1276a740d42"
HUNK_0 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 4f0f1f491..6da592bbe 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -2507,7 +2507,37 @@ def landing_number(root, sha, subject):
     return None
 
 
-def gap_rows(subjects, ledger):
+LANE_NOTE_FILE = re.compile(r'^docs/lane-notes/([A-Za-z0-9_.-]+)\.md$')
+
+
+def lane_of_round(root, number):
+    """The lane a landed round ran in, from the lane note its own commit touched.
+
+    Round 14708 (w22), from main: a subject written as "Round 14678: the storage card's sentence follows a language switch"
+    carries no lane, so gap_rows filled the hole with "?" - the ledger said a round landed and could not say who landed it.
+    The lane is not missing from the record, only from the subject: every lane writes its own note under docs/lane-notes/, and
+    the round's commit lists the one it touched. A round that touched none still gets "?", which is the honest answer there.
+    """
+    try:
+        out = subprocess.run(['git', 'log', 'origin/main', '--format=%H', '-n', '8',
+                              '--fixed-strings', '--grep=Round ' + str(number)],
+                             cwd=root, capture_output=True, text=True, timeout=20).stdout
+    except Exception:
+        return ''
+    for sha in out.split():
+        try:
+            files = subprocess.run(['git', 'show', '--name-only', '--format=', sha],
+                                   cwd=root, capture_output=True, text=True, timeout=20).stdout
+        except Exception:
+            continue
+        for name in files.splitlines():
+            m = LANE_NOTE_FILE.match(name.strip())
+            if m and m.group(1) != '_index':
+                return m.group(1)
+    return ''
+
+
+def gap_rows(subjects, ledger, lane_for=None):
     """The rows for landed rounds the ledger has none of, one line each.
 
     Round 11334 (w4), from main: a repair that has to be run again whenever the window opens is not a fix. The merge subjects on
@@ -2533,8 +2563,14 @@ def gap_rows(subjects, ledger):
         day = datetime.datetime.fromtimestamp(int(parts[0]), IST).strftime('%Y-%m-%d')
         if day < started:
             continue
-        lane = (_lane_in or '?').strip()
-        text = 'Round %s (%s): %s' % (_num, lane, _title_in.strip()) if _lane_in else \
+        lane = (_lane_in or '').strip()
+        if not lane and lane_for:
+            try:
+                lane = (lane_for(_num) or '').strip()
+            except Exception:
+                lane = ''
+        lane = lane or '?'
+        text = 'Round %s (%s): %s' % (_num, lane, _title_in.strip()) if lane != '?' else \
                'Round %s: %s' % (_num, _title_in.strip())
         out.append(ledger_line(_num, lane, text, today=day))
         have.add(_num)
@@ -2737,7 +2773,7 @@ def merge_ledger_with_tip(root, number, lane, title, deletions=(), replacements=
     log = subprocess.run(['git', 'log', 'origin/main', '--format=%ct %s', '-n', '600'],
                          cwd=root, capture_output=True, text=True)
     if log.returncode == 0:
-        for gap in gap_rows(log.stdout, body):
+        for gap in gap_rows(log.stdout, body, lane_for=lambda n: lane_of_round(root, n)):
             gap_number = gap.split('|')[1].strip()
             if gap_number in seen or gap_number in deletions:
                 continue
'''
HUNK_2 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index bc9a6fd52..1c7c31a30 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -276,3 +276,18 @@ landing that notices fails after its merge. The new guard (tests/round14675-ever
 rounds from the subjects on main the way that audit does, and asserts that every one of them has a row, so a landing that dies
 before its ledger phase goes red here instead of at the next merge. It also asserts that every row dated the day the ledger is in
 names its lane: the "?" rows before this guard are history and are left alone, but a hole filled from now on cannot be nameless.
+
+## The ledger fills a hole with the lane the round itself names
+
+Round 14708 (w22). land.py's gap_rows fills a row for every landed round the ledger has none of, and it wrote the lane "?" whenever
+the subject carried none - "Round 14678: the storage card's sentence follows a language switch" has no lane in it, so the record
+said a round landed and could not say who landed it. Two rows on main are in that state (14663, 14678) and 14683 had no row at
+all.
+
+The lane is not missing from the record, only from the subject. Every lane writes its own note under docs/lane-notes/, and the
+round's own commit lists the one it touched, so gap_rows now asks the commit when the subject does not say: `lane_of_round` reads
+the lane note the round changed and the row carries that lane. A round that touched no lane note still gets "?", which is the
+honest answer for it, and the guard pins both halves - 14678's row comes out w17, a round with no lane note comes out "?".
+
+This round also corrects the two "?" rows through REPLACED_ROWS, which is the declaration land.py reads for a row it has to
+rewrite, and 14683 gets its row from gap_rows at this landing with the lane its subject already names.
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 9204c905a..a392841f4 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -46,7 +46,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 112 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 20 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+| [w22.md](lane-notes/w22.md) | 21 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
 | [w30.md](lane-notes/w30.md) | 8 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 7 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
"""
F1 = base64.b64decode(r'''Ly8gUm91bmQgUk9VTkROVU0gKHcyMiksIGZyb20gbWFpbjogbGFuZC5weSBmaWxscyBhIGxlZGdlciByb3cgZm9yIGV2ZXJ5IGxhbmRlZCByb3VuZCBpdCBoYXMgbm9uZSBvZiwgYW5kIGl0IHdyb3RlIHRoZSBsYW5lICI/IgovLyB3aGVuZXZlciB0aGUgc3ViamVjdCBjYXJyaWVkIG5vbmUuIFR3byByb3dzIG9uIG1haW4gYXJlIGluIHRoYXQgc3RhdGUgKDE0NjYzLCAxNDY3OCkgYW5kIDE0NjgzIGhhZCBubyByb3cgYXQgYWxsIC0gYSByZWNvcmQKLy8gdGhhdCBzYXlzIGEgcm91bmQgbGFuZGVkIGFuZCBjYW5ub3Qgc2F5IHdobyBsYW5kZWQgaXQuCi8vCi8vIFRoZSBsYW5lIGlzIG5vdCBtaXNzaW5nIGZyb20gdGhlIHJlY29yZCwgb25seSBmcm9tIHRoZSBzdWJqZWN0OiBldmVyeSBsYW5lIHdyaXRlcyBpdHMgb3duIG5vdGUgdW5kZXIgZG9jcy9sYW5lLW5vdGVzLywgYW5kIHRoZQovLyByb3VuZCdzIG93biBjb21taXQgbGlzdHMgdGhlIG9uZSBpdCB0b3VjaGVkLiBUaGlzIGRyaXZlcyBsYW5kLnB5J3Mgb3duIGdhcF9yb3dzIGFnYWluc3QgdGhpcyByZXBvc2l0b3J5LCBzbyBpdCByZWFkcyB0aGUgcmVhbAovLyBjb21taXRzOiAxNDY3OCdzIHJvdyBtdXN0IGNvbWUgb3V0IHcxNywgYW5kIGEgcm91bmQgbm8gbGFuZSBub3RlIGNhcnJpZXMgbXVzdCBzdGlsbCBjb21lIG91dCAiPyIgcmF0aGVyIHRoYW4gYSBndWVzcy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwoKY29uc3Qgcm9vdCA9IHBhdGgucmVzb2x2ZShfX2Rpcm5hbWUsICcuLicpOwpjb25zdCBwcm9iZSA9IGAKaW1wb3J0IHN5cywgZGF0ZXRpbWUKc3lzLnBhdGguaW5zZXJ0KDAsICdzY3JpcHRzJykKaW1wb3J0IGxhbmQKZGF5ID0gZGF0ZXRpbWUuZGF0ZXRpbWUoMjAyNiwgMTIsIDI3LCAxMiwgMCwgdHppbmZvPWxhbmQuSVNUKS50aW1lc3RhbXAoKQpsZWRnZXIgPSAifCBudW1iZXIgfCBsYW5lIHwgZGF0ZSB8IHJvdW5kIHxcXG58IC0tLSB8IC0tLSB8IC0tLSB8IC0tLSB8XFxufCAxIHwgdzEgfCAyMDI2LTEyLTI3IHwgc2VlZCB8XFxuIgpuYW1lZCA9ICIlZCBSb3VuZCAxNDY3ODogdGhlIHN0b3JhZ2UgY2FyZCdzIHNlbnRlbmNlIGZvbGxvd3MgYSBsYW5ndWFnZSBzd2l0Y2hcXG4iICUgZGF5CnVubmFtZWQgPSAiJWQgUm91bmQgOTk5OTk5OiBhIHJvdW5kIG5vIGxhbmUgbm90ZSBjYXJyaWVzXFxuIiAlIGRheQpyb3dzID0gbGFuZC5nYXBfcm93cyhuYW1lZCwgbGVkZ2VyLCBsYW5lX2Zvcj1sYW1iZGEgbjogbGFuZC5sYW5lX29mX3JvdW5kKCcuJywgbikpCnByaW50KHJvd3NbMF0gaWYgcm93cyBlbHNlICdOT05FJykKcm93czIgPSBsYW5kLmdhcF9yb3dzKHVubmFtZWQsIGxlZGdlciwgbGFuZV9mb3I9bGFtYmRhIG46IGxhbmQubGFuZV9vZl9yb3VuZCgnLicsIG4pKQpwcmludChyb3dzMlswXSBpZiByb3dzMiBlbHNlICdOT05FJykKYDsKCmxldCBvdXQ7CnRyeSB7CiAgb3V0ID0gZXhlY0ZpbGVTeW5jKCdweXRob24zJywgWyctYycsIHByb2JlXSwgeyBjd2Q6IHJvb3QsIGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDYwMDAwLCBzdGRpbzogWydpZ25vcmUnLCAncGlwZScsICdwaXBlJ10gfSk7Cn0gY2F0Y2ggKGUpIHsKICBhc3NlcnQuZmFpbCgnbGFuZC5weSBjb3VsZCBub3QgYmUgYXNrZWQgZm9yIHRoZSByb3c6ICcgKyAoZS5zdGRlcnIgfHwgZS5tZXNzYWdlKSk7Cn0KY29uc3QgW25hbWVkLCB1bm5hbWVkXSA9IG91dC50cmltKCkuc3BsaXQoJ1xuJyk7CmFzc2VydC5vayhuYW1lZCAmJiBuYW1lZCAhPT0gJ05PTkUnLCAnZ2FwX3Jvd3Mgd3JvdGUgYSByb3cgZm9yIGEgbGFuZGVkIHJvdW5kIHRoZSBsZWRnZXIgaGFzIG5vbmUgb2Y6ICcgKyBvdXQpOwphc3NlcnQubWF0Y2gobmFtZWQsIC9eXHwgMTQ2NzggXHwgdzE3IFx8IDIwMjYtMTItMjcgXHwvLAogICd0aGUgcm93IGNhcnJpZXMgdGhlIGxhbmUgdGhlIHJvdW5kIGl0c2VsZiBuYW1lcywgcmVhZCBmcm9tIHRoZSBsYW5lIG5vdGUgaXRzIGNvbW1pdCB0b3VjaGVkOiAnICsgbmFtZWQpOwphc3NlcnQubWF0Y2godW5uYW1lZCwgL15cfCA5OTk5OTkgXHwgXD8gXHwvLAogICdhbmQgYSByb3VuZCB3aG9zZSBjb21taXQgdG91Y2hlZCBubyBsYW5lIG5vdGUgc3RpbGwgZ2V0cyAiPyIsIHdoaWNoIGlzIHRoZSBob25lc3QgYW5zd2VyIHJhdGhlciB0aGFuIGEgZ3Vlc3M6ICcgKyB1bm5hbWVkKTsKY29uc29sZS5sb2coJ1BBU1MgdGhlIGxlZGdlciBmaWxscyBhIGhvbGUgd2l0aCB0aGUgbGFuZSB0aGUgcm91bmQgaXRzZWxmIG5hbWVzICgnICsgbmFtZWQudHJpbSgpICsgJyknKTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14708-the-ledger-fills-a-hole-with-its-lane.test.cjs') or '.', exist_ok=True)
io.open('tests/round14708-the-ledger-fills-a-hole-with-its-lane.test.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
F4 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDcwOCAodzIyKSBwcmVwOiB0aGUgbGVkZ2VyIGZpbGxzIGEgaG9sZSB3aXRoIHRoZSBsYW5lIHRoZSByb3VuZCBpdHNlbGYgbmFtZXMuIiIiCmltcG9ydCBvcywgcmUsIHN1YnByb2Nlc3MsIHN5cwoKUk9PVCA9IG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmRpcm5hbWUob3MucGF0aC5hYnNwYXRoKF9fZmlsZV9fKSkpCm9zLmNoZGlyKFJPT1QpCk4gPSBvcy5lbnZpcm9uLmdldCgnVlBfTlVNJykgb3IgJzE0NzA4JwpQQVRDSCA9ICdzY3JpcHRzL3BhdGNoLScgKyBOICsgJy5weScKTEFORF9QWSA9ICdzY3JpcHRzL2xhbmQucHknCkdVQVJEID0gJ3Rlc3RzL3JvdW5kJyArIE4gKyAnLXRoZS1sZWRnZXItZmlsbHMtYS1ob2xlLXdpdGgtaXRzLWxhbmUudGVzdC5janMnCk5PVEUgPSAnZG9jcy9sYW5lLW5vdGVzL3cyMi5tZCcKUFJFUCA9ICdzY3JpcHRzL3ByZXAtJyArIE4gKyAnLnB5JwpMQU5EID0gJ3NjcmlwdHMvbGFuZC0nICsgTiArICcuc2gnCgpOT1RFX1RFWFQgPSAiIiIKIyMgVGhlIGxlZGdlciBmaWxscyBhIGhvbGUgd2l0aCB0aGUgbGFuZSB0aGUgcm91bmQgaXRzZWxmIG5hbWVzCgpSb3VuZCAlcyAodzIyKS4gbGFuZC5weSdzIGdhcF9yb3dzIGZpbGxzIGEgcm93IGZvciBldmVyeSBsYW5kZWQgcm91bmQgdGhlIGxlZGdlciBoYXMgbm9uZSBvZiwgYW5kIGl0IHdyb3RlIHRoZSBsYW5lICI/IiB3aGVuZXZlcgp0aGUgc3ViamVjdCBjYXJyaWVkIG5vbmUgLSAiUm91bmQgMTQ2Nzg6IHRoZSBzdG9yYWdlIGNhcmQncyBzZW50ZW5jZSBmb2xsb3dzIGEgbGFuZ3VhZ2Ugc3dpdGNoIiBoYXMgbm8gbGFuZSBpbiBpdCwgc28gdGhlIHJlY29yZApzYWlkIGEgcm91bmQgbGFuZGVkIGFuZCBjb3VsZCBub3Qgc2F5IHdobyBsYW5kZWQgaXQuIFR3byByb3dzIG9uIG1haW4gYXJlIGluIHRoYXQgc3RhdGUgKDE0NjYzLCAxNDY3OCkgYW5kIDE0NjgzIGhhZCBubyByb3cgYXQKYWxsLgoKVGhlIGxhbmUgaXMgbm90IG1pc3NpbmcgZnJvbSB0aGUgcmVjb3JkLCBvbmx5IGZyb20gdGhlIHN1YmplY3QuIEV2ZXJ5IGxhbmUgd3JpdGVzIGl0cyBvd24gbm90ZSB1bmRlciBkb2NzL2xhbmUtbm90ZXMvLCBhbmQgdGhlCnJvdW5kJ3Mgb3duIGNvbW1pdCBsaXN0cyB0aGUgb25lIGl0IHRvdWNoZWQsIHNvIGdhcF9yb3dzIG5vdyBhc2tzIHRoZSBjb21taXQgd2hlbiB0aGUgc3ViamVjdCBkb2VzIG5vdCBzYXk6IGBsYW5lX29mX3JvdW5kYCByZWFkcwp0aGUgbGFuZSBub3RlIHRoZSByb3VuZCBjaGFuZ2VkIGFuZCB0aGUgcm93IGNhcnJpZXMgdGhhdCBsYW5lLiBBIHJvdW5kIHRoYXQgdG91Y2hlZCBubyBsYW5lIG5vdGUgc3RpbGwgZ2V0cyAiPyIsIHdoaWNoIGlzIHRoZQpob25lc3QgYW5zd2VyIGZvciBpdCwgYW5kIHRoZSBndWFyZCBwaW5zIGJvdGggaGFsdmVzIC0gMTQ2NzgncyByb3cgY29tZXMgb3V0IHcxNywgYSByb3VuZCB3aXRoIG5vIGxhbmUgbm90ZSBjb21lcyBvdXQgIj8iLgoKVGhpcyByb3VuZCBhbHNvIGNvcnJlY3RzIHRoZSB0d28gIj8iIHJvd3MgdGhyb3VnaCBSRVBMQUNFRF9ST1dTLCB3aGljaCBpcyB0aGUgZGVjbGFyYXRpb24gbGFuZC5weSByZWFkcyBmb3IgYSByb3cgaXQgaGFzIHRvCnJld3JpdGUsIGFuZCAxNDY4MyBnZXRzIGl0cyByb3cgZnJvbSBnYXBfcm93cyBhdCB0aGlzIGxhbmRpbmcgd2l0aCB0aGUgbGFuZSBpdHMgc3ViamVjdCBhbHJlYWR5IG5hbWVzLgoiIiIgJSBOCgoKZGVmIHNoKCphKToKICAgIHJldHVybiBzdWJwcm9jZXNzLnJ1bihsaXN0KGEpLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpCgoKZGVmIHdyaXRlKHBhdGgsIHRleHQpOgogICAgd2l0aCBvcGVuKHBhdGgsICd3JywgZW5jb2Rpbmc9J3V0Zi04JywgbmV3bGluZT0nXG4nKSBhcyBmaDoKICAgICAgICBmaC53cml0ZSh0ZXh0KQoKCiMgRmxlZXQgcnVsZSAobWFpbiwgMjAyNi0xMi0yNyk6IGxhbmQucHkgaGFuZHMgdGhlIHByZXAgdGhlIGJhc2UgdGhlIGxvY2sgaG9sZHMgaW4gVlBfQkFTRTsgYSBwcmVwIHRoYXQgcmVzZXRzIHRvIGl0cyBvd24gaWRlYQojIG9mIG9yaWdpbi9tYWluIHJhY2VzIHRoZSBsb2NrLgpCQVNFID0gb3MuZW52aXJvbi5nZXQoJ1ZQX0JBU0UnKSBvciBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdvcmlnaW4vbWFpbicpLnN0ZG91dC5zdHJpcCgpCnNoKCdnaXQnLCAncmVzZXQnLCAnLS1oYXJkJywgQkFTRSkKaWYgc2goJ2dpdCcsICdyZXYtcGFyc2UnLCAnSEVBRCcpLnJldHVybmNvZGUgIT0gMDoKICAgIHByaW50KCdwcmVwOiBjb3VsZCBub3QgcmVzZXQgdG8gJyArIEJBU0UsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmlmIG9zLnBhdGguZXhpc3RzKFBBVENIKToKICAgIG9zLnJlbW92ZShQQVRDSCkKCmxpdmUgPSBvcGVuKExBTkRfUFksIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQoKIyAxLiB0aGUgaGVscGVyLCBiZWZvcmUgZ2FwX3Jvd3MuCmFuY2hvciA9ICdkZWYgZ2FwX3Jvd3Moc3ViamVjdHMsIGxlZGdlcik6JwpoZWxwZXIgPSAnJydMQU5FX05PVEVfRklMRSA9IHJlLmNvbXBpbGUocideZG9jcy9sYW5lLW5vdGVzLyhbQS1aYS16MC05Xy4tXSspXFwubWQkJykKCgpkZWYgbGFuZV9vZl9yb3VuZChyb290LCBudW1iZXIpOgogICAgIiIiVGhlIGxhbmUgYSBsYW5kZWQgcm91bmQgcmFuIGluLCBmcm9tIHRoZSBsYW5lIG5vdGUgaXRzIG93biBjb21taXQgdG91Y2hlZC4KCiAgICBSb3VuZCAlcyAodzIyKSwgZnJvbSBtYWluOiBhIHN1YmplY3Qgd3JpdHRlbiBhcyAiUm91bmQgMTQ2Nzg6IHRoZSBzdG9yYWdlIGNhcmQncyBzZW50ZW5jZSBmb2xsb3dzIGEgbGFuZ3VhZ2Ugc3dpdGNoIgogICAgY2FycmllcyBubyBsYW5lLCBzbyBnYXBfcm93cyBmaWxsZWQgdGhlIGhvbGUgd2l0aCAiPyIgLSB0aGUgbGVkZ2VyIHNhaWQgYSByb3VuZCBsYW5kZWQgYW5kIGNvdWxkIG5vdCBzYXkgd2hvIGxhbmRlZCBpdC4KICAgIFRoZSBsYW5lIGlzIG5vdCBtaXNzaW5nIGZyb20gdGhlIHJlY29yZCwgb25seSBmcm9tIHRoZSBzdWJqZWN0OiBldmVyeSBsYW5lIHdyaXRlcyBpdHMgb3duIG5vdGUgdW5kZXIgZG9jcy9sYW5lLW5vdGVzLywgYW5kCiAgICB0aGUgcm91bmQncyBjb21taXQgbGlzdHMgdGhlIG9uZSBpdCB0b3VjaGVkLiBBIHJvdW5kIHRoYXQgdG91Y2hlZCBub25lIHN0aWxsIGdldHMgIj8iLCB3aGljaCBpcyB0aGUgaG9uZXN0IGFuc3dlciB0aGVyZS4KICAgICIiIgogICAgdHJ5OgogICAgICAgIG91dCA9IHN1YnByb2Nlc3MucnVuKFsnZ2l0JywgJ2xvZycsICdvcmlnaW4vbWFpbicsICctLWZvcm1hdD0lJUgnLCAnLW4nLCAnOCcsCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICctLWZpeGVkLXN0cmluZ3MnLCAnLS1ncmVwPVJvdW5kICcgKyBzdHIobnVtYmVyKV0sCiAgICAgICAgICAgICAgICAgICAgICAgICAgICAgY3dkPXJvb3QsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSwgdGltZW91dD0yMCkuc3Rkb3V0CiAgICBleGNlcHQgRXhjZXB0aW9uOgogICAgICAgIHJldHVybiAnJwogICAgZm9yIHNoYSBpbiBvdXQuc3BsaXQoKToKICAgICAgICB0cnk6CiAgICAgICAgICAgIGZpbGVzID0gc3VicHJvY2Vzcy5ydW4oWydnaXQnLCAnc2hvdycsICctLW5hbWUtb25seScsICctLWZvcm1hdD0nLCBzaGFdLAogICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgIGN3ZD1yb290LCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUsIHRpbWVvdXQ9MjApLnN0ZG91dAogICAgICAgIGV4Y2VwdCBFeGNlcHRpb246CiAgICAgICAgICAgIGNvbnRpbnVlCiAgICAgICAgZm9yIG5hbWUgaW4gZmlsZXMuc3BsaXRsaW5lcygpOgogICAgICAgICAgICBtID0gTEFORV9OT1RFX0ZJTEUubWF0Y2gobmFtZS5zdHJpcCgpKQogICAgICAgICAgICBpZiBtIGFuZCBtLmdyb3VwKDEpICE9ICdfaW5kZXgnOgogICAgICAgICAgICAgICAgcmV0dXJuIG0uZ3JvdXAoMSkKICAgIHJldHVybiAnJwoKCmRlZiBnYXBfcm93cyhzdWJqZWN0cywgbGVkZ2VyLCBsYW5lX2Zvcj1Ob25lKTonJycgJSBOCmlmIGxpdmUuY291bnQoYW5jaG9yKSAhPSAxOgogICAgcHJpbnQoJ3ByZXA6IHRoZSBnYXBfcm93cyBzaWduYXR1cmUgaXMgbm90IHRoZXJlIGV4YWN0bHkgb25jZScsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmxpdmUgPSBsaXZlLnJlcGxhY2UoYW5jaG9yLCBoZWxwZXIsIDEpCgojIDIuIHRoZSBsYW5lIGl0c2VsZi4Kb2xkX2xhbmUgPSAiIiIgICAgICAgIGxhbmUgPSAoX2xhbmVfaW4gb3IgJz8nKS5zdHJpcCgpCiAgICAgICAgdGV4dCA9ICdSb3VuZCAlcyAoJXMpOiAlcycgJSAoX251bSwgbGFuZSwgX3RpdGxlX2luLnN0cmlwKCkpIGlmIF9sYW5lX2luIGVsc2UgXFwKICAgICAgICAgICAgICAgJ1JvdW5kICVzOiAlcycgJSAoX251bSwgX3RpdGxlX2luLnN0cmlwKCkpIiIiCm5ld19sYW5lID0gIiIiICAgICAgICBsYW5lID0gKF9sYW5lX2luIG9yICcnKS5zdHJpcCgpCiAgICAgICAgaWYgbm90IGxhbmUgYW5kIGxhbmVfZm9yOgogICAgICAgICAgICB0cnk6CiAgICAgICAgICAgICAgICBsYW5lID0gKGxhbmVfZm9yKF9udW0pIG9yICcnKS5zdHJpcCgpCiAgICAgICAgICAgIGV4Y2VwdCBFeGNlcHRpb246CiAgICAgICAgICAgICAgICBsYW5lID0gJycKICAgICAgICBsYW5lID0gbGFuZSBvciAnPycKICAgICAgICB0ZXh0ID0gJ1JvdW5kICVzICglcyk6ICVzJyAlIChfbnVtLCBsYW5lLCBfdGl0bGVfaW4uc3RyaXAoKSkgaWYgbGFuZSAhPSAnPycgZWxzZSBcXAogICAgICAgICAgICAgICAnUm91bmQgJXM6ICVzJyAlIChfbnVtLCBfdGl0bGVfaW4uc3RyaXAoKSkiIiIKaWYgbGl2ZS5jb3VudChvbGRfbGFuZSkgIT0gMToKICAgIHByaW50KCdwcmVwOiB0aGUgbGFuZSBsaW5lcyBhcmUgbm90IHRoZXJlIGV4YWN0bHkgb25jZScsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmxpdmUgPSBsaXZlLnJlcGxhY2Uob2xkX2xhbmUsIG5ld19sYW5lLCAxKQoKIyAzLiB0aGUgY2FsbGVyIGhhbmRzIHRoZSBoZWxwZXIgaW4uCm9sZF9jYWxsID0gJyAgICAgICAgZm9yIGdhcCBpbiBnYXBfcm93cyhsb2cuc3Rkb3V0LCBib2R5KTonCm5ld19jYWxsID0gJyAgICAgICAgZm9yIGdhcCBpbiBnYXBfcm93cyhsb2cuc3Rkb3V0LCBib2R5LCBsYW5lX2Zvcj1sYW1iZGEgbjogbGFuZV9vZl9yb3VuZChyb290LCBuKSk6JwppZiBsaXZlLmNvdW50KG9sZF9jYWxsKSAhPSAxOgogICAgcHJpbnQoJ3ByZXA6IHRoZSBnYXBfcm93cyBjYWxsIGlzIG5vdCB0aGVyZSBleGFjdGx5IG9uY2UnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQpsaXZlID0gbGl2ZS5yZXBsYWNlKG9sZF9jYWxsLCBuZXdfY2FsbCwgMSkKd3JpdGUoTEFORF9QWSwgbGl2ZSkKcHJpbnQoJ3ByZXA6IGdhcF9yb3dzIGFza3MgdGhlIHJvdW5kIGZvciBpdHMgbGFuZScpCgojIDQuIHRoZSBndWFyZC4KZ3VhcmQgPSBvcGVuKCcvd29ya3NwYWNlL3ZwLXN0b3JhZ2UvZml4Z2FwL2d1YXJkLnRlc3QuY2pzJywgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpLnJlcGxhY2UoJzE0NzA4JywgTikKd3JpdGUoR1VBUkQsIGd1YXJkKQpwcmludCgncHJlcDogdGhlIGd1YXJkIGlzIGluIHBsYWNlJykKCm5vdGUgPSBvcGVuKE5PVEUsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQp3cml0ZShOT1RFLCBub3RlLnJzdHJpcCgnXG4nKSArICdcbicgKyBOT1RFX1RFWFQpCgppbmRleCA9IG9wZW4oJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQpyb3cgPSByZS5zZWFyY2gocidcW3cyMlwubWRcXVwobGFuZS1ub3Rlcy93MjJcLm1kXCkgXHwgKFxkKykgXHwnLCBpbmRleCkKaWYgbm90IHJvdzoKICAgIHByaW50KCdwcmVwOiBubyB3MjIgcm93IGluIGRvY3MvbGFuZS1ub3Rlcy5tZCAtIHJlYWQgaXQnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQppbmRleCA9IGluZGV4Wzpyb3cuc3RhcnQoMSldICsgc3RyKGludChyb3cuZ3JvdXAoMSkpICsgMSkgKyBpbmRleFtyb3cuZW5kKDEpOl0Kd3JpdGUoJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIGluZGV4KQoKYmFzZSA9IHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5zdGRvdXQuc3RyaXAoKQpmaWxlcyA9IFtMQU5EX1BZLCBHVUFSRCwgTk9URSwgJ2RvY3MvbGFuZS1ub3Rlcy5tZCcsIFBSRVAsIExBTkRdCnIgPSBzaCgncHl0aG9uMycsICdzY3JpcHRzL21rcGF0Y2gucHknLCBQQVRDSCwgYmFzZSwgKmZpbGVzKQpzeXMuc3Rkb3V0LndyaXRlKHIuc3Rkb3V0KQppZiByLnJldHVybmNvZGUgIT0gMDoKICAgIHN5cy5zdGRlcnIud3JpdGUoci5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQoKIyA1LiB0aGUgdHdvICI/IiByb3dzIHRoaXMgcm91bmQgY29ycmVjdHMsIGRlY2xhcmVkIHdoZXJlIGxhbmQucHkgcmVhZHMgdGhlbS4Kd2l0aCBvcGVuKFBBVENILCAnYScsIGVuY29kaW5nPSd1dGYtOCcpIGFzIGZoOgogICAgZmgud3JpdGUoJycnCgojIFJvdW5kICVzICh3MjIpOiB0aGUgdHdvIHJvd3MgdGhlIGhvbGUtZmlsbGVyIHdyb3RlIHdpdGggbm8gbGFuZS4gbGFuZC5weSByZWFkcyBSRVBMQUNFRF9ST1dTIGZyb20gdGhlIHBhdGNoIG1vZHVsZSBhbmQgcmV3cml0ZXMKIyBhIHJvdyBpbiBwbGFjZSwgd2hpY2ggaXMgdGhlIG9ubHkgd2F5IGEgcm93IGNvcnJlY3Rpb24gc3Vydml2ZXMgYSBsYW5kaW5nIChhIGRpZmYgb2Ygcm91bmRzL05VTUJFUlMubWQgZG9lcyBub3Q6IHRoZSBsYW5kZXIKIyByZWJ1aWxkcyB0aGF0IGZpbGUgZnJvbSBpdHMgb3duIGJhc2UgYW5kIHRoZSBwYXRjaCdzIHJvd3MgYXJlIGRyb3BwZWQpLgpSRVBMQUNFRF9ST1dTID0gewogICAgIjE0NjYzIjogInwgMTQ2NjMgfCB3MTEgfCAyMDI2LTEyLTI3IHwgUm91bmQgMTQ2NjM6IHRoZSBSYXRlIGJhY2tsb2cgY2FyZCBuYW1lcyB0aGUgcm93cyBpdCBkb2VzIG5vdCBzaG93IHwiLAogICAgIjE0Njc4IjogInwgMTQ2NzggfCB3MTcgfCAyMDI2LTEyLTI3IHwgUm91bmQgMTQ2Nzg6IHRoZSBzdG9yYWdlIGNhcmQncyBzZW50ZW5jZSBmb2xsb3dzIGEgbGFuZ3VhZ2Ugc3dpdGNoIHwiLAp9CicnJyAlIE4pCnByaW50KCdwcmVwOiBSRVBMQUNFRF9ST1dTIGRlY2xhcmVzIHRoZSB0d28gIj8iIHJvd3MnKQpwcmludCgnYmFzZSAnICsgYmFzZSkKcHJpbnQoJ2ZpbGVzICcgKyAnICcuam9pbihmaWxlcyArIFtQQVRDSF0pKQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14708.py') or '.', exist_ok=True)
io.open('scripts/prep-14708.py', 'w', encoding='utf-8', newline='\n').write(F4)
F5 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDcwOCAodzIyKSBsYW5kaW5nOiB0aGUgbGVkZ2VyIGZpbGxzIGEgaG9sZSB3aXRoIHRoZSBsYW5lIHRoZSByb3VuZCBpdHNlbGYgbmFtZXMuIERldGFjaGVkLCBnYXRlK2ZpbmlzaCBpbiBvbmUgY2FsbC4Kc2V0IC11ClJFUE89JHsxOi0ke1ZQX1JFUE86LSRQV0R9fQpjZCAiJFJFUE8iIHx8IGV4aXQgMQpleHBvcnQgVlBfQ0FMTF9CVURHRVQ9OTAwIFZQX0xBTkRfUkVFWEVDPTEgVlBfTE9DS19XQUlUPTYwMCBQWVRIT05ET05UV1JJVEVCWVRFQ09ERT0xCmV4cG9ydCBHSVRfQVVUSE9SX05BTUU9YmhlZGFuaWtoaWxrdW1hci1jb2RlCmV4cG9ydCBHSVRfQVVUSE9SX0VNQUlMPTIyNjY0OTAxNytiaGVkYW5pa2hpbGt1bWFyLWNvZGVAdXNlcnMubm9yZXBseS5naXRodWIuY29tCmV4cG9ydCBHSVRfQ09NTUlUVEVSX05BTUU9YmhlZGFuaWtoaWxrdW1hci1jb2RlCmV4cG9ydCBHSVRfQ09NTUlUVEVSX0VNQUlMPTIyNjY0OTAxNytiaGVkYW5pa2hpbGt1bWFyLWNvZGVAdXNlcnMubm9yZXBseS5naXRodWIuY29tCk49JHtMQU5EX05VTUJFUjotMTQ3MDh9CkJBU0U9JChnaXQgcmV2LXBhcnNlIEhFQUQpCmNhdCA+IC90bXAvbXNnJE4gPDwnTVNHJwpSb3VuZCAxNDcwOCAodzIyKTogdGhlIGxlZGdlciBmaWxscyBhIGhvbGUgd2l0aCB0aGUgbGFuZSB0aGUgcm91bmQgaXRzZWxmIG5hbWVzCk1TRwpjcCAvdG1wL21zZyROIC90bXAvdGl0bGUkTgpjYXQgPiAvdG1wL2JvZHkkTiA8PCdCT0RZJwpUb29saW5nIHJvdW5kOiB0aGUgbGVkZ2VyIGZpbGxzIGEgaG9sZSB3aXRoIHRoZSBsYW5lIHRoZSByb3VuZCBpdHNlbGYgbmFtZXMuIE5vIHVzZXItZmFjaW5nIGNoYW5nZS4KCmxhbmQucHkncyBnYXBfcm93cyBmaWxscyBhIHJvdyBmb3IgZXZlcnkgbGFuZGVkIHJvdW5kIHRoZSBsZWRnZXIgaGFzIG5vbmUgb2YsIGFuZCBpdCB3cm90ZSB0aGUgbGFuZSAiPyIgd2hlbmV2ZXIgdGhlIHN1YmplY3QKY2FycmllZCBub25lIC0gIlJvdW5kIDE0Njc4OiB0aGUgc3RvcmFnZSBjYXJkJ3Mgc2VudGVuY2UgZm9sbG93cyBhIGxhbmd1YWdlIHN3aXRjaCIgaGFzIG5vIGxhbmUgaW4gaXQsIHNvIHRoZSByZWNvcmQgc2FpZCBhIHJvdW5kCmxhbmRlZCBhbmQgY291bGQgbm90IHNheSB3aG8gbGFuZGVkIGl0LiBUd28gcm93cyBvbiBtYWluIGFyZSBpbiB0aGF0IHN0YXRlICgxNDY2MywgMTQ2NzgpIGFuZCAxNDY4MyBoYWQgbm8gcm93IGF0IGFsbC4KClRoZSBsYW5lIGlzIG5vdCBtaXNzaW5nIGZyb20gdGhlIHJlY29yZCwgb25seSBmcm9tIHRoZSBzdWJqZWN0OiBldmVyeSBsYW5lIHdyaXRlcyBpdHMgb3duIG5vdGUgdW5kZXIgZG9jcy9sYW5lLW5vdGVzLywgYW5kIHRoZQpyb3VuZCdzIG93biBjb21taXQgbGlzdHMgdGhlIG9uZSBpdCB0b3VjaGVkLiBnYXBfcm93cyBub3cgYXNrcyB0aGUgY29tbWl0IHdoZW4gdGhlIHN1YmplY3QgZG9lcyBub3Qgc2F5LCB0aHJvdWdoIGxhbmVfb2Zfcm91bmQsCmFuZCBhIHJvdW5kIHRoYXQgdG91Y2hlZCBubyBsYW5lIG5vdGUgc3RpbGwgZ2V0cyAiPyIgcmF0aGVyIHRoYW4gYSBndWVzcy4KClRoaXMgcm91bmQgYWxzbyBjb3JyZWN0cyB0aGUgdHdvICI/IiByb3dzIHRocm91Z2ggUkVQTEFDRURfUk9XUywgdGhlIGRlY2xhcmF0aW9uIGxhbmQucHkgcmVhZHMgZm9yIGEgcm93IGl0IHJld3JpdGVzLCBiZWNhdXNlIGEKZGlmZiBvZiByb3VuZHMvTlVNQkVSUy5tZCBkb2VzIG5vdCBzdXJ2aXZlIGEgbGFuZGluZyAtIHRoZSBsYW5kZXIgcmVidWlsZHMgdGhhdCBmaWxlIGZyb20gaXRzIG93biBiYXNlLiAxNDY4MyBnZXRzIGl0cyByb3cgZnJvbQpnYXBfcm93cyBhdCB0aGlzIGxhbmRpbmcsIHdpdGggdGhlIGxhbmUgaXRzIHN1YmplY3QgYWxyZWFkeSBuYW1lcy4KClJlZC1maXJzdDogdGhlIGd1YXJkIGRyaXZlcyBsYW5kLnB5J3Mgb3duIGdhcF9yb3dzIGFnYWluc3QgdGhpcyByZXBvc2l0b3J5IGFuZCBpcyByZWQgb24gdGhlIGJhc2UgKGdhcF9yb3dzIHRha2VzIG5vIGxhbmVfZm9yKQphbmQgZ3JlZW4gb24gdGhpcyB0cmVlLgpCT0RZCnB5dGhvbjMgc2NyaXB0cy9sYW5kLnB5IC0tdG9vbGluZyAtLWd1YXJkcy1zdWJzZXQgLS1sYW5lIHcyMiAtLWJyYW5jaCB3MjIvcm91bmQtJE4gLS1iYXNlICIkQkFTRSIgXAogIC0tbWVzc2FnZS1maWxlIC90bXAvbXNnJE4gLS10aXRsZS1maWxlIC90bXAvdGl0bGUkTiAtLWJvZHktZmlsZSAvdG1wL2JvZHkkTiBcCiAgLS1maWxlcyBzY3JpcHRzL2xhbmQucHkgXAogICAgdGVzdHMvcm91bmQkTi10aGUtbGVkZ2VyLWZpbGxzLWEtaG9sZS13aXRoLWl0cy1sYW5lLnRlc3QuY2pzIGRvY3MvbGFuZS1ub3Rlcy93MjIubWQgZG9jcy9sYW5lLW5vdGVzLm1kIFwKICAgIHNjcmlwdHMvcGF0Y2gtJE4ucHkgc2NyaXB0cy9wcmVwLSROLnB5IHNjcmlwdHMvbGFuZC0kTi5zaCBcCiAgLS1wYXRjaCBzY3JpcHRzL3BhdGNoLSROLnB5IFwKICAtLXRlc3QgdGVzdHMvcm91bmQkTi10aGUtbGVkZ2VyLWZpbGxzLWEtaG9sZS13aXRoLWl0cy1sYW5lLnRlc3QuY2pzIFwKICAtLXByZXAgIlZQX05VTT0kTiBweXRob24zIHNjcmlwdHMvcHJlcC0kTi5weSIgLS1yZXBvLWRpciAiJFJFUE8iID4gL3RtcC9sYW5kJE4ubG9nIDI+JjEK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14708.sh') or '.', exist_ok=True)
io.open('scripts/land-14708.sh', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
        for gap in gap_rows(log.stdout, body):
        lane = (_lane_in or '?').strip()
        text = 'Round %s (%s): %s' % (_num, lane, _title_in.strip()) if _lane_in else \
def gap_rows(subjects, ledger):
| [w22.md](lane-notes/w22.md) | 20 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""


# Round 14708 (w22): the two rows the hole-filler wrote with no lane. land.py reads REPLACED_ROWS from the patch module and rewrites
# a row in place, which is the only way a row correction survives a landing (a diff of rounds/NUMBERS.md does not: the lander
# rebuilds that file from its own base and the patch's rows are dropped).
REPLACED_ROWS = {
    "14663": "| 14663 | w11 | 2026-12-27 | Round 14663: the Rate backlog card names the rows it does not show |",
    "14678": "| 14678 | w17 | 2026-12-27 | Round 14678: the storage card's sentence follows a language switch |",
}
