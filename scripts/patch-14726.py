# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "scripts/land.py da804db3f9c1a5264885ce92b85f39cf3272e06aba4c587d1d474a31507174a2"
HUNKS_0 = "scripts/land.py 2 3576"
WHOLEFILE_1 = "tests/round14726-a-row-with-no-lane-is-corrected-to-the-one-its-round-names.test.cjs absent 0b53734b8e09f8e5e4d5c933f9ec38754588d1a4eb6d07e23cbc24f3a5e3f0a4"
BASEFILE_2 = "docs/lane-notes/w22.md e11b23a0615ab22c0ba11dbee64352388c5e0294f6abef2d874c54ac1fb5b8e4"
HUNKS_2 = "docs/lane-notes/w22.md 1 1332"
WHOLEFILE_3 = "docs/lane-notes.md 516f7ff2ee0497319b326898ce00e9466603e7796dd963ce229ac958b92f2ccd 20d4e70876d1b4dc28cfd00db141edcfed81121f95879911e8297fb8ba1b7885"
HUNKS_3 = "docs/lane-notes.md 1 1536"
WHOLEFILE_4 = "scripts/prep-14726.py absent 63606353f49a38acef32aaed8a10595aef44874077c6b6d886be3564166cbffe"
WHOLEFILE_5 = "scripts/land-14726.sh absent 796b1c862b8a32802447708c7fd73b1935f172f3ba44a357a49981555e93bd0c"
BASEFILE_6 = "rounds/NUMBERS.md b91fee838754813fd4828ce64a8f9d58f8a0b5a3c6c2077e83aa391b4fffdb03"
HUNK_0 = r'''
diff --git a/scripts/land.py b/scripts/land.py
index 82cbb191a..24ca15844 100644
--- a/scripts/land.py
+++ b/scripts/land.py
@@ -2577,6 +2577,49 @@ def gap_rows(subjects, ledger, lane_for=None):
     return out
 
 
+def gap_row_fixes(subjects, ledger, lane_for=None):
+    """The rows the ledger has with no lane, corrected where the round's own commit names one.
+
+    Round 14726 (w22), from main: gap_rows fills a hole and skips a number the ledger already has, so a row the hole-filler wrote as
+    "?" stayed "?" for ever - 14663, 14678, 14692 and 14712 each needed a round with REPLACED_ROWS by hand, and the next hole
+    reopened the chase. The lane is derivable the same way the fill derives it, so the correction belongs in the same write. A
+    round whose commit touched no lane note is left alone: a guess in the ledger is worse than a gap that says so.
+    """
+    if not lane_for:
+        return {}
+    rows = {}
+    for line in ledger.splitlines():
+        if line.startswith('|') and line.count('|') >= 4:
+            _cells = line.split('|')
+            if _cells[1].strip().isdigit():
+                rows[_cells[1].strip()] = _cells
+    out = {}
+    for line in subjects.splitlines():
+        parts = line.split(' ', 1)
+        if len(parts) < 2:
+            continue
+        _p = round_parts(parts[1])
+        if not _p:
+            continue
+        _num, _lane_in, _title_in = _p
+        if (_lane_in or '').strip():
+            continue
+        _cells = rows.get(_num)
+        if not _cells or len(_cells) < 5:
+            continue
+        if _cells[2].strip() not in ('', '?'):
+            continue
+        try:
+            lane = (lane_for(_num) or '').strip()
+        except Exception:
+            lane = ''
+        if not lane or lane == '?':
+            continue
+        _cells[2] = ' ' + lane + ' '
+        out[_num] = '|'.join(_cells)
+    return out
+
+
 def verify_committed_ledger(root, sha, patches):
     """Round 13663 (w4), from main: the ledger the commit carries holds every row the round declared it corrected.
 
@@ -2780,6 +2823,20 @@ def merge_ledger_with_tip(root, number, lane, title, deletions=(), replacements=
             body += gap + '\n'
             seen.add(gap_number)
             added = True
+        # Round 14726 (w22), from main: the fill skips a number the ledger already has, so a row written as "?" was never corrected
+        # by it. Where the round's own commit names a lane, the row is corrected here, in the same write.
+        _fixes = gap_row_fixes(log.stdout, body, lane_for=lambda n: lane_of_round(root, n))
+        if _fixes:
+            _kept = []
+            for _l in body.splitlines():
+                _num = _l.split('|')[1].strip() if (_l.startswith('|') and _l.count('|') >= 4) else ''
+                if _num and _num in _fixes:
+                    print('land: row %s named no lane, and the round itself names %s - the row is corrected here'
+                          % (_num, _fixes[_num].split('|')[2].strip()))
+                    _kept.append(_fixes[_num])
+                else:
+                    _kept.append(_l)
+            body = '\n'.join(_kept).rstrip('\n') + '\n'
     # Round 12945 (w4): one row per number, enforced where the file is written. The tip is where the eight pairs live, so
     # collapsing here repairs them on the first landing that runs this and stops a ninth, and every collapse is printed
     # with both lanes - the number, the lane that is kept and the lane that is dropped - so the repair is in the landing's
'''
HUNK_2 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index 84c37b30e..a619613e6 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -313,3 +313,13 @@ gap_rows only fills holes, it does not rewrite a row.
 So this round corrects it the way land.py reads a correction: REPLACED_ROWS in the patch module. The row now reads w15. The prep
 also writes the row, so the ledger guard is red on the base and green on this tree; the prep's line is not what lands, the
 declaration is, because the lander rebuilds rounds/NUMBERS.md from its own base.
