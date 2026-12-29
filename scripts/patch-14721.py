# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "docs/lane-notes/w22.md f64cfc3c0eb0e9fd53bbf73203af45c5072f6cd463c8dd398f051bb9ded20ac2"
HUNKS_0 = "docs/lane-notes/w22.md 1 1323"
WHOLEFILE_1 = "docs/lane-notes.md 8deb2c023936e756ac7101364cefe8dcbdea93beca8ca77f807a5a9ae5a08c36 e3d4165bf9b5a5c2c1ac63e56c4e9751a6c1ee38249fae39de7b7db31a2cc10a"
HUNKS_1 = "docs/lane-notes.md 1 1536"
WHOLEFILE_2 = "scripts/prep-14721.py absent 0c86186a483fbe596c6dc7aa7c1e269733733a3036186c3ef18f5f6700b04280"
WHOLEFILE_3 = "scripts/land-14721.sh absent f4254904459edeee28cbdcd9278d0d58423df96133cabd1e62ab0969f338c3d6"
BASEFILE_4 = "rounds/NUMBERS.md eca864cf8df07bb69525879ac0b137ce761673c0442d15895a568de5e0fa1005"
HUNK_0 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index 1c7c31a30..38b647b04 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -291,3 +291,14 @@ honest answer for it, and the guard pins both halves - 14678's row comes out w17
 
 This round also corrects the two "?" rows through REPLACED_ROWS, which is the declaration land.py reads for a row it has to
 rewrite, and 14683 gets its row from gap_rows at this landing with the lane its subject already names.
+
+## A shared file's guard sample: run what fits, run the rest on main right after
+
+Round 14721 (w22), from main. A round that touches scripts/land.py pulls 356 guards that name it - 8 sampled by the gate, plus a
+browser guard - and that sample alone is about 79 s, which does not fit the 120 s a landing call has. Dropping it entirely is not
+the answer either: a shared file is exactly where a silent break spreads.
+
+The rule, so no lane has to work it out again:
+1. Land with the sample that fits the call (the node subset), and let the round's own test run in the gate.
+2. The moment the merge is on main, run the guards that were left out on main in a separate call - the browser ones included.
+3. A red there is that lane's first work, before any other round. "Left out" means "run after", and the result is written down.
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index c63204105..c50c714d1 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -46,7 +46,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 112 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 21 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+| [w22.md](lane-notes/w22.md) | 22 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
 | [w30.md](lane-notes/w30.md) | 8 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 7 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
