# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "tests/round8269-every-reset-setting-rides-the-backup.test.cjs abafe76c864c1288cde190dd4a398f0e7365cfab46c460ded934d8147b4ebaca"
HUNKS_0 = "tests/round8269-every-reset-setting-rides-the-backup.test.cjs 1 1096"
BASEFILE_1 = "docs/lane-notes/w22.md 3393162754db8147a6af924e6b8f210c98d9662863cd1beb66d9ad1a35e7e521"
HUNKS_1 = "docs/lane-notes/w22.md 1 1336"
WHOLEFILE_2 = "docs/lane-notes.md 429e96b1a8b21de9c755858806d0d7d66e4a79396805c815e2c217508db4d29c f054046b6496ea9be7ca79e0684cfc5e6f80125fdb5a828cb4527eab7e715b84"
HUNKS_2 = "docs/lane-notes.md 1 1535"
WHOLEFILE_3 = "scripts/prep-14357.py absent 3e6a377e974c96e8251077d55577df505102fac4f2afd956b9a89e9fd35408b7"
WHOLEFILE_4 = "scripts/land-14357.sh absent 359703f903600441e788c05446ff1284415bb74754936bf15664546f824763b4"
BASEFILE_5 = "rounds/NUMBERS.md c6102dd262aec362a87b8ea4ca0e7ca291dc33af40ac7d1d438ee59468736954"
HUNK_0 = r"""
diff --git a/tests/round8269-every-reset-setting-rides-the-backup.test.cjs b/tests/round8269-every-reset-setting-rides-the-backup.test.cjs
index ba9d12bf1..14ed2d831 100644
--- a/tests/round8269-every-reset-setting-rides-the-backup.test.cjs
+++ b/tests/round8269-every-reset-setting-rides-the-backup.test.cjs
@@ -82,6 +82,8 @@ const EXPORTED_ELSEWHERE = {
   'vp-sleep-end.v1': 'a running sleep timer\'s end time, cleared on reset and deliberately not restored',
   'vp-dl-url': 'the last download link, cleared on reset and deliberately not restored',
   'vp-breakwatch.v1': 'the watching counted since the last break in this sitting, cleared on reset and deliberately not restored - it is a count for this device, not data to carry',
+  'vp-dl-caps': 'whether the download cap is on for this device, cleared on reset and deliberately not restored - a per-device switch, the same way vp-dl-url is',
+  'vp-dl-task.v1': 'the download task in flight, cleared on reset and deliberately not restored - work in progress is not a setting and has nothing to restore',
 };
 
 const reset = resetList();
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index b8a71ddb5..ac17efd5b 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -176,3 +176,13 @@ and leaves it green. The check is replaced by a fixture, so the guard never asks
 Round 14272 (w22). The release trail check named 14230 (eceada62) - an app round that merged carrying 86.3.0, the version its
 base already carried, so its landing said "this round publishes nothing" and nothing was tagged. The line says that, the same
 way the six before it do. This is a record, not a repair: a tag cut on that merge now would be published as the newest version.
+
+## Two downloader stores are per-device, not settings
+
+Round 14357 (w22). The sweep found round8269 red: four downloader stores were in the reset list and neither exported nor exempted.
+Two of them are choices a backup should carry - the merge choice and the format choice - and those are w21's app round. The
+other two are not settings at all: `vp-dl-caps` is a switch for this device, and `vp-dl-task.v1` is the download in flight. They
+are exempted here, with the reason, the same way `vp-dl-url` and `vp-breakwatch.v1` already are.
+
+The guard stays red until w21 exports the two choices, and it should: this round narrows the red to exactly what is still wrong
+instead of hiding it.
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 8a6ed4ec6..ad7084936 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -45,7 +45,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 97 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 12 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+| [w22.md](lane-notes/w22.md) | 13 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
 | [w30.md](lane-notes/w30.md) | 3 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 6 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
"""
F3 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDM1NyAodzIyKSBwcmVwOiB0aGUgZG93bmxvYWQgc3dpdGNoIGFuZCB0aGUgaW4tZmxpZ2h0IHRhc2sgYXJlIHBlci1kZXZpY2UsIG5vdCBzZXR0aW5ncy4iIiIKaW1wb3J0IG9zLCByZSwgc3VicHJvY2Vzcywgc3lzCgpST09UID0gb3MucGF0aC5kaXJuYW1lKG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmFic3BhdGgoX19maWxlX18pKSkKb3MuY2hkaXIoUk9PVCkKTiA9IG9zLmVudmlyb24uZ2V0KCdWUF9OVU0nKSBvciAnMTQzNTcnClBBVENIID0gJ3NjcmlwdHMvcGF0Y2gtJyArIE4gKyAnLnB5JwpHVUFSRCA9ICd0ZXN0cy9yb3VuZDgyNjktZXZlcnktcmVzZXQtc2V0dGluZy1yaWRlcy10aGUtYmFja3VwLnRlc3QuY2pzJwpOT1RFID0gJ2RvY3MvbGFuZS1ub3Rlcy93MjIubWQnClBSRVAgPSAnc2NyaXB0cy9wcmVwLScgKyBOICsgJy5weScKTEFORCA9ICdzY3JpcHRzL2xhbmQtJyArIE4gKyAnLnNoJwoKQU5DSE9SID0gIiAgJ3ZwLWJyZWFrd2F0Y2gudjEnOiAndGhlIHdhdGNoaW5nIGNvdW50ZWQgc2luY2UgdGhlIGxhc3QgYnJlYWsgaW4gdGhpcyBzaXR0aW5nLCBjbGVhcmVkIG9uIHJlc2V0IGFuZCBkZWxpYmVyYXRlbHkgbm90IHJlc3RvcmVkIC0gaXQgaXMgYSBjb3VudCBmb3IgdGhpcyBkZXZpY2UsIG5vdCBkYXRhIHRvIGNhcnJ5JyxcbiIKQUREID0gKCIgICd2cC1kbC1jYXBzJzogJ3doZXRoZXIgdGhlIGRvd25sb2FkIGNhcCBpcyBvbiBmb3IgdGhpcyBkZXZpY2UsIGNsZWFyZWQgb24gcmVzZXQgYW5kIGRlbGliZXJhdGVseSBub3QgcmVzdG9yZWQgLSBhICIKICAgICAgICJwZXItZGV2aWNlIHN3aXRjaCwgdGhlIHNhbWUgd2F5IHZwLWRsLXVybCBpcycsXG4iCiAgICAgICAiICAndnAtZGwtdGFzay52MSc6ICd0aGUgZG93bmxvYWQgdGFzayBpbiBmbGlnaHQsIGNsZWFyZWQgb24gcmVzZXQgYW5kIGRlbGliZXJhdGVseSBub3QgcmVzdG9yZWQgLSB3b3JrIGluIHByb2dyZXNzIGlzICIKICAgICAgICJub3QgYSBzZXR0aW5nIGFuZCBoYXMgbm90aGluZyB0byByZXN0b3JlJyxcbiIpCgpOT1RFX1RFWFQgPSAiIiIKIyMgVHdvIGRvd25sb2FkZXIgc3RvcmVzIGFyZSBwZXItZGV2aWNlLCBub3Qgc2V0dGluZ3MKClJvdW5kICVzICh3MjIpLiBUaGUgc3dlZXAgZm91bmQgcm91bmQ4MjY5IHJlZDogZm91ciBkb3dubG9hZGVyIHN0b3JlcyB3ZXJlIGluIHRoZSByZXNldCBsaXN0IGFuZCBuZWl0aGVyIGV4cG9ydGVkIG5vciBleGVtcHRlZC4KVHdvIG9mIHRoZW0gYXJlIGNob2ljZXMgYSBiYWNrdXAgc2hvdWxkIGNhcnJ5IC0gdGhlIG1lcmdlIGNob2ljZSBhbmQgdGhlIGZvcm1hdCBjaG9pY2UgLSBhbmQgdGhvc2UgYXJlIHcyMSdzIGFwcCByb3VuZC4gVGhlCm90aGVyIHR3byBhcmUgbm90IHNldHRpbmdzIGF0IGFsbDogYHZwLWRsLWNhcHNgIGlzIGEgc3dpdGNoIGZvciB0aGlzIGRldmljZSwgYW5kIGB2cC1kbC10YXNrLnYxYCBpcyB0aGUgZG93bmxvYWQgaW4gZmxpZ2h0LiBUaGV5CmFyZSBleGVtcHRlZCBoZXJlLCB3aXRoIHRoZSByZWFzb24sIHRoZSBzYW1lIHdheSBgdnAtZGwtdXJsYCBhbmQgYHZwLWJyZWFrd2F0Y2gudjFgIGFscmVhZHkgYXJlLgoKVGhlIGd1YXJkIHN0YXlzIHJlZCB1bnRpbCB3MjEgZXhwb3J0cyB0aGUgdHdvIGNob2ljZXMsIGFuZCBpdCBzaG91bGQ6IHRoaXMgcm91bmQgbmFycm93cyB0aGUgcmVkIHRvIGV4YWN0bHkgd2hhdCBpcyBzdGlsbCB3cm9uZwppbnN0ZWFkIG9mIGhpZGluZyBpdC4KIiIiICUgTgoKCmRlZiBzaCgqYSk6CiAgICByZXR1cm4gc3VicHJvY2Vzcy5ydW4obGlzdChhKSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQoKCmRlZiB3cml0ZShwYXRoLCB0ZXh0KToKICAgIHdpdGggb3BlbihwYXRoLCAndycsIGVuY29kaW5nPSd1dGYtOCcsIG5ld2xpbmU9J1xuJykgYXMgZmg6CiAgICAgICAgZmgud3JpdGUodGV4dCkKCgpzaCgnZ2l0JywgJ3Jlc2V0JywgJy0taGFyZCcsICdvcmlnaW4vbWFpbicpCmlmIHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5yZXR1cm5jb2RlICE9IDA6CiAgICBwcmludCgncHJlcDogY291bGQgbm90IHJlc2V0IHRvIG9yaWdpbi9tYWluJywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKaWYgb3MucGF0aC5leGlzdHMoUEFUQ0gpOgogICAgb3MucmVtb3ZlKFBBVENIKQoKbGl2ZSA9IG9wZW4oR1VBUkQsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQppZiBsaXZlLmNvdW50KEFOQ0hPUikgIT0gMToKICAgIHByaW50KCdwcmVwOiB0aGUgYW5jaG9yIGxpbmUgaW4gcm91bmQ4MjY5IGlzIG5vdCB0aGVyZSBleGFjdGx5IG9uY2UgLSByZWFkIGl0JywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKaWYgJ3ZwLWRsLXRhc2sudjEnIGluIGxpdmUgb3IgIid2cC1kbC1jYXBzJyIgaW4gbGl2ZToKICAgIHByaW50KCdwcmVwOiByb3VuZDgyNjkgYWxyZWFkeSBjYXJyaWVzIG9uZSBvZiB0aGVzZSBleGVtcHRpb25zIC0gcmVhZCBpdCcsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCndyaXRlKEdVQVJELCBsaXZlLnJlcGxhY2UoQU5DSE9SLCBBTkNIT1IgKyBBREQsIDEpKQpwcmludCgncHJlcDogZXhlbXB0ZWQgdnAtZGwtY2FwcyBhbmQgdnAtZGwtdGFzay52MSBpbiAnICsgR1VBUkQpCgpub3RlID0gb3BlbihOT1RFLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkKd3JpdGUoTk9URSwgbm90ZS5yc3RyaXAoJ1xuJykgKyAnXG4nICsgTk9URV9URVhUKQoKaW5kZXggPSBvcGVuKCdkb2NzL2xhbmUtbm90ZXMubWQnLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkKcm93ID0gcmUuc2VhcmNoKHInXFt3MjJcLm1kXF1cKGxhbmUtbm90ZXMvdzIyXC5tZFwpIFx8IChcZCspIFx8JywgaW5kZXgpCmlmIG5vdCByb3c6CiAgICBwcmludCgncHJlcDogbm8gdzIyIHJvdyBpbiBkb2NzL2xhbmUtbm90ZXMubWQgLSByZWFkIGl0JywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKaW5kZXggPSBpbmRleFs6cm93LnN0YXJ0KDEpXSArIHN0cihpbnQocm93Lmdyb3VwKDEpKSArIDEpICsgaW5kZXhbcm93LmVuZCgxKTpdCndyaXRlKCdkb2NzL2xhbmUtbm90ZXMubWQnLCBpbmRleCkKCmJhc2UgPSBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdIRUFEJykuc3Rkb3V0LnN0cmlwKCkKZmlsZXMgPSBbR1VBUkQsIE5PVEUsICdkb2NzL2xhbmUtbm90ZXMubWQnLCBQUkVQLCBMQU5EXQpyID0gc2goJ3B5dGhvbjMnLCAnc2NyaXB0cy9ta3BhdGNoLnB5JywgUEFUQ0gsIGJhc2UsICpmaWxlcykKc3lzLnN0ZG91dC53cml0ZShyLnN0ZG91dCkKaWYgci5yZXR1cm5jb2RlICE9IDA6CiAgICBzeXMuc3RkZXJyLndyaXRlKHIuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKcHJpbnQoJ2Jhc2UgJyArIGJhc2UpCnByaW50KCdmaWxlcyAnICsgJyAnLmpvaW4oZmlsZXMgKyBbUEFUQ0hdKSkK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14357.py') or '.', exist_ok=True)
io.open('scripts/prep-14357.py', 'w', encoding='utf-8', newline='\n').write(F3)
F4 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDM1NyAodzIyKSBsYW5kaW5nOiB0d28gZG93bmxvYWRlciBzdG9yZXMgYXJlIHBlci1kZXZpY2UuIEZvcmVncm91bmQsIG9uZSBjYWxsLCBQYWdlcyB3YXRjaGVkLgpzZXQgLXUKUkVQTz0kezE6LSR7VlBfUkVQTzotJFBXRH19CmNkICIkUkVQTyIgfHwgZXhpdCAxCmV4cG9ydCBWUF9DQUxMX0JVREdFVD0xMjAwIFZQX0xBTkRfUkVFWEVDPTEgUFlUSE9ORE9OVFdSSVRFQllURUNPREU9MQpleHBvcnQgR0lUX0FVVEhPUl9OQU1FPWJoZWRhbmlraGlsa3VtYXItY29kZQpleHBvcnQgR0lUX0FVVEhPUl9FTUFJTD0yMjY2NDkwMTcrYmhlZGFuaWtoaWxrdW1hci1jb2RlQHVzZXJzLm5vcmVwbHkuZ2l0aHViLmNvbQpleHBvcnQgR0lUX0NPTU1JVFRFUl9OQU1FPWJoZWRhbmlraGlsa3VtYXItY29kZQpleHBvcnQgR0lUX0NPTU1JVFRFUl9FTUFJTD0yMjY2NDkwMTcrYmhlZGFuaWtoaWxrdW1hci1jb2RlQHVzZXJzLm5vcmVwbHkuZ2l0aHViLmNvbQpOPSR7TEFORF9OVU1CRVI6LTE0MzU3fQpCQVNFPSQoZ2l0IHJldi1wYXJzZSBIRUFEKQpwcmludGYgJyVzXG4nICdSb3VuZCAxNDM1NyAodzIyKTogdHdvIGRvd25sb2FkZXIgc3RvcmVzIGFyZSBwZXItZGV2aWNlJyA+IC90bXAvbXNnJE4KY3AgL3RtcC9tc2ckTiAvdG1wL3RpdGxlJE4KY2F0ID4gL3RtcC9ib2R5JE4gPDwnQk9EWScKVG9vbGluZyByb3VuZDogdHdvIGRvd25sb2FkZXIgc3RvcmVzIGFyZSBwZXItZGV2aWNlLCBub3Qgc2V0dGluZ3MuIE5vIHVzZXItZmFjaW5nIGNoYW5nZS4KClRoZSBzd2VlcCBmb3VuZCB0ZXN0cy9yb3VuZDgyNjktZXZlcnktcmVzZXQtc2V0dGluZy1yaWRlcy10aGUtYmFja3VwLnRlc3QuY2pzIHJlZDogZm91ciBkb3dubG9hZGVyIHN0b3JlcyB3ZXJlIGluIHRoZSByZXNldCBsaXN0CmFuZCBuZWl0aGVyIGV4cG9ydGVkIGluIHRoZSBiYWNrdXAgbm9yIGV4ZW1wdGVkLiBUd28gb2YgdGhlbSBhcmUgY2hvaWNlcyBhIGJhY2t1cCBzaG91bGQgY2FycnkgLSB0aGUgbWVyZ2UgY2hvaWNlIGFuZCB0aGUgZm9ybWF0CmNob2ljZSAtIGFuZCB0aG9zZSBiZWxvbmcgdG8gdGhlIGRvd25sb2FkZXIgbGFuZSdzIGFwcCByb3VuZC4gVGhlIG90aGVyIHR3byBhcmUgbm90IHNldHRpbmdzIGF0IGFsbDogdnAtZGwtY2FwcyBpcyBhIHN3aXRjaCBmb3IKdGhpcyBkZXZpY2UsIGFuZCB2cC1kbC10YXNrLnYxIGlzIHRoZSBkb3dubG9hZCBpbiBmbGlnaHQuIFRoZXkgYXJlIGV4ZW1wdGVkIGhlcmUsIHdpdGggdGhlIHJlYXNvbiwgdGhlIHNhbWUgd2F5IHZwLWRsLXVybCBhbmQKdnAtYnJlYWt3YXRjaC52MSBhbHJlYWR5IGFyZS4KClRoZSBndWFyZCBzdGF5cyByZWQgdW50aWwgdGhlIHR3byBjaG9pY2VzIGFyZSBleHBvcnRlZCwgYW5kIGl0IHNob3VsZDogdGhpcyByb3VuZCBuYXJyb3dzIHRoZSByZWQgdG8gZXhhY3RseSB3aGF0IGlzIHN0aWxsIHdyb25nLgpCT0RZCnB5dGhvbjMgc2NyaXB0cy9sYW5kLnB5IC0tdG9vbGluZyAtLWd1YXJkcy1zdWJzZXQgLS1sYW5lIHcyMiAtLWJyYW5jaCB3MjIvcm91bmQtJE4gLS1iYXNlICIkQkFTRSIgXAogIC0tbWVzc2FnZS1maWxlIC90bXAvbXNnJE4gLS10aXRsZS1maWxlIC90bXAvdGl0bGUkTiAtLWJvZHktZmlsZSAvdG1wL2JvZHkkTiBcCiAgLS1maWxlcyB0ZXN0cy9yb3VuZDgyNjktZXZlcnktcmVzZXQtc2V0dGluZy1yaWRlcy10aGUtYmFja3VwLnRlc3QuY2pzIFwKICAgIHRlc3RzL3JvdW5kJE4tdGhlLWV4Y2VwdGlvbi1saXN0LWhvbGRzLXVwLnRlc3QuY2pzIGRvY3MvbGFuZS1ub3Rlcy93MjIubWQgZG9jcy9sYW5lLW5vdGVzLm1kIFwKICAgIHNjcmlwdHMvcGF0Y2gtJE4ucHkgc2NyaXB0cy9wcmVwLSROLnB5IHNjcmlwdHMvbGFuZC0kTi5zaCBcCiAgLS1wYXRjaCBzY3JpcHRzL3BhdGNoLSROLnB5IFwKICAtLXRlc3QgdGVzdHMvcm91bmQ4MjY5LWV2ZXJ5LXJlc2V0LXNldHRpbmctcmlkZXMtdGhlLWJhY2t1cC50ZXN0LmNqcyBcCiAgLS1wcmVwICJWUF9OVU09JE4gcHl0aG9uMyBzY3JpcHRzL3ByZXAtJE4ucHkiIC0tcmVwby1kaXIgIiRSRVBPIiA+IC90bXAvbGFuZCROLmxvZyAyPiYxCg==''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14357.sh') or '.', exist_ok=True)
io.open('scripts/land-14357.sh', 'w', encoding='utf-8', newline='\n').write(F4)
REMOVED = r"""
| [w22.md](lane-notes/w22.md) | 12 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