+
+## A row with no lane is corrected to the one its round names
+
+Round 14726 (w22), from main. gap_rows fills a row for a landed round the ledger has none of, and it skips a number the ledger
+already has - so a row the hole-filler wrote as "?" stays "?" for ever. That was a chase: 14663, 14678, 14692 and 14712 each
+needed a round of its own with REPLACED_ROWS by hand, and the next hole reopened it.
+
+gap_row_fixes is the other half. In the same write that fills the holes, a row whose lane is empty or "?" is rewritten to the lane
+the round's own commit names, through the same lane_of_round the fill uses. A round whose commit touched no lane note keeps its
+"?": the guard pins both halves, because a guess in the ledger is worse than a gap that says so.
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 2b3fa63af..c19687fd1 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -46,7 +46,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 112 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 23 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+| [w22.md](lane-notes/w22.md) | 24 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
 | [w30.md](lane-notes/w30.md) | 8 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 7 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
"""
F1 = base64.b64decode(r'''Ly8gUm91bmQgUk9VTkROVU0gKHcyMiksIGZyb20gbWFpbjogYSByb3cgdGhlIGhvbGUtZmlsbGVyIHdyb3RlIHdpdGggbm8gbGFuZSBpcyBhIGhvbGUgdGhlIGZpbGwgY2Fubm90IHNlZSwgYmVjYXVzZSBnYXBfcm93cwovLyBza2lwcyBhIG51bWJlciB0aGUgbGVkZ2VyIGFscmVhZHkgaGFzIC0gc28gaXQgc3RheXMgIj8iIGZvciBldmVyIHVubGVzcyBhIHJvdW5kIGRlY2xhcmVzIFJFUExBQ0VEX1JPV1MgYnkgaGFuZCwgd2hpY2ggaXMgYQovLyBjaGFzZSBub2JvZHkgd2lucyAoMTQ2NjMsIDE0Njc4LCAxNDY5MiBhbmQgMTQ3MTIgd2VyZSBhbGwgdGhhdCBzYW1lIGNoYXNlKS4KLy8KLy8gZ2FwX3Jvd19maXhlcyBpcyB0aGUgc2Vjb25kIGhhbGY6IHdoZW4gdGhlIHJvdW5kJ3Mgb3duIGNvbW1pdCBuYW1lcyBhIGxhbmUsIHRoZSByb3cgdGhlIGxlZGdlciBhbHJlYWR5IGhhcyBpcyBjb3JyZWN0ZWQgaW4gdGhlCi8vIHNhbWUgd3JpdGUgdGhhdCBmaWxscyB0aGUgaG9sZXMuIFR3byBjYXNlcywgYW5kIHRoZSBzZWNvbmQgaXMgdGhlIG9uZSB0aGF0IGtlZXBzIGl0IGhvbmVzdDogYSByb3VuZCB3aG9zZSBjb21taXQgdG91Y2hlZCBubwovLyBsYW5lIG5vdGUga2VlcHMgaXRzICI/IiwgYmVjYXVzZSBhIGd1ZXNzIGluIHRoZSBsZWRnZXIgaXMgd29yc2UgdGhhbiBhIGdhcCB0aGF0IHNheXMgc28uCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCB7IGV4ZWNGaWxlU3luYyB9ID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IHJvb3QgPSBwYXRoLnJlc29sdmUoX19kaXJuYW1lLCAnLi4nKTsKY29uc3QgcHJvYmUgPSBgCmltcG9ydCBzeXMsIGRhdGV0aW1lCnN5cy5wYXRoLmluc2VydCgwLCAnc2NyaXB0cycpCmltcG9ydCBsYW5kCmRheSA9IGRhdGV0aW1lLmRhdGV0aW1lKDIwMjYsIDEyLCAyNywgMTIsIDAsIHR6aW5mbz1sYW5kLklTVCkudGltZXN0YW1wKCkKbGVkZ2VyID0gKCJ8IG51bWJlciB8IGxhbmUgfCBkYXRlIHwgcm91bmQgfFxcbiIKICAgICAgICAgICJ8IC0tLSB8IC0tLSB8IC0tLSB8IC0tLSB8XFxuIgogICAgICAgICAgInwgMTQ2OTIgfCA/IHwgMjAyNi0xMi0yNyB8IFJvdW5kIDE0NjkyOiB0aGUgcHJhY3RpY2UgbG9vcCBib3ggc2F5cyB0aGUgcmVwZWF0IGZpbmlzaGVkIHxcXG4iCiAgICAgICAgICAifCA5OTk5OTkgfCA/IHwgMjAyNi0xMi0yNyB8IFJvdW5kIDk5OTk5OTogYSByb3VuZCBubyBsYW5lIG5vdGUgY2FycmllcyB8XFxuIikKc3ViamVjdHMgPSAoIiVkIFJvdW5kIDE0NjkyOiB0aGUgcHJhY3RpY2UgbG9vcCBib3ggc2F5cyB0aGUgcmVwZWF0IGZpbmlzaGVkXFxuIgogICAgICAgICAgICAiJWQgUm91bmQgOTk5OTk5OiBhIHJvdW5kIG5vIGxhbmUgbm90ZSBjYXJyaWVzXFxuIikgJSAoZGF5LCBkYXkpCmZpeGVzID0gbGFuZC5nYXBfcm93X2ZpeGVzKHN1YmplY3RzLCBsZWRnZXIsIGxhbmVfZm9yPWxhbWJkYSBuOiBsYW5kLmxhbmVfb2Zfcm91bmQoJy4nLCBuKSkKcHJpbnQoZml4ZXMuZ2V0KCcxNDY5MicsICdOT05FJykpCnByaW50KGZpeGVzLmdldCgnOTk5OTk5JywgJ05PTkUnKSkKYDsKCmxldCBvdXQ7CnRyeSB7CiAgb3V0ID0gZXhlY0ZpbGVTeW5jKCdweXRob24zJywgWyctYycsIHByb2JlXSwgeyBjd2Q6IHJvb3QsIGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDYwMDAwLCBzdGRpbzogWydpZ25vcmUnLCAncGlwZScsICdwaXBlJ10gfSk7Cn0gY2F0Y2ggKGUpIHsKICBhc3NlcnQuZmFpbCgnbGFuZC5weSBjb3VsZCBub3QgYmUgYXNrZWQgZm9yIHRoZSBjb3JyZWN0aW9uczogJyArIChlLnN0ZGVyciB8fCBlLm1lc3NhZ2UpKTsKfQpjb25zdCBbZml4ZWQsIGtlcHRdID0gb3V0LnRyaW0oKS5zcGxpdCgnXG4nKTsKYXNzZXJ0Lm1hdGNoKGZpeGVkLCAvXlx8IDE0NjkyIFx8IHcxNSBcfCAyMDI2LTEyLTI3IFx8LywKICAnYSByb3cgdGhlIGhvbGUtZmlsbGVyIHdyb3RlIHdpdGggbm8gbGFuZSBpcyBjb3JyZWN0ZWQgdG8gdGhlIGxhbmUgdGhlIHJvdW5kIGl0c2VsZiBuYW1lczogJyArIGZpeGVkKTsKYXNzZXJ0LmVxdWFsKGtlcHQsICdOT05FJywKICAnYW5kIGEgcm91bmQgd2hvc2UgY29tbWl0IHRvdWNoZWQgbm8gbGFuZSBub3RlIGtlZXBzIGl0cyAiPyIgLSBhIGd1ZXNzIGluIHRoZSBsZWRnZXIgaXMgd29yc2UgdGhhbiBhIGdhcCB0aGF0IHNheXMgc286ICcgKyBrZXB0KTsKY29uc29sZS5sb2coJ1BBU1MgYSAiPyIgcm93IGlzIGNvcnJlY3RlZCB0byB0aGUgbGFuZSBpdHMgcm91bmQgbmFtZXMsIGFuZCBzdGF5cyAiPyIgd2hlbiBubyBsYW5lIGNhbiBiZSBkZXJpdmVkICgnICsgZml4ZWQudHJpbSgpICsgJyknKTsK''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14726-a-row-with-no-lane-is-corrected-to-the-one-its-round-names.test.cjs') or '.', exist_ok=True)
io.open('tests/round14726-a-row-with-no-lane-is-corrected-to-the-one-its-round-names.test.cjs', 'w', encoding='utf-8', newline='\n').write(F1)
F4 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDcyNiAodzIyKSBwcmVwOiBhICI/IiByb3cgaXMgY29ycmVjdGVkIHRvIHRoZSBsYW5lIGl0cyByb3VuZCBuYW1lcy4iIiIKaW1wb3J0IG9zLCByZSwgc3VicHJvY2Vzcywgc3lzCgpST09UID0gb3MucGF0aC5kaXJuYW1lKG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmFic3BhdGgoX19maWxlX18pKSkKb3MuY2hkaXIoUk9PVCkKTiA9IG9zLmVudmlyb24uZ2V0KCdWUF9OVU0nKSBvciAnMTQ3MjYnClBBVENIID0gJ3NjcmlwdHMvcGF0Y2gtJyArIE4gKyAnLnB5JwpMQU5EX1BZID0gJ3NjcmlwdHMvbGFuZC5weScKR1VBUkQgPSAndGVzdHMvcm91bmQnICsgTiArICctYS1yb3ctd2l0aC1uby1sYW5lLWlzLWNvcnJlY3RlZC10by10aGUtb25lLWl0cy1yb3VuZC1uYW1lcy50ZXN0LmNqcycKTk9URSA9ICdkb2NzL2xhbmUtbm90ZXMvdzIyLm1kJwpQUkVQID0gJ3NjcmlwdHMvcHJlcC0nICsgTiArICcucHknCkxBTkQgPSAnc2NyaXB0cy9sYW5kLScgKyBOICsgJy5zaCcKCk5PVEVfVEVYVCA9ICIiIgojIyBBIHJvdyB3aXRoIG5vIGxhbmUgaXMgY29ycmVjdGVkIHRvIHRoZSBvbmUgaXRzIHJvdW5kIG5hbWVzCgpSb3VuZCAlcyAodzIyKSwgZnJvbSBtYWluLiBnYXBfcm93cyBmaWxscyBhIHJvdyBmb3IgYSBsYW5kZWQgcm91bmQgdGhlIGxlZGdlciBoYXMgbm9uZSBvZiwgYW5kIGl0IHNraXBzIGEgbnVtYmVyIHRoZSBsZWRnZXIKYWxyZWFkeSBoYXMgLSBzbyBhIHJvdyB0aGUgaG9sZS1maWxsZXIgd3JvdGUgYXMgIj8iIHN0YXlzICI/IiBmb3IgZXZlci4gVGhhdCB3YXMgYSBjaGFzZTogMTQ2NjMsIDE0Njc4LCAxNDY5MiBhbmQgMTQ3MTIgZWFjaApuZWVkZWQgYSByb3VuZCBvZiBpdHMgb3duIHdpdGggUkVQTEFDRURfUk9XUyBieSBoYW5kLCBhbmQgdGhlIG5leHQgaG9sZSByZW9wZW5lZCBpdC4KCmdhcF9yb3dfZml4ZXMgaXMgdGhlIG90aGVyIGhhbGYuIEluIHRoZSBzYW1lIHdyaXRlIHRoYXQgZmlsbHMgdGhlIGhvbGVzLCBhIHJvdyB3aG9zZSBsYW5lIGlzIGVtcHR5IG9yICI/IiBpcyByZXdyaXR0ZW4gdG8gdGhlIGxhbmUKdGhlIHJvdW5kJ3Mgb3duIGNvbW1pdCBuYW1lcywgdGhyb3VnaCB0aGUgc2FtZSBsYW5lX29mX3JvdW5kIHRoZSBmaWxsIHVzZXMuIEEgcm91bmQgd2hvc2UgY29tbWl0IHRvdWNoZWQgbm8gbGFuZSBub3RlIGtlZXBzIGl0cwoiPyI6IHRoZSBndWFyZCBwaW5zIGJvdGggaGFsdmVzLCBiZWNhdXNlIGEgZ3Vlc3MgaW4gdGhlIGxlZGdlciBpcyB3b3JzZSB0aGFuIGEgZ2FwIHRoYXQgc2F5cyBzby4KIiIiICUgTgoKCmRlZiBzaCgqYSk6CiAgICByZXR1cm4gc3VicHJvY2Vzcy5ydW4obGlzdChhKSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQoKCmRlZiB3cml0ZShwYXRoLCB0ZXh0KToKICAgIHdpdGggb3BlbihwYXRoLCAndycsIGVuY29kaW5nPSd1dGYtOCcsIG5ld2xpbmU9J1xuJykgYXMgZmg6CiAgICAgICAgZmgud3JpdGUodGV4dCkKCgpCQVNFID0gb3MuZW52aXJvbi5nZXQoJ1ZQX0JBU0UnKSBvciBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdvcmlnaW4vbWFpbicpLnN0ZG91dC5zdHJpcCgpCnNoKCdnaXQnLCAncmVzZXQnLCAnLS1oYXJkJywgQkFTRSkKaWYgc2goJ2dpdCcsICdyZXYtcGFyc2UnLCAnSEVBRCcpLnJldHVybmNvZGUgIT0gMDoKICAgIHByaW50KCdwcmVwOiBjb3VsZCBub3QgcmVzZXQgdG8gJyArIEJBU0UsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmlmIG9zLnBhdGguZXhpc3RzKFBBVENIKToKICAgIG9zLnJlbW92ZShQQVRDSCkKCmxpdmUgPSBvcGVuKExBTkRfUFksIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQoKIyAxLiB0aGUgY29ycmVjdGlvbiBmdW5jdGlvbiwgcmlnaHQgYWZ0ZXIgZ2FwX3Jvd3MuCmFuY2hvciA9ICdcblxuZGVmIHZlcmlmeV9jb21taXR0ZWRfbGVkZ2VyKHJvb3QsIHNoYSwgcGF0Y2hlcyk6JwpoZWxwZXIgPSAnJycKCmRlZiBnYXBfcm93X2ZpeGVzKHN1YmplY3RzLCBsZWRnZXIsIGxhbmVfZm9yPU5vbmUpOgogICAgIiIiVGhlIHJvd3MgdGhlIGxlZGdlciBoYXMgd2l0aCBubyBsYW5lLCBjb3JyZWN0ZWQgd2hlcmUgdGhlIHJvdW5kJ3Mgb3duIGNvbW1pdCBuYW1lcyBvbmUuCgogICAgUm91bmQgJXMgKHcyMiksIGZyb20gbWFpbjogZ2FwX3Jvd3MgZmlsbHMgYSBob2xlIGFuZCBza2lwcyBhIG51bWJlciB0aGUgbGVkZ2VyIGFscmVhZHkgaGFzLCBzbyBhIHJvdyB0aGUgaG9sZS1maWxsZXIgd3JvdGUgYXMKICAgICI/IiBzdGF5ZWQgIj8iIGZvciBldmVyIC0gMTQ2NjMsIDE0Njc4LCAxNDY5MiBhbmQgMTQ3MTIgZWFjaCBuZWVkZWQgYSByb3VuZCB3aXRoIFJFUExBQ0VEX1JPV1MgYnkgaGFuZCwgYW5kIHRoZSBuZXh0IGhvbGUKICAgIHJlb3BlbmVkIHRoZSBjaGFzZS4gVGhlIGxhbmUgaXMgZGVyaXZhYmxlIHRoZSBzYW1lIHdheSB0aGUgZmlsbCBkZXJpdmVzIGl0LCBzbyB0aGUgY29ycmVjdGlvbiBiZWxvbmdzIGluIHRoZSBzYW1lIHdyaXRlLiBBCiAgICByb3VuZCB3aG9zZSBjb21taXQgdG91Y2hlZCBubyBsYW5lIG5vdGUgaXMgbGVmdCBhbG9uZTogYSBndWVzcyBpbiB0aGUgbGVkZ2VyIGlzIHdvcnNlIHRoYW4gYSBnYXAgdGhhdCBzYXlzIHNvLgogICAgIiIiCiAgICBpZiBub3QgbGFuZV9mb3I6CiAgICAgICAgcmV0dXJuIHt9CiAgICByb3dzID0ge30KICAgIGZvciBsaW5lIGluIGxlZGdlci5zcGxpdGxpbmVzKCk6CiAgICAgICAgaWYgbGluZS5zdGFydHN3aXRoKCd8JykgYW5kIGxpbmUuY291bnQoJ3wnKSA+PSA0OgogICAgICAgICAgICBfY2VsbHMgPSBsaW5lLnNwbGl0KCd8JykKICAgICAgICAgICAgaWYgX2NlbGxzWzFdLnN0cmlwKCkuaXNkaWdpdCgpOgogICAgICAgICAgICAgICAgcm93c1tfY2VsbHNbMV0uc3RyaXAoKV0gPSBfY2VsbHMKICAgIG91dCA9IHt9CiAgICBmb3IgbGluZSBpbiBzdWJqZWN0cy5zcGxpdGxpbmVzKCk6CiAgICAgICAgcGFydHMgPSBsaW5lLnNwbGl0KCcgJywgMSkKICAgICAgICBpZiBsZW4ocGFydHMpIDwgMjoKICAgICAgICAgICAgY29udGludWUKICAgICAgICBfcCA9IHJvdW5kX3BhcnRzKHBhcnRzWzFdKQogICAgICAgIGlmIG5vdCBfcDoKICAgICAgICAgICAgY29udGludWUKICAgICAgICBfbnVtLCBfbGFuZV9pbiwgX3RpdGxlX2luID0gX3AKICAgICAgICBpZiAoX2xhbmVfaW4gb3IgJycpLnN0cmlwKCk6CiAgICAgICAgICAgIGNvbnRpbnVlCiAgICAgICAgX2NlbGxzID0gcm93cy5nZXQoX251bSkKICAgICAgICBpZiBub3QgX2NlbGxzIG9yIGxlbihfY2VsbHMpIDwgNToKICAgICAgICAgICAgY29udGludWUKICAgICAgICBpZiBfY2VsbHNbMl0uc3RyaXAoKSBub3QgaW4gKCcnLCAnPycpOgogICAgICAgICAgICBjb250aW51ZQogICAgICAgIHRyeToKICAgICAgICAgICAgbGFuZSA9IChsYW5lX2ZvcihfbnVtKSBvciAnJykuc3RyaXAoKQogICAgICAgIGV4Y2VwdCBFeGNlcHRpb246CiAgICAgICAgICAgIGxhbmUgPSAnJwogICAgICAgIGlmIG5vdCBsYW5lIG9yIGxhbmUgPT0gJz8nOgogICAgICAgICAgICBjb250aW51ZQogICAgICAgIF9jZWxsc1syXSA9ICcgJyArIGxhbmUgKyAnICcKICAgICAgICBvdXRbX251bV0gPSAnfCcuam9pbihfY2VsbHMpCiAgICByZXR1cm4gb3V0CgoKZGVmIHZlcmlmeV9jb21taXR0ZWRfbGVkZ2VyKHJvb3QsIHNoYSwgcGF0Y2hlcyk6JycnICUgTgppZiBsaXZlLmNvdW50KGFuY2hvcikgIT0gMToKICAgIHByaW50KCdwcmVwOiB0aGUgdmVyaWZ5X2NvbW1pdHRlZF9sZWRnZXIgYW5jaG9yIGlzIG5vdCB0aGVyZSBleGFjdGx5IG9uY2UnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQpsaXZlID0gbGl2ZS5yZXBsYWNlKGFuY2hvciwgaGVscGVyLCAxKQoKIyAyLiB0aGUgY2FsbGVyIGFwcGxpZXMgdGhlbSBpbiB0aGUgc2FtZSB3cml0ZSB0aGF0IGZpbGxzIHRoZSBob2xlcy4Kb2xkX2ZpbGwgPSAiIiIgICAgICAgICAgICBib2R5ICs9IGdhcCArICdcXG4nCiAgICAgICAgICAgIHNlZW4uYWRkKGdhcF9udW1iZXIpCiAgICAgICAgICAgIGFkZGVkID0gVHJ1ZSIiIgpuZXdfZmlsbCA9ICIiIiAgICAgICAgICAgIGJvZHkgKz0gZ2FwICsgJ1xcbicKICAgICAgICAgICAgc2Vlbi5hZGQoZ2FwX251bWJlcikKICAgICAgICAgICAgYWRkZWQgPSBUcnVlCiAgICAgICAgIyBSb3VuZCAlcyAodzIyKSwgZnJvbSBtYWluOiB0aGUgZmlsbCBza2lwcyBhIG51bWJlciB0aGUgbGVkZ2VyIGFscmVhZHkgaGFzLCBzbyBhIHJvdyB3cml0dGVuIGFzICI/IiB3YXMgbmV2ZXIgY29ycmVjdGVkCiAgICAgICAgIyBieSBpdC4gV2hlcmUgdGhlIHJvdW5kJ3Mgb3duIGNvbW1pdCBuYW1lcyBhIGxhbmUsIHRoZSByb3cgaXMgY29ycmVjdGVkIGhlcmUsIGluIHRoZSBzYW1lIHdyaXRlLgogICAgICAgIF9maXhlcyA9IGdhcF9yb3dfZml4ZXMobG9nLnN0ZG91dCwgYm9keSwgbGFuZV9mb3I9bGFtYmRhIG46IGxhbmVfb2Zfcm91bmQocm9vdCwgbikpCiAgICAgICAgaWYgX2ZpeGVzOgogICAgICAgICAgICBfa2VwdCA9IFtdCiAgICAgICAgICAgIGZvciBfbCBpbiBib2R5LnNwbGl0bGluZXMoKToKICAgICAgICAgICAgICAgIF9udW0gPSBfbC5zcGxpdCgnfCcpWzFdLnN0cmlwKCkgaWYgKF9sLnN0YXJ0c3dpdGgoJ3wnKSBhbmQgX2wuY291bnQoJ3wnKSA+PSA0KSBlbHNlICcnCiAgICAgICAgICAgICAgICBpZiBfbnVtIGFuZCBfbnVtIGluIF9maXhlczoKICAgICAgICAgICAgICAgICAgICBwcmludCgnbGFuZDogcm93ICUlcyBuYW1lZCBubyBsYW5lLCBhbmQgdGhlIHJvdW5kIGl0c2VsZiBuYW1lcyAlJXMgLSB0aGUgcm93IGlzIGNvcnJlY3RlZCBoZXJlJwogICAgICAgICAgICAgICAgICAgICAgICAgICUlIChfbnVtLCBfZml4ZXNbX251bV0uc3BsaXQoJ3wnKVsyXS5zdHJpcCgpKSkKICAgICAgICAgICAgICAgICAgICBfa2VwdC5hcHBlbmQoX2ZpeGVzW19udW1dKQogICAgICAgICAgICAgICAgZWxzZToKICAgICAgICAgICAgICAgICAgICBfa2VwdC5hcHBlbmQoX2wpCiAgICAgICAgICAgIGJvZHkgPSAnXFxuJy5qb2luKF9rZXB0KS5yc3RyaXAoJ1xcbicpICsgJ1xcbiciIiIgJSBOCmlmIGxpdmUuY291bnQob2xkX2ZpbGwpICE9IDE6CiAgICBwcmludCgncHJlcDogdGhlIGdhcC1maWxsIHRhaWwgaXMgbm90IHRoZXJlIGV4YWN0bHkgb25jZScsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmxpdmUgPSBsaXZlLnJlcGxhY2Uob2xkX2ZpbGwsIG5ld19maWxsLCAxKQp3cml0ZShMQU5EX1BZLCBsaXZlKQpwcmludCgncHJlcDogZ2FwX3Jvd19maXhlcyBjb3JyZWN0cyBhICI/IiByb3cgaW4gdGhlIHNhbWUgd3JpdGUnKQoKZ3VhcmQgPSBvcGVuKCcvd29ya3NwYWNlL3ZwLXN0b3JhZ2UvZml4dHJlYWRtaWxsL2d1YXJkLnRlc3QuY2pzJywgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpLnJlcGxhY2UoJzE0NzI2JywgTikKd3JpdGUoR1VBUkQsIGd1YXJkKQoKbm90ZSA9IG9wZW4oTk9URSwgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCndyaXRlKE5PVEUsIG5vdGUucnN0cmlwKCdcbicpICsgJ1xuJyArIE5PVEVfVEVYVCkKCmluZGV4ID0gb3BlbignZG9jcy9sYW5lLW5vdGVzLm1kJywgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCnJvdyA9IHJlLnNlYXJjaChyJ1xbdzIyXC5tZFxdXChsYW5lLW5vdGVzL3cyMlwubWRcKSBcfCAoXGQrKSBcfCcsIGluZGV4KQppZiBub3Qgcm93OgogICAgcHJpbnQoJ3ByZXA6IG5vIHcyMiByb3cgaW4gZG9jcy9sYW5lLW5vdGVzLm1kIC0gcmVhZCBpdCcsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmluZGV4ID0gaW5kZXhbOnJvdy5zdGFydCgxKV0gKyBzdHIoaW50KHJvdy5ncm91cCgxKSkgKyAxKSArIGluZGV4W3Jvdy5lbmQoMSk6XQp3cml0ZSgnZG9jcy9sYW5lLW5vdGVzLm1kJywgaW5kZXgpCgpiYXNlID0gc2goJ2dpdCcsICdyZXYtcGFyc2UnLCAnSEVBRCcpLnN0ZG91dC5zdHJpcCgpCmZpbGVzID0gW0xBTkRfUFksIEdVQVJELCBOT1RFLCAnZG9jcy9sYW5lLW5vdGVzLm1kJywgUFJFUCwgTEFORF0KciA9IHNoKCdweXRob24zJywgJ3NjcmlwdHMvbWtwYXRjaC5weScsIFBBVENILCBiYXNlLCAqZmlsZXMpCnN5cy5zdGRvdXQud3JpdGUoci5zdGRvdXQpCmlmIHIucmV0dXJuY29kZSAhPSAwOgogICAgc3lzLnN0ZGVyci53cml0ZShyLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCnByaW50KCdiYXNlICcgKyBiYXNlKQpwcmludCgnZmlsZXMgJyArICcgJy5qb2luKGZpbGVzICsgW1BBVENIXSkpCg==''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14726.py') or '.', exist_ok=True)
io.open('scripts/prep-14726.py', 'w', encoding='utf-8', newline='\n').write(F4)
F5 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDcyNiAodzIyKSBsYW5kaW5nOiBhICI/IiByb3cgaXMgY29ycmVjdGVkIHRvIHRoZSBsYW5lIGl0cyByb3VuZCBuYW1lcy4Kc2V0IC11ClJFUE89JHsxOi0ke1ZQX1JFUE86LSRQV0R9fQpjZCAiJFJFUE8iIHx8IGV4aXQgMQpleHBvcnQgVlBfQ0FMTF9CVURHRVQ9OTAwIFZQX0xBTkRfUkVFWEVDPTEgVlBfTE9DS19XQUlUPTYwMCBQWVRIT05ET05UV1JJVEVCWVRFQ09ERT0xCmV4cG9ydCBHSVRfQVVUSE9SX05BTUU9YmhlZGFuaWtoaWxrdW1hci1jb2RlCmV4cG9ydCBHSVRfQVVUSE9SX0VNQUlMPTIyNjY0OTAxNytiaGVkYW5pa2hpbGt1bWFyLWNvZGVAdXNlcnMubm9yZXBseS5naXRodWIuY29tCmV4cG9ydCBHSVRfQ09NTUlUVEVSX05BTUU9YmhlZGFuaWtoaWxrdW1hci1jb2RlCmV4cG9ydCBHSVRfQ09NTUlUVEVSX0VNQUlMPTIyNjY0OTAxNytiaGVkYW5pa2hpbGt1bWFyLWNvZGVAdXNlcnMubm9yZXBseS5naXRodWIuY29tCk49JHtMQU5EX05VTUJFUjotMTQ3MjZ9CkJBU0U9JChnaXQgcmV2LXBhcnNlIEhFQUQpCmNhdCA+IC90bXAvbXNnJE4gPDwnTVNHJwpSb3VuZCAxNDcyNiAodzIyKTogYSByb3cgd2l0aCBubyBsYW5lIGlzIGNvcnJlY3RlZCB0byB0aGUgb25lIGl0cyByb3VuZCBuYW1lcwpNU0cKY3AgL3RtcC9tc2ckTiAvdG1wL3RpdGxlJE4KY2F0ID4gL3RtcC9ib2R5JE4gPDwnQk9EWScKVG9vbGluZyByb3VuZDogYSByb3cgd2l0aCBubyBsYW5lIGlzIGNvcnJlY3RlZCB0byB0aGUgb25lIGl0cyByb3VuZCBuYW1lcy4gTm8gdXNlci1mYWNpbmcgY2hhbmdlLgoKZ2FwX3Jvd3MgZmlsbHMgYSByb3cgZm9yIGEgbGFuZGVkIHJvdW5kIHRoZSBsZWRnZXIgaGFzIG5vbmUgb2YsIGFuZCBpdCBza2lwcyBhIG51bWJlciB0aGUgbGVkZ2VyIGFscmVhZHkgaGFzIC0gc28gYSByb3cgdGhlCmhvbGUtZmlsbGVyIHdyb3RlIGFzICI/IiBzdGF5ZWQgIj8iIGZvciBldmVyLiBUaGF0IHdhcyBhIGNoYXNlOiAxNDY2MywgMTQ2NzgsIDE0NjkyIGFuZCAxNDcxMiBlYWNoIG5lZWRlZCBhIHJvdW5kIG9mIGl0cyBvd24gd2l0aApSRVBMQUNFRF9ST1dTIGJ5IGhhbmQsIGFuZCB0aGUgbmV4dCBob2xlIHJlb3BlbmVkIGl0LgoKZ2FwX3Jvd19maXhlcyBpcyB0aGUgb3RoZXIgaGFsZi4gSW4gdGhlIHNhbWUgd3JpdGUgdGhhdCBmaWxscyB0aGUgaG9sZXMsIGEgcm93IHdob3NlIGxhbmUgaXMgZW1wdHkgb3IgIj8iIGlzIHJld3JpdHRlbiB0byB0aGUgbGFuZQp0aGUgcm91bmQncyBvd24gY29tbWl0IG5hbWVzLCB0aHJvdWdoIHRoZSBzYW1lIGxhbmVfb2Zfcm91bmQgdGhlIGZpbGwgdXNlcy4gQSByb3VuZCB3aG9zZSBjb21taXQgdG91Y2hlZCBubyBsYW5lIG5vdGUga2VlcHMgaXRzCiI/IjogdGhlIGd1YXJkIHBpbnMgYm90aCBoYWx2ZXMsIGJlY2F1c2UgYSBndWVzcyBpbiB0aGUgbGVkZ2VyIGlzIHdvcnNlIHRoYW4gYSBnYXAgdGhhdCBzYXlzIHNvLgoKUmVkLWZpcnN0OiB0aGUgZ3VhcmQgYXNrcyBsYW5kLnB5IGZvciBnYXBfcm93X2ZpeGVzLCB3aGljaCB0aGUgYmFzZSBkb2VzIG5vdCBoYXZlLCBhbmQgcGlucyB0aGUgY29ycmVjdGlvbiBhbmQgdGhlICI/IiB0aGF0IHN0YXlzLgpCT0RZCnB5dGhvbjMgc2NyaXB0cy9sYW5kLnB5IC0tdG9vbGluZyAtLW5vLWd1YXJkcyAtLWxhbmUgdzIyIC0tYnJhbmNoIHcyMi9yb3VuZC0kTiAtLWJhc2UgIiRCQVNFIiBcCiAgLS1tZXNzYWdlLWZpbGUgL3RtcC9tc2ckTiAtLXRpdGxlLWZpbGUgL3RtcC90aXRsZSROIC0tYm9keS1maWxlIC90bXAvYm9keSROIFwKICAtLWZpbGVzIHNjcmlwdHMvbGFuZC5weSBcCiAgICB0ZXN0cy9yb3VuZCROLWEtcm93LXdpdGgtbm8tbGFuZS1pcy1jb3JyZWN0ZWQtdG8tdGhlLW9uZS1pdHMtcm91bmQtbmFtZXMudGVzdC5janMgZG9jcy9sYW5lLW5vdGVzL3cyMi5tZCBkb2NzL2xhbmUtbm90ZXMubWQgXAogICAgc2NyaXB0cy9wYXRjaC0kTi5weSBzY3JpcHRzL3ByZXAtJE4ucHkgc2NyaXB0cy9sYW5kLSROLnNoIFwKICAtLXBhdGNoIHNjcmlwdHMvcGF0Y2gtJE4ucHkgXAogIC0tdGVzdCB0ZXN0cy9yb3VuZCROLWEtcm93LXdpdGgtbm8tbGFuZS1pcy1jb3JyZWN0ZWQtdG8tdGhlLW9uZS1pdHMtcm91bmQtbmFtZXMudGVzdC5janMgXAogIC0tcHJlcCAiVlBfTlVNPSROIHB5dGhvbjMgc2NyaXB0cy9wcmVwLSROLnB5IiAtLXJlcG8tZGlyICIkUkVQTyIgPiAvdG1wL2xhbmQkTi5sb2cgMj4mMQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14726.sh') or '.', exist_ok=True)
io.open('scripts/land-14726.sh', 'w', encoding='utf-8', newline='\n').write(F5)
REMOVED = r"""
| [w22.md](lane-notes/w22.md) | 23 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