"""
F2 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDcyMSAodzIyKSBwcmVwOiB0aGUgbGFuZSBub3RlIGNhcnJpZXMgdGhlIHJ1bGUgZm9yIGEgc2hhcmVkIGZpbGUncyBndWFyZCBzYW1wbGUuIiIiCmltcG9ydCBvcywgcmUsIHN1YnByb2Nlc3MsIHN5cwoKUk9PVCA9IG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmRpcm5hbWUob3MucGF0aC5hYnNwYXRoKF9fZmlsZV9fKSkpCm9zLmNoZGlyKFJPT1QpCk4gPSBvcy5lbnZpcm9uLmdldCgnVlBfTlVNJykgb3IgJzE0NzIxJwpQQVRDSCA9ICdzY3JpcHRzL3BhdGNoLScgKyBOICsgJy5weScKTk9URSA9ICdkb2NzL2xhbmUtbm90ZXMvdzIyLm1kJwpQUkVQID0gJ3NjcmlwdHMvcHJlcC0nICsgTiArICcucHknCkxBTkQgPSAnc2NyaXB0cy9sYW5kLScgKyBOICsgJy5zaCcKCk5PVEVfVEVYVCA9ICIiIgojIyBBIHNoYXJlZCBmaWxlJ3MgZ3VhcmQgc2FtcGxlOiBydW4gd2hhdCBmaXRzLCBydW4gdGhlIHJlc3Qgb24gbWFpbiByaWdodCBhZnRlcgoKUm91bmQgJXMgKHcyMiksIGZyb20gbWFpbi4gQSByb3VuZCB0aGF0IHRvdWNoZXMgc2NyaXB0cy9sYW5kLnB5IHB1bGxzIDM1NiBndWFyZHMgdGhhdCBuYW1lIGl0IC0gOCBzYW1wbGVkIGJ5IHRoZSBnYXRlLCBwbHVzIGEKYnJvd3NlciBndWFyZCAtIGFuZCB0aGF0IHNhbXBsZSBhbG9uZSBpcyBhYm91dCA3OSBzLCB3aGljaCBkb2VzIG5vdCBmaXQgdGhlIDEyMCBzIGEgbGFuZGluZyBjYWxsIGhhcy4gRHJvcHBpbmcgaXQgZW50aXJlbHkgaXMgbm90CnRoZSBhbnN3ZXIgZWl0aGVyOiBhIHNoYXJlZCBmaWxlIGlzIGV4YWN0bHkgd2hlcmUgYSBzaWxlbnQgYnJlYWsgc3ByZWFkcy4KClRoZSBydWxlLCBzbyBubyBsYW5lIGhhcyB0byB3b3JrIGl0IG91dCBhZ2FpbjoKMS4gTGFuZCB3aXRoIHRoZSBzYW1wbGUgdGhhdCBmaXRzIHRoZSBjYWxsICh0aGUgbm9kZSBzdWJzZXQpLCBhbmQgbGV0IHRoZSByb3VuZCdzIG93biB0ZXN0IHJ1biBpbiB0aGUgZ2F0ZS4KMi4gVGhlIG1vbWVudCB0aGUgbWVyZ2UgaXMgb24gbWFpbiwgcnVuIHRoZSBndWFyZHMgdGhhdCB3ZXJlIGxlZnQgb3V0IG9uIG1haW4gaW4gYSBzZXBhcmF0ZSBjYWxsIC0gdGhlIGJyb3dzZXIgb25lcyBpbmNsdWRlZC4KMy4gQSByZWQgdGhlcmUgaXMgdGhhdCBsYW5lJ3MgZmlyc3Qgd29yaywgYmVmb3JlIGFueSBvdGhlciByb3VuZC4gIkxlZnQgb3V0IiBtZWFucyAicnVuIGFmdGVyIiwgYW5kIHRoZSByZXN1bHQgaXMgd3JpdHRlbiBkb3duLgoiIiIgJSBOCgoKZGVmIHNoKCphKToKICAgIHJldHVybiBzdWJwcm9jZXNzLnJ1bihsaXN0KGEpLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpCgoKZGVmIHdyaXRlKHBhdGgsIHRleHQpOgogICAgd2l0aCBvcGVuKHBhdGgsICd3JywgZW5jb2Rpbmc9J3V0Zi04JywgbmV3bGluZT0nXG4nKSBhcyBmaDoKICAgICAgICBmaC53cml0ZSh0ZXh0KQoKCkJBU0UgPSBvcy5lbnZpcm9uLmdldCgnVlBfQkFTRScpIG9yIHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ29yaWdpbi9tYWluJykuc3Rkb3V0LnN0cmlwKCkKc2goJ2dpdCcsICdyZXNldCcsICctLWhhcmQnLCBCQVNFKQppZiBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdIRUFEJykucmV0dXJuY29kZSAhPSAwOgogICAgcHJpbnQoJ3ByZXA6IGNvdWxkIG5vdCByZXNldCB0byAnICsgQkFTRSwgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKaWYgb3MucGF0aC5leGlzdHMoUEFUQ0gpOgogICAgb3MucmVtb3ZlKFBBVENIKQoKbm90ZSA9IG9wZW4oTk9URSwgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCndyaXRlKE5PVEUsIG5vdGUucnN0cmlwKCdcbicpICsgJ1xuJyArIE5PVEVfVEVYVCkKCmluZGV4ID0gb3BlbignZG9jcy9sYW5lLW5vdGVzLm1kJywgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCnJvdyA9IHJlLnNlYXJjaChyJ1xbdzIyXC5tZFxdXChsYW5lLW5vdGVzL3cyMlwubWRcKSBcfCAoXGQrKSBcfCcsIGluZGV4KQppZiBub3Qgcm93OgogICAgcHJpbnQoJ3ByZXA6IG5vIHcyMiByb3cgaW4gZG9jcy9sYW5lLW5vdGVzLm1kIC0gcmVhZCBpdCcsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmluZGV4ID0gaW5kZXhbOnJvdy5zdGFydCgxKV0gKyBzdHIoaW50KHJvdy5ncm91cCgxKSkgKyAxKSArIGluZGV4W3Jvdy5lbmQoMSk6XQp3cml0ZSgnZG9jcy9sYW5lLW5vdGVzLm1kJywgaW5kZXgpCgpiYXNlID0gc2goJ2dpdCcsICdyZXYtcGFyc2UnLCAnSEVBRCcpLnN0ZG91dC5zdHJpcCgpCmZpbGVzID0gW05PVEUsICdkb2NzL2xhbmUtbm90ZXMubWQnLCBQUkVQLCBMQU5EXQpyID0gc2goJ3B5dGhvbjMnLCAnc2NyaXB0cy9ta3BhdGNoLnB5JywgUEFUQ0gsIGJhc2UsICpmaWxlcykKc3lzLnN0ZG91dC53cml0ZShyLnN0ZG91dCkKaWYgci5yZXR1cm5jb2RlICE9IDA6CiAgICBzeXMuc3RkZXJyLndyaXRlKHIuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKcHJpbnQoJ2Jhc2UgJyArIGJhc2UpCnByaW50KCdmaWxlcyAnICsgJyAnLmpvaW4oZmlsZXMgKyBbUEFUQ0hdKSkK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14721.py') or '.', exist_ok=True)
io.open('scripts/prep-14721.py', 'w', encoding='utf-8', newline='\n').write(F2)
F3 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDcyMSAodzIyKSBsYW5kaW5nOiB0aGUgbGFuZSBub3RlIGNhcnJpZXMgdGhlIHJ1bGUgZm9yIGEgc2hhcmVkIGZpbGUncyBndWFyZCBzYW1wbGUuCnNldCAtdQpSRVBPPSR7MTotJHtWUF9SRVBPOi0kUFdEfX0KY2QgIiRSRVBPIiB8fCBleGl0IDEKZXhwb3J0IFZQX0NBTExfQlVER0VUPTkwMCBWUF9MQU5EX1JFRVhFQz0xIFZQX0xPQ0tfV0FJVD02MDAgUFlUSE9ORE9OVFdSSVRFQllURUNPREU9MQpleHBvcnQgR0lUX0FVVEhPUl9OQU1FPWJoZWRhbmlraGlsa3VtYXItY29kZQpleHBvcnQgR0lUX0FVVEhPUl9FTUFJTD0yMjY2NDkwMTcrYmhlZGFuaWtoaWxrdW1hci1jb2RlQHVzZXJzLm5vcmVwbHkuZ2l0aHViLmNvbQpleHBvcnQgR0lUX0NPTU1JVFRFUl9OQU1FPWJoZWRhbmlraGlsa3VtYXItY29kZQpleHBvcnQgR0lUX0NPTU1JVFRFUl9FTUFJTD0yMjY2NDkwMTcrYmhlZGFuaWtoaWxrdW1hci1jb2RlQHVzZXJzLm5vcmVwbHkuZ2l0aHViLmNvbQpOPSR7TEFORF9OVU1CRVI6LTE0NzIxfQpCQVNFPSQoZ2l0IHJldi1wYXJzZSBIRUFEKQpjYXQgPiAvdG1wL21zZyROIDw8J01TRycKUm91bmQgMTQ3MjEgKHcyMik6IHRoZSBsYW5lIG5vdGUgY2FycmllcyB0aGUgcnVsZSBmb3IgYSBzaGFyZWQgZmlsZSdzIGd1YXJkIHNhbXBsZQpNU0cKY3AgL3RtcC9tc2ckTiAvdG1wL3RpdGxlJE4KY2F0ID4gL3RtcC9ib2R5JE4gPDwnQk9EWScKRG9jcyByb3VuZDogdGhlIGxhbmUgbm90ZSBjYXJyaWVzIHRoZSBydWxlIGZvciBhIHNoYXJlZCBmaWxlJ3MgZ3VhcmQgc2FtcGxlLiBObyB1c2VyLWZhY2luZyBjaGFuZ2UuCgpBIHJvdW5kIHRoYXQgdG91Y2hlcyBzY3JpcHRzL2xhbmQucHkgcHVsbHMgMzU2IGd1YXJkcyB0aGF0IG5hbWUgaXQgLSA4IHNhbXBsZWQgYnkgdGhlIGdhdGUgcGx1cyBhIGJyb3dzZXIgZ3VhcmQsIGFib3V0IDc5IHMsCndoaWNoIGRvZXMgbm90IGZpdCB0aGUgMTIwIHMgYSBsYW5kaW5nIGNhbGwgaGFzLiBEcm9wcGluZyB0aGUgc2FtcGxlIGlzIG5vdCB0aGUgYW5zd2VyIG9uIGEgc2hhcmVkIGZpbGUsIHNvIHRoZSBydWxlIGlzOiBsYW5kIHdpdGgKdGhlIHNhbXBsZSB0aGF0IGZpdHMsIHJ1biB0aGUgcmVzdCBvbiBtYWluIGluIGEgc2VwYXJhdGUgY2FsbCB0aGUgbW9tZW50IHRoZSBtZXJnZSBpcyB1cCwgYW5kIGEgcmVkIHRoZXJlIGlzIHRoYXQgbGFuZSdzIGZpcnN0CndvcmsgYmVmb3JlIGFueSBvdGhlciByb3VuZC4gV3JpdHRlbiBpbiBkb2NzL2xhbmUtbm90ZXMvdzIyLm1kIHNvIG5vIGxhbmUgaGFzIHRvIHdvcmsgaXQgb3V0IGFnYWluLgpCT0RZCnB5dGhvbjMgc2NyaXB0cy9sYW5kLnB5IC0tdG9vbGluZyAtLWd1YXJkcy1zdWJzZXQgLS1sYW5lIHcyMiAtLWJyYW5jaCB3MjIvcm91bmQtJE4gLS1iYXNlICIkQkFTRSIgXAogIC0tbWVzc2FnZS1maWxlIC90bXAvbXNnJE4gLS10aXRsZS1maWxlIC90bXAvdGl0bGUkTiAtLWJvZHktZmlsZSAvdG1wL2JvZHkkTiBcCiAgLS1maWxlcyBkb2NzL2xhbmUtbm90ZXMvdzIyLm1kIGRvY3MvbGFuZS1ub3Rlcy5tZCBcCiAgICBzY3JpcHRzL3BhdGNoLSROLnB5IHNjcmlwdHMvcHJlcC0kTi5weSBzY3JpcHRzL2xhbmQtJE4uc2ggXAogIC0tcGF0Y2ggc2NyaXB0cy9wYXRjaC0kTi5weSBcCiAgLS1wcmVwICJWUF9OVU09JE4gcHl0aG9uMyBzY3JpcHRzL3ByZXAtJE4ucHkiIC0tcmVwby1kaXIgIiRSRVBPIiA+IC90bXAvbGFuZCROLmxvZyAyPiYxCg==''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14721.sh') or '.', exist_ok=True)
io.open('scripts/land-14721.sh', 'w', encoding='utf-8', newline='\n').write(F3)
REMOVED = r"""
| [w22.md](lane-notes/w22.md) | 21 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
