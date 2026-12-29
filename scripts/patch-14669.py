# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round13494-the-downloader-guard-models-the-service.test.cjs 4d21cb5f7b2b7df42773f016ab327dc79d72f1ed039d1f59d051667a21b9ab1a abf5521f6b8ef3a68ec5ff87ef6d9809c6b35de60dee412f9fbdd2ad6c6769f9"
HUNKS_0 = "tests/round13494-the-downloader-guard-models-the-service.test.cjs 2 2165"
BASEFILE_1 = "docs/lane-notes/w22.md ac7deda38dc636ea82d53790d6de24c3234723a2bfa0feddddcd236fc75dc281"
HUNKS_1 = "docs/lane-notes/w22.md 1 1458"
WHOLEFILE_2 = "docs/lane-notes.md faf02d69b48e5e97608ea0ac30c0e7b9092f8606a72a145b205cfe4009e4bf44 16b6e001d909105cfd41a64d7cac4968f5cefd11cafdf9b4180740f03c0cca67"
HUNKS_2 = "docs/lane-notes.md 1 1536"
WHOLEFILE_3 = "scripts/prep-14669.py absent ebc981bc2802378fedf5b8a24807c19fbc0c213c30cfbf017092246dff5cfde1"
WHOLEFILE_4 = "scripts/land-14669.sh absent 9439756888e9aa090a89d6f2beb86e083ad9bd566c8d57fd0d3a268ff00903f9"
BASEFILE_5 = "rounds/NUMBERS.md d9aa8e111d9a693170e38d908298b9b880aa954d82d07bbad157e91182ace808"
HUNK_0 = r"""
diff --git a/tests/round13494-the-downloader-guard-models-the-service.test.cjs b/tests/round13494-the-downloader-guard-models-the-service.test.cjs
index b8e2ddb25..c2d1b338a 100644
--- a/tests/round13494-the-downloader-guard-models-the-service.test.cjs
+++ b/tests/round13494-the-downloader-guard-models-the-service.test.cjs
@@ -261,8 +261,12 @@ const env = {
   // the single download: fail() is what the download buttons call, and it shows ERR[code].
   const failSrc = slice('  function fail(e', '\n\n  infoBtn.addEventListener("click"');
   let shown = null;
-  Object.assign(env, { ERR: env.__ERR, showErr: (m) => { shown = m; }, setBusy: () => {}, retryFn: null,
+  Object.assign(env, { ERR: env.__ERR, showErr: (m) => { shown = m; }, setBusy: () => {}, retryFn: null, rateHold14585: null,
     statusEl: getEl('dlStatus'), bar: el('div'), copyBtn: el('button'), retryBtn: el('button'), lastRaw: '' });
+  // Round 14669 (w22): fail() clears the Retry hold round 14585 gave it, and the hold is a module-scope var, not an argument
+  // - so the slice needs the name the module declares. The declaration is checked here rather than assumed, because the
+  // failure that matters is a fail() that clears a name nothing declares.
+  assert.match(src, /var rateHold14585 = null;/, 'the module still declares the Retry hold that fail() clears');
   vm.runInNewContext(failSrc + '\nthis.__fail = fail;', env);
   env.__fail({ code: 'stalled' });
   assert.equal(shown, sentence, 'a stalled single download says the stalled sentence: ' + JSON.stringify(shown));
@@ -301,7 +305,7 @@ const env = {
 
   const failSrc = slice('  function fail(e', '\n\n  infoBtn.addEventListener("click"');
   let shown = null;
-  Object.assign(env, { ERR: env.__ERR6, showErr: (m) => { shown = m; }, setBusy: () => {}, retryFn: null,
+  Object.assign(env, { ERR: env.__ERR6, showErr: (m) => { shown = m; }, setBusy: () => {}, retryFn: null, rateHold14585: null,
     statusEl: getEl('dlStatus'), bar: el('div'), copyBtn: el('button'), retryBtn: el('button'), lastRaw: '' });
   vm.runInNewContext(failSrc + '\nthis.__fail6 = fail;', env);
   env.__fail6({ code: 'stalled' }, 'info');
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index 1e8cdba57..9b7cc31c9 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -230,3 +230,14 @@ The race the guard exists for still holds, and every other check in it passed: t
 track stays after Off and is hidden rather than removed, the chip reads "Subtitles: off", the second tap shows the same file, and
 a source switch and Close still discard a pending read. Each assertion now asks what the check is for instead of pinning the
 sentence or the emptiness that carried it, so the next reword or hint does not take the row down again.
+
+## The 13494 downloader guard declares the Retry hold its own fail() slice reads
+
+Round 14669 (w22). Red on main with "ReferenceError: rateHold14585 is not defined" from the slice of `fail()` this guard drives in a
+Node vm. It is not the clock9886 class: round 14585 added `var rateHold14585 = null;` at the module's own scope and `fail()`
+clears it, so the app is right and the slice was the one place the name did not exist - a slice carries the function, not the
+module around it.
+
+The env now carries the hold (null, which is what the module starts it as), in both blocks that run `fail()`, and the guard
+asserts the module still declares it. That second half is the point: the failure that would matter is a `fail()` that clears a
+name nothing declares, and it now goes red here rather than as a ReferenceError inside a vm.
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index b2f679115..558875ffe 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -46,7 +46,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 109 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 16 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+| [w22.md](lane-notes/w22.md) | 17 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
 | [w30.md](lane-notes/w30.md) | 7 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 7 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
"""
F3 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDY2OSAodzIyKSBwcmVwOiB0aGUgMTM0OTQgZG93bmxvYWRlciBndWFyZCBkZWNsYXJlcyB0aGUgUmV0cnkgaG9sZCBpdHMgZmFpbCgpIHNsaWNlIG5vdyByZWFkcy4iIiIKaW1wb3J0IG9zLCByZSwgc3VicHJvY2Vzcywgc3lzCgpST09UID0gb3MucGF0aC5kaXJuYW1lKG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmFic3BhdGgoX19maWxlX18pKSkKb3MuY2hkaXIoUk9PVCkKTiA9IG9zLmVudmlyb24uZ2V0KCdWUF9OVU0nKSBvciAnMTQ2NjknClBBVENIID0gJ3NjcmlwdHMvcGF0Y2gtJyArIE4gKyAnLnB5JwpHVUFSRCA9ICd0ZXN0cy9yb3VuZDEzNDk0LXRoZS1kb3dubG9hZGVyLWd1YXJkLW1vZGVscy10aGUtc2VydmljZS50ZXN0LmNqcycKTk9URSA9ICdkb2NzL2xhbmUtbm90ZXMvdzIyLm1kJwpQUkVQID0gJ3NjcmlwdHMvcHJlcC0nICsgTiArICcucHknCkxBTkQgPSAnc2NyaXB0cy9sYW5kLScgKyBOICsgJy5zaCcKCk5PVEVfVEVYVCA9ICIiIgojIyBUaGUgMTM0OTQgZG93bmxvYWRlciBndWFyZCBkZWNsYXJlcyB0aGUgUmV0cnkgaG9sZCBpdHMgb3duIGZhaWwoKSBzbGljZSByZWFkcwoKUm91bmQgJXMgKHcyMikuIFJlZCBvbiBtYWluIHdpdGggIlJlZmVyZW5jZUVycm9yOiByYXRlSG9sZDE0NTg1IGlzIG5vdCBkZWZpbmVkIiBmcm9tIHRoZSBzbGljZSBvZiBgZmFpbCgpYCB0aGlzIGd1YXJkIGRyaXZlcyBpbiBhCk5vZGUgdm0uIEl0IGlzIG5vdCB0aGUgY2xvY2s5ODg2IGNsYXNzOiByb3VuZCAxNDU4NSBhZGRlZCBgdmFyIHJhdGVIb2xkMTQ1ODUgPSBudWxsO2AgYXQgdGhlIG1vZHVsZSdzIG93biBzY29wZSBhbmQgYGZhaWwoKWAKY2xlYXJzIGl0LCBzbyB0aGUgYXBwIGlzIHJpZ2h0IGFuZCB0aGUgc2xpY2Ugd2FzIHRoZSBvbmUgcGxhY2UgdGhlIG5hbWUgZGlkIG5vdCBleGlzdCAtIGEgc2xpY2UgY2FycmllcyB0aGUgZnVuY3Rpb24sIG5vdCB0aGUKbW9kdWxlIGFyb3VuZCBpdC4KClRoZSBlbnYgbm93IGNhcnJpZXMgdGhlIGhvbGQgKG51bGwsIHdoaWNoIGlzIHdoYXQgdGhlIG1vZHVsZSBzdGFydHMgaXQgYXMpLCBpbiBib3RoIGJsb2NrcyB0aGF0IHJ1biBgZmFpbCgpYCwgYW5kIHRoZSBndWFyZAphc3NlcnRzIHRoZSBtb2R1bGUgc3RpbGwgZGVjbGFyZXMgaXQuIFRoYXQgc2Vjb25kIGhhbGYgaXMgdGhlIHBvaW50OiB0aGUgZmFpbHVyZSB0aGF0IHdvdWxkIG1hdHRlciBpcyBhIGBmYWlsKClgIHRoYXQgY2xlYXJzIGEKbmFtZSBub3RoaW5nIGRlY2xhcmVzLCBhbmQgaXQgbm93IGdvZXMgcmVkIGhlcmUgcmF0aGVyIHRoYW4gYXMgYSBSZWZlcmVuY2VFcnJvciBpbnNpZGUgYSB2bS4KIiIiICUgTgoKCmRlZiBzaCgqYSk6CiAgICByZXR1cm4gc3VicHJvY2Vzcy5ydW4obGlzdChhKSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQoKCmRlZiB3cml0ZShwYXRoLCB0ZXh0KToKICAgIHdpdGggb3BlbihwYXRoLCAndycsIGVuY29kaW5nPSd1dGYtOCcsIG5ld2xpbmU9J1xuJykgYXMgZmg6CiAgICAgICAgZmgud3JpdGUodGV4dCkKCgpzaCgnZ2l0JywgJ3Jlc2V0JywgJy0taGFyZCcsICdvcmlnaW4vbWFpbicpCmlmIHNoKCdnaXQnLCAncmV2LXBhcnNlJywgJ0hFQUQnKS5yZXR1cm5jb2RlICE9IDA6CiAgICBwcmludCgncHJlcDogY291bGQgbm90IHJlc2V0IHRvIG9yaWdpbi9tYWluJywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKaWYgb3MucGF0aC5leGlzdHMoUEFUQ0gpOgogICAgb3MucmVtb3ZlKFBBVENIKQoKbGl2ZSA9IG9wZW4oR1VBUkQsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQoKIyAxIGFuZCAyOiBib3RoIGVudiBvYmplY3RzIHRoYXQgcnVuIGZhaWwoKSBjYXJyeSB0aGUgbW9kdWxlJ3Mgb3duIGhvbGQuCmZvciB0YWcgaW4gKCdlbnYuX19FUlIsJywgJ2Vudi5fX0VSUjYsJyk6CiAgICBvbGQgPSAnT2JqZWN0LmFzc2lnbihlbnYsIHsgRVJSOiAnICsgdGFnICsgJyBzaG93RXJyOiAobSkgPT4geyBzaG93biA9IG07IH0sIHNldEJ1c3k6ICgpID0+IHt9LCByZXRyeUZuOiBudWxsLCcKICAgIG5ldyA9ICdPYmplY3QuYXNzaWduKGVudiwgeyBFUlI6ICcgKyB0YWcgKyAnIHNob3dFcnI6IChtKSA9PiB7IHNob3duID0gbTsgfSwgc2V0QnVzeTogKCkgPT4ge30sIHJldHJ5Rm46IG51bGwsIHJhdGVIb2xkMTQ1ODU6IG51bGwsJwogICAgaWYgbGl2ZS5jb3VudChvbGQpICE9IDE6CiAgICAgICAgcHJpbnQoJ3ByZXA6IHRoZSBlbnYgZm9yICcgKyB0YWcgKyAnIGlzIG5vdCB0aGVyZSBleGFjdGx5IG9uY2UnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICAgICAgc3lzLmV4aXQoMSkKICAgIGxpdmUgPSBsaXZlLnJlcGxhY2Uob2xkLCBuZXcsIDEpCgojIDM6IHRoZSBtb2R1bGUgbXVzdCBzdGlsbCBkZWNsYXJlIHRoZSBuYW1lIHRoZSBzbGljZSByZWFkcy4Kb2xkMyA9ICIgIHZtLnJ1bkluTmV3Q29udGV4dChmYWlsU3JjICsgJ1xcbnRoaXMuX19mYWlsID0gZmFpbDsnLCBlbnYpOyIKbmV3MyA9ICgiICAvLyBSb3VuZCAlcyAodzIyKTogZmFpbCgpIGNsZWFycyB0aGUgUmV0cnkgaG9sZCByb3VuZCAxNDU4NSBnYXZlIGl0LCBhbmQgdGhlIGhvbGQgaXMgYSBtb2R1bGUtc2NvcGUgdmFyLCBub3QgYW4gYXJndW1lbnRcbiIKICAgICAgICAiICAvLyAtIHNvIHRoZSBzbGljZSBuZWVkcyB0aGUgbmFtZSB0aGUgbW9kdWxlIGRlY2xhcmVzLiBUaGUgZGVjbGFyYXRpb24gaXMgY2hlY2tlZCBoZXJlIHJhdGhlciB0aGFuIGFzc3VtZWQsIGJlY2F1c2UgdGhlXG4iCiAgICAgICAgIiAgLy8gZmFpbHVyZSB0aGF0IG1hdHRlcnMgaXMgYSBmYWlsKCkgdGhhdCBjbGVhcnMgYSBuYW1lIG5vdGhpbmcgZGVjbGFyZXMuXG4iCiAgICAgICAgIiAgYXNzZXJ0Lm1hdGNoKHNyYywgL3ZhciByYXRlSG9sZDE0NTg1ID0gbnVsbDsvLCAndGhlIG1vZHVsZSBzdGlsbCBkZWNsYXJlcyB0aGUgUmV0cnkgaG9sZCB0aGF0IGZhaWwoKSBjbGVhcnMnKTtcbiIKICAgICAgICAiICB2bS5ydW5Jbk5ld0NvbnRleHQoZmFpbFNyYyArICdcXG50aGlzLl9fZmFpbCA9IGZhaWw7JywgZW52KTsiKSAlIE4KaWYgbGl2ZS5jb3VudChvbGQzKSAhPSAxOgogICAgcHJpbnQoJ3ByZXA6IHRoZSBmYWlsKCkgcnVuIGlzIG5vdCB0aGVyZSBleGFjdGx5IG9uY2UnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQpsaXZlID0gbGl2ZS5yZXBsYWNlKG9sZDMsIG5ldzMsIDEpCndyaXRlKEdVQVJELCBsaXZlKQpwcmludCgncHJlcDogdGhlIGd1YXJkIGRlY2xhcmVzIHRoZSBSZXRyeSBob2xkIGFuZCBjaGVja3MgdGhlIG1vZHVsZSBkZWNsYXJlcyBpdCcpCgpub3RlID0gb3BlbihOT1RFLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkKd3JpdGUoTk9URSwgbm90ZS5yc3RyaXAoJ1xuJykgKyAnXG4nICsgTk9URV9URVhUKQoKaW5kZXggPSBvcGVuKCdkb2NzL2xhbmUtbm90ZXMubWQnLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkKcm93ID0gcmUuc2VhcmNoKHInXFt3MjJcLm1kXF1cKGxhbmUtbm90ZXMvdzIyXC5tZFwpIFx8IChcZCspIFx8JywgaW5kZXgpCmlmIG5vdCByb3c6CiAgICBwcmludCgncHJlcDogbm8gdzIyIHJvdyBpbiBkb2NzL2xhbmUtbm90ZXMubWQgLSByZWFkIGl0JywgZmlsZT1zeXMuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKaW5kZXggPSBpbmRleFs6cm93LnN0YXJ0KDEpXSArIHN0cihpbnQocm93Lmdyb3VwKDEpKSArIDEpICsgaW5kZXhbcm93LmVuZCgxKTpdCndyaXRlKCdkb2NzL2xhbmUtbm90ZXMubWQnLCBpbmRleCkKCmJhc2UgPSBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdIRUFEJykuc3Rkb3V0LnN0cmlwKCkKZmlsZXMgPSBbR1VBUkQsIE5PVEUsICdkb2NzL2xhbmUtbm90ZXMubWQnLCBQUkVQLCBMQU5EXQpyID0gc2goJ3B5dGhvbjMnLCAnc2NyaXB0cy9ta3BhdGNoLnB5JywgUEFUQ0gsIGJhc2UsICpmaWxlcykKc3lzLnN0ZG91dC53cml0ZShyLnN0ZG91dCkKaWYgci5yZXR1cm5jb2RlICE9IDA6CiAgICBzeXMuc3RkZXJyLndyaXRlKHIuc3RkZXJyKQogICAgc3lzLmV4aXQoMSkKcHJpbnQoJ2Jhc2UgJyArIGJhc2UpCnByaW50KCdmaWxlcyAnICsgJyAnLmpvaW4oZmlsZXMgKyBbUEFUQ0hdKSkK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14669.py') or '.', exist_ok=True)
io.open('scripts/prep-14669.py', 'w', encoding='utf-8', newline='\n').write(F3)
F4 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDY2OSAodzIyKSBsYW5kaW5nOiB0aGUgMTM0OTQgZG93bmxvYWRlciBndWFyZCBkZWNsYXJlcyB0aGUgUmV0cnkgaG9sZCBpdHMgZmFpbCgpIHNsaWNlIHJlYWRzLiBGb3JlZ3JvdW5kLCBvbmUgY2FsbCwgUGFnZXMgd2F0Y2hlZC4Kc2V0IC11ClJFUE89JHsxOi0ke1ZQX1JFUE86LSRQV0R9fQpjZCAiJFJFUE8iIHx8IGV4aXQgMQpleHBvcnQgVlBfQ0FMTF9CVURHRVQ9MTIwMCBWUF9MQU5EX1JFRVhFQz0xIFBZVEhPTkRPTlRXUklURUJZVEVDT0RFPTEKZXhwb3J0IEdJVF9BVVRIT1JfTkFNRT1iaGVkYW5pa2hpbGt1bWFyLWNvZGUKZXhwb3J0IEdJVF9BVVRIT1JfRU1BSUw9MjI2NjQ5MDE3K2JoZWRhbmlraGlsa3VtYXItY29kZUB1c2Vycy5ub3JlcGx5LmdpdGh1Yi5jb20KZXhwb3J0IEdJVF9DT01NSVRURVJfTkFNRT1iaGVkYW5pa2hpbGt1bWFyLWNvZGUKZXhwb3J0IEdJVF9DT01NSVRURVJfRU1BSUw9MjI2NjQ5MDE3K2JoZWRhbmlraGlsa3VtYXItY29kZUB1c2Vycy5ub3JlcGx5LmdpdGh1Yi5jb20KTj0ke0xBTkRfTlVNQkVSOi0xNDY2OX0KQkFTRT0kKGdpdCByZXYtcGFyc2UgSEVBRCkKcHJpbnRmICclc1xuJyAnUm91bmQgMTQ2NjkgKHcyMik6IHRoZSAxMzQ5NCBkb3dubG9hZGVyIGd1YXJkIGRlY2xhcmVzIHRoZSBSZXRyeSBob2xkIGl0cyBmYWlsKCkgc2xpY2UgcmVhZHMnID4gL3RtcC9tc2ckTgpjcCAvdG1wL21zZyROIC90bXAvdGl0bGUkTgpjYXQgPiAvdG1wL2JvZHkkTiA8PCdCT0RZJwpUb29saW5nIHJvdW5kOiB0aGUgMTM0OTQgZG93bmxvYWRlciBndWFyZCBkZWNsYXJlcyB0aGUgUmV0cnkgaG9sZCBpdHMgZmFpbCgpIHNsaWNlIHJlYWRzLiBObyB1c2VyLWZhY2luZyBjaGFuZ2UuCgpSZWQgb24gbWFpbiB3aXRoICJSZWZlcmVuY2VFcnJvcjogcmF0ZUhvbGQxNDU4NSBpcyBub3QgZGVmaW5lZCIuIEl0IGlzIG5vdCB0aGUgY2xvY2s5ODg2IGNsYXNzOiByb3VuZCAxNDU4NSBhZGRlZApgdmFyIHJhdGVIb2xkMTQ1ODUgPSBudWxsO2AgYXQgdGhlIG1vZHVsZSdzIG93biBzY29wZSBhbmQgZmFpbCgpIGNsZWFycyBpdCwgc28gdGhlIGFwcCBpcyByaWdodC4gVGhlIGd1YXJkIHNsaWNlcyBmYWlsKCkgb3V0IG9mCnRoZSBhcHAtMiBidW5kbGUgYW5kIHJ1bnMgaXQgaW4gYSBOb2RlIHZtLCBhbmQgYSBzbGljZSBjYXJyaWVzIHRoZSBmdW5jdGlvbiwgbm90IHRoZSBtb2R1bGUgYXJvdW5kIGl0IC0gdGhlIG5hbWUgZGlkIG5vdCBleGlzdAp0aGVyZS4KCkJvdGggZW52IG9iamVjdHMgdGhhdCBydW4gZmFpbCgpIG5vdyBjYXJyeSB0aGUgaG9sZCAobnVsbCwgd2hpY2ggaXMgd2hhdCB0aGUgbW9kdWxlIHN0YXJ0cyBpdCBhcyksIGFuZCB0aGUgZ3VhcmQgYXNzZXJ0cyB0aGUKbW9kdWxlIHN0aWxsIGRlY2xhcmVzIGl0LCBzbyBhIGZhaWwoKSB0aGF0IGNsZWFycyBhIG5hbWUgbm90aGluZyBkZWNsYXJlcyBnb2VzIHJlZCBoZXJlIGluc3RlYWQgb2YgYXMgYSBSZWZlcmVuY2VFcnJvciBpbnNpZGUgYSB2bS4KClJlZC1maXJzdDogdGhlIGd1YXJkIGlzIHJlZCBvbiB0aGUgYmFzZSBhbmQgZ3JlZW4gb24gdGhpcyB0cmVlLgpCT0RZCnB5dGhvbjMgc2NyaXB0cy9sYW5kLnB5IC0tdG9vbGluZyAtLWd1YXJkcy1zdWJzZXQgLS1sYW5lIHcyMiAtLWJyYW5jaCB3MjIvcm91bmQtJE4gLS1iYXNlICIkQkFTRSIgXAogIC0tbWVzc2FnZS1maWxlIC90bXAvbXNnJE4gLS10aXRsZS1maWxlIC90bXAvdGl0bGUkTiAtLWJvZHktZmlsZSAvdG1wL2JvZHkkTiBcCiAgLS1maWxlcyB0ZXN0cy9yb3VuZDEzNDk0LXRoZS1kb3dubG9hZGVyLWd1YXJkLW1vZGVscy10aGUtc2VydmljZS50ZXN0LmNqcyBcCiAgICB0ZXN0cy9yb3VuZCROLXRoZS1leGNlcHRpb24tbGlzdC1ob2xkcy11cC50ZXN0LmNqcyBkb2NzL2xhbmUtbm90ZXMvdzIyLm1kIGRvY3MvbGFuZS1ub3Rlcy5tZCBcCiAgICBzY3JpcHRzL3BhdGNoLSROLnB5IHNjcmlwdHMvcHJlcC0kTi5weSBzY3JpcHRzL2xhbmQtJE4uc2ggXAogIC0tcGF0Y2ggc2NyaXB0cy9wYXRjaC0kTi5weSBcCiAgLS10ZXN0IHRlc3RzL3JvdW5kMTM0OTQtdGhlLWRvd25sb2FkZXItZ3VhcmQtbW9kZWxzLXRoZS1zZXJ2aWNlLnRlc3QuY2pzIFwKICAtLXByZXAgIlZQX05VTT0kTiBweXRob24zIHNjcmlwdHMvcHJlcC0kTi5weSIgLS1yZXBvLWRpciAiJFJFUE8iID4gL3RtcC9sYW5kJE4ubG9nIDI+JjEK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14669.sh') or '.', exist_ok=True)
io.open('scripts/land-14669.sh', 'w', encoding='utf-8', newline='\n').write(F4)
REMOVED = r"""
  Object.assign(env, { ERR: env.__ERR, showErr: (m) => { shown = m; }, setBusy: () => {}, retryFn: null,
  Object.assign(env, { ERR: env.__ERR6, showErr: (m) => { shown = m; }, setBusy: () => {}, retryFn: null,
| [w22.md](lane-notes/w22.md) | 16 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
