# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
BASEFILE_0 = "tests/round9351-no-test-reads-index-html-directly.test.cjs 68b9c004d067306fac3bdd8c7e794c86cfb8134dc22c523ac702d3529ece49cb"
HUNKS_0 = "tests/round9351-no-test-reads-index-html-directly.test.cjs 1 1546"
BASEFILE_1 = "docs/lane-notes/w22.md 36a00729ea042443c53e5d0a5ff7938d8bcc7b50d0c46c99b334b304b6b3ec7d"
HUNKS_1 = "docs/lane-notes/w22.md 1 1423"
WHOLEFILE_2 = "docs/lane-notes.md de6fe3f6644e31fe1b8db1a656af61dd6665a15d2e42a0ada01de0b63fb6dfe7 9a180e3ab13f77538ba6a21e1e1a233b8eb4256c211ffc1b277c76488d99314b"
HUNKS_2 = "docs/lane-notes.md 1 1536"
WHOLEFILE_3 = "scripts/prep-14673.py absent bfcbaed52c219667ea8f5734136fafb1570fddc0f04f35442d333b530a6ff686"
WHOLEFILE_4 = "scripts/land-14673.sh absent 3b091c350e6746dc1b4b65b691c3536fcae67fa4d5f2c5dbb40a5d75cce84795"
BASEFILE_5 = "rounds/NUMBERS.md 94a297514fd80a8f75e2d73488f9962ed0889da65386cf1de473e127ef408af2"
HUNK_0 = r"""
diff --git a/tests/round9351-no-test-reads-index-html-directly.test.cjs b/tests/round9351-no-test-reads-index-html-directly.test.cjs
index c2bb57d51..37d9fa552 100644
--- a/tests/round9351-no-test-reads-index-html-directly.test.cjs
+++ b/tests/round9351-no-test-reads-index-html-directly.test.cjs
@@ -62,6 +62,11 @@ for (const rel of files) {
   // names is a rule that rots, so the exemption is the shape: a file that makes a temp directory and writes its own index.html
   // into it is a fixture writer, and page-source.cjs cannot stand in for a page that has to be written first.
   if (/mkdtempSync/.test(src) && /writeFileSync\([^)]*index\.html/.test(src)) continue;
+  // Round 14673 (w22): the same shape in Python's spelling. round14516 builds a temporary repository with tempfile.mkdtemp,
+  // writes its own index.html into it and drives the bundle-pointer tool against that tree - a fixture writer, not a test
+  // that measures the app's page. The exemption was written in the one language it was first needed in, and a Python
+  // fixture writer read as an offender.
+  if (/tempfile\.mkdtemp/.test(src) && /write\([^)]*index\.html/.test(src)) continue;
   // Round 13819 (worker 5): a round's prep module is landing machinery, not a test. Its job is to rewrite the page, so it
   // has to read the raw file - and page-source.cjs, which returns the page as a browser assembles it, cannot stand in for a
   // module that produces that page. Six of them had accumulated as offenders, which is a rule naming the wrong thing: what
"""
HUNK_1 = r"""
diff --git a/docs/lane-notes/w22.md b/docs/lane-notes/w22.md
index bc9a0e6a8..414828bef 100644
--- a/docs/lane-notes/w22.md
+++ b/docs/lane-notes/w22.md
@@ -252,3 +252,14 @@ lookups returned 0, and the ordering check failed on text rather than on order.
 Each side is now found by the part that says what it is - `env, 'the re-applied tree'` - so a further argument cannot move it,
 and a real reordering still fails. The comment beside it already said this about the re-apply call itself (round 13340 moved it
 off `args.patch`); the gate calls were the half that had not been moved yet.
+
+## The 9351 source-reader rule knows the Python fixture writer's shape too
+
+Round 14673 (w22). Red on main on one offender: round14516-bundle-pointers-regenerated-from-the-tree.test.cjs:50. That file is not a
+source reader - it builds a temporary repository, writes its own index.html into it and drives the bundle-pointer tool against
+that tree, which is the shape round 8587 already exempts. The exemption was spelled in the one language it was written in:
+mkdtempSync plus writeFileSync. round14516 is a Python test, so its tempfile.mkdtemp and its own write() helper went unseen, and a
+fixture writer was counted as a test measuring the app's page.
+
+The shape now has its Python spelling as well, so the rule stays a shape rather than growing a name - which is what this guard's
+own comment says a list of names does.
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 2734d27e2..45bf90039 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -46,7 +46,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w16.md](lane-notes/w16.md) | 109 | Screen-reader semantics and live regions: roles, labels, announcements and focus order. |
 | [w21.md](lane-notes/w21.md) | 1 | The landing tool's own rounds: the stack clean-check that refused work no commit can carry. |
 | [empty-states.md](lane-notes/empty-states.md) | 2 | Empty states across the app: what each surface says when it holds nothing, and whether it offers the control it asks for. |
-| [w22.md](lane-notes/w22.md) | 18 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
+| [w22.md](lane-notes/w22.md) | 19 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
 | [w30.md](lane-notes/w30.md) | 7 | Dynamic content and announcements: the four long-running flows measured clean, and the storage check that answered where nobody hears. |
 | [w31.md](lane-notes/w31.md) | 3 | Big data and long sessions: what the app says about a large playlist, a large import or export and a full store, measured against what it does. |
 | [w29.md](lane-notes/w29.md) | 7 | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |
"""
F3 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJSb3VuZCAxNDY3MyAodzIyKSBwcmVwOiB0aGUgOTM1MSBzb3VyY2UtcmVhZGVyIHJ1bGUga25vd3MgdGhlIFB5dGhvbiBmaXh0dXJlIHdyaXRlcidzIHNoYXBlIHRvby4iIiIKaW1wb3J0IG9zLCByZSwgc3VicHJvY2Vzcywgc3lzCgpST09UID0gb3MucGF0aC5kaXJuYW1lKG9zLnBhdGguZGlybmFtZShvcy5wYXRoLmFic3BhdGgoX19maWxlX18pKSkKb3MuY2hkaXIoUk9PVCkKTiA9IG9zLmVudmlyb24uZ2V0KCdWUF9OVU0nKSBvciAnMTQ2NzMnClBBVENIID0gJ3NjcmlwdHMvcGF0Y2gtJyArIE4gKyAnLnB5JwpHVUFSRCA9ICd0ZXN0cy9yb3VuZDkzNTEtbm8tdGVzdC1yZWFkcy1pbmRleC1odG1sLWRpcmVjdGx5LnRlc3QuY2pzJwpOT1RFID0gJ2RvY3MvbGFuZS1ub3Rlcy93MjIubWQnClBSRVAgPSAnc2NyaXB0cy9wcmVwLScgKyBOICsgJy5weScKTEFORCA9ICdzY3JpcHRzL2xhbmQtJyArIE4gKyAnLnNoJwoKTk9URV9URVhUID0gIiIiCiMjIFRoZSA5MzUxIHNvdXJjZS1yZWFkZXIgcnVsZSBrbm93cyB0aGUgUHl0aG9uIGZpeHR1cmUgd3JpdGVyJ3Mgc2hhcGUgdG9vCgpSb3VuZCAlcyAodzIyKS4gUmVkIG9uIG1haW4gb24gb25lIG9mZmVuZGVyOiByb3VuZDE0NTE2LWJ1bmRsZS1wb2ludGVycy1yZWdlbmVyYXRlZC1mcm9tLXRoZS10cmVlLnRlc3QuY2pzOjUwLiBUaGF0IGZpbGUgaXMgbm90IGEKc291cmNlIHJlYWRlciAtIGl0IGJ1aWxkcyBhIHRlbXBvcmFyeSByZXBvc2l0b3J5LCB3cml0ZXMgaXRzIG93biBpbmRleC5odG1sIGludG8gaXQgYW5kIGRyaXZlcyB0aGUgYnVuZGxlLXBvaW50ZXIgdG9vbCBhZ2FpbnN0CnRoYXQgdHJlZSwgd2hpY2ggaXMgdGhlIHNoYXBlIHJvdW5kIDg1ODcgYWxyZWFkeSBleGVtcHRzLiBUaGUgZXhlbXB0aW9uIHdhcyBzcGVsbGVkIGluIHRoZSBvbmUgbGFuZ3VhZ2UgaXQgd2FzIHdyaXR0ZW4gaW46Cm1rZHRlbXBTeW5jIHBsdXMgd3JpdGVGaWxlU3luYy4gcm91bmQxNDUxNiBpcyBhIFB5dGhvbiB0ZXN0LCBzbyBpdHMgdGVtcGZpbGUubWtkdGVtcCBhbmQgaXRzIG93biB3cml0ZSgpIGhlbHBlciB3ZW50IHVuc2VlbiwgYW5kIGEKZml4dHVyZSB3cml0ZXIgd2FzIGNvdW50ZWQgYXMgYSB0ZXN0IG1lYXN1cmluZyB0aGUgYXBwJ3MgcGFnZS4KClRoZSBzaGFwZSBub3cgaGFzIGl0cyBQeXRob24gc3BlbGxpbmcgYXMgd2VsbCwgc28gdGhlIHJ1bGUgc3RheXMgYSBzaGFwZSByYXRoZXIgdGhhbiBncm93aW5nIGEgbmFtZSAtIHdoaWNoIGlzIHdoYXQgdGhpcyBndWFyZCdzCm93biBjb21tZW50IHNheXMgYSBsaXN0IG9mIG5hbWVzIGRvZXMuCiIiIiAlIE4KCgpkZWYgc2goKmEpOgogICAgcmV0dXJuIHN1YnByb2Nlc3MucnVuKGxpc3QoYSksIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSkKCgpkZWYgd3JpdGUocGF0aCwgdGV4dCk6CiAgICB3aXRoIG9wZW4ocGF0aCwgJ3cnLCBlbmNvZGluZz0ndXRmLTgnLCBuZXdsaW5lPSdcbicpIGFzIGZoOgogICAgICAgIGZoLndyaXRlKHRleHQpCgoKc2goJ2dpdCcsICdyZXNldCcsICctLWhhcmQnLCAnb3JpZ2luL21haW4nKQppZiBzaCgnZ2l0JywgJ3Jldi1wYXJzZScsICdIRUFEJykucmV0dXJuY29kZSAhPSAwOgogICAgcHJpbnQoJ3ByZXA6IGNvdWxkIG5vdCByZXNldCB0byBvcmlnaW4vbWFpbicsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmlmIG9zLnBhdGguZXhpc3RzKFBBVENIKToKICAgIG9zLnJlbW92ZShQQVRDSCkKCmxpdmUgPSBvcGVuKEdVQVJELCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkKYW5jaG9yID0gIiAgaWYgKC9ta2R0ZW1wU3luYy8udGVzdChzcmMpICYmIC93cml0ZUZpbGVTeW5jXFwoW14pXSppbmRleFxcLmh0bWwvLnRlc3Qoc3JjKSkgY29udGludWU7XG4iCmFkZCA9ICgiICAvLyBSb3VuZCAlcyAodzIyKTogdGhlIHNhbWUgc2hhcGUgaW4gUHl0aG9uJ3Mgc3BlbGxpbmcuIHJvdW5kMTQ1MTYgYnVpbGRzIGEgdGVtcG9yYXJ5IHJlcG9zaXRvcnkgd2l0aCB0ZW1wZmlsZS5ta2R0ZW1wLFxuIgogICAgICAgIiAgLy8gd3JpdGVzIGl0cyBvd24gaW5kZXguaHRtbCBpbnRvIGl0IGFuZCBkcml2ZXMgdGhlIGJ1bmRsZS1wb2ludGVyIHRvb2wgYWdhaW5zdCB0aGF0IHRyZWUgLSBhIGZpeHR1cmUgd3JpdGVyLCBub3QgYSB0ZXN0XG4iCiAgICAgICAiICAvLyB0aGF0IG1lYXN1cmVzIHRoZSBhcHAncyBwYWdlLiBUaGUgZXhlbXB0aW9uIHdhcyB3cml0dGVuIGluIHRoZSBvbmUgbGFuZ3VhZ2UgaXQgd2FzIGZpcnN0IG5lZWRlZCBpbiwgYW5kIGEgUHl0aG9uXG4iCiAgICAgICAiICAvLyBmaXh0dXJlIHdyaXRlciByZWFkIGFzIGFuIG9mZmVuZGVyLlxuIgogICAgICAgIiAgaWYgKC90ZW1wZmlsZVxcLm1rZHRlbXAvLnRlc3Qoc3JjKSAmJiAvd3JpdGVcXChbXildKmluZGV4XFwuaHRtbC8udGVzdChzcmMpKSBjb250aW51ZTtcbiIpICUgTgppZiBsaXZlLmNvdW50KGFuY2hvcikgIT0gMToKICAgIHByaW50KCdwcmVwOiB0aGUgSlMgZml4dHVyZS13cml0ZXIgZXhlbXB0aW9uIGlzIG5vdCB0aGVyZSBleGFjdGx5IG9uY2UnLCBmaWxlPXN5cy5zdGRlcnIpCiAgICBzeXMuZXhpdCgxKQp3cml0ZShHVUFSRCwgbGl2ZS5yZXBsYWNlKGFuY2hvciwgYW5jaG9yICsgYWRkLCAxKSkKcHJpbnQoJ3ByZXA6IHRoZSBydWxlIGtub3dzIHRoZSBQeXRob24gZml4dHVyZSB3cml0ZXInKQoKbm90ZSA9IG9wZW4oTk9URSwgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCndyaXRlKE5PVEUsIG5vdGUucnN0cmlwKCdcbicpICsgJ1xuJyArIE5PVEVfVEVYVCkKCmluZGV4ID0gb3BlbignZG9jcy9sYW5lLW5vdGVzLm1kJywgZW5jb2Rpbmc9J3V0Zi04JykucmVhZCgpCnJvdyA9IHJlLnNlYXJjaChyJ1xbdzIyXC5tZFxdXChsYW5lLW5vdGVzL3cyMlwubWRcKSBcfCAoXGQrKSBcfCcsIGluZGV4KQppZiBub3Qgcm93OgogICAgcHJpbnQoJ3ByZXA6IG5vIHcyMiByb3cgaW4gZG9jcy9sYW5lLW5vdGVzLm1kIC0gcmVhZCBpdCcsIGZpbGU9c3lzLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCmluZGV4ID0gaW5kZXhbOnJvdy5zdGFydCgxKV0gKyBzdHIoaW50KHJvdy5ncm91cCgxKSkgKyAxKSArIGluZGV4W3Jvdy5lbmQoMSk6XQp3cml0ZSgnZG9jcy9sYW5lLW5vdGVzLm1kJywgaW5kZXgpCgpiYXNlID0gc2goJ2dpdCcsICdyZXYtcGFyc2UnLCAnSEVBRCcpLnN0ZG91dC5zdHJpcCgpCmZpbGVzID0gW0dVQVJELCBOT1RFLCAnZG9jcy9sYW5lLW5vdGVzLm1kJywgUFJFUCwgTEFORF0KciA9IHNoKCdweXRob24zJywgJ3NjcmlwdHMvbWtwYXRjaC5weScsIFBBVENILCBiYXNlLCAqZmlsZXMpCnN5cy5zdGRvdXQud3JpdGUoci5zdGRvdXQpCmlmIHIucmV0dXJuY29kZSAhPSAwOgogICAgc3lzLnN0ZGVyci53cml0ZShyLnN0ZGVycikKICAgIHN5cy5leGl0KDEpCnByaW50KCdiYXNlICcgKyBiYXNlKQpwcmludCgnZmlsZXMgJyArICcgJy5qb2luKGZpbGVzICsgW1BBVENIXSkpCg==''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/prep-14673.py') or '.', exist_ok=True)
io.open('scripts/prep-14673.py', 'w', encoding='utf-8', newline='\n').write(F3)
F4 = base64.b64decode(r'''IyEvYmluL2Jhc2gKIyBSb3VuZCAxNDY3MyAodzIyKSBsYW5kaW5nOiB0aGUgOTM1MSBzb3VyY2UtcmVhZGVyIHJ1bGUga25vd3MgdGhlIFB5dGhvbiBmaXh0dXJlIHdyaXRlci4gRm9yZWdyb3VuZCwgb25lIGNhbGwsIFBhZ2VzIHdhdGNoZWQuCnNldCAtdQpSRVBPPSR7MTotJHtWUF9SRVBPOi0kUFdEfX0KY2QgIiRSRVBPIiB8fCBleGl0IDEKZXhwb3J0IFZQX0NBTExfQlVER0VUPTEyMDAgVlBfTEFORF9SRUVYRUM9MSBQWVRIT05ET05UV1JJVEVCWVRFQ09ERT0xCmV4cG9ydCBHSVRfQVVUSE9SX05BTUU9YmhlZGFuaWtoaWxrdW1hci1jb2RlCmV4cG9ydCBHSVRfQVVUSE9SX0VNQUlMPTIyNjY0OTAxNytiaGVkYW5pa2hpbGt1bWFyLWNvZGVAdXNlcnMubm9yZXBseS5naXRodWIuY29tCmV4cG9ydCBHSVRfQ09NTUlUVEVSX05BTUU9YmhlZGFuaWtoaWxrdW1hci1jb2RlCmV4cG9ydCBHSVRfQ09NTUlUVEVSX0VNQUlMPTIyNjY0OTAxNytiaGVkYW5pa2hpbGt1bWFyLWNvZGVAdXNlcnMubm9yZXBseS5naXRodWIuY29tCk49JHtMQU5EX05VTUJFUjotMTQ2NzN9CkJBU0U9JChnaXQgcmV2LXBhcnNlIEhFQUQpCnByaW50ZiAnJXNcbicgJ1JvdW5kIDE0NjczICh3MjIpOiB0aGUgOTM1MSBzb3VyY2UtcmVhZGVyIHJ1bGUga25vd3MgdGhlIFB5dGhvbiBmaXh0dXJlIHdyaXRlcicgPiAvdG1wL21zZyROCmNwIC90bXAvbXNnJE4gL3RtcC90aXRsZSROCmNhdCA+IC90bXAvYm9keSROIDw8J0JPRFknClRvb2xpbmcgcm91bmQ6IHRoZSA5MzUxIHNvdXJjZS1yZWFkZXIgcnVsZSBrbm93cyB0aGUgUHl0aG9uIGZpeHR1cmUgd3JpdGVyJ3Mgc2hhcGUgdG9vLiBObyB1c2VyLWZhY2luZyBjaGFuZ2UuCgpSZWQgb24gbWFpbiBvbiBvbmUgb2ZmZW5kZXI6IHJvdW5kMTQ1MTYtYnVuZGxlLXBvaW50ZXJzLXJlZ2VuZXJhdGVkLWZyb20tdGhlLXRyZWUudGVzdC5janM6NTAuIFRoYXQgZmlsZSBpcyBub3QgYSBzb3VyY2UgcmVhZGVyIC0KaXQgYnVpbGRzIGEgdGVtcG9yYXJ5IHJlcG9zaXRvcnksIHdyaXRlcyBpdHMgb3duIGluZGV4Lmh0bWwgaW50byBpdCBhbmQgZHJpdmVzIHRoZSBidW5kbGUtcG9pbnRlciB0b29sIGFnYWluc3QgdGhhdCB0cmVlLCB3aGljaCBpcwp0aGUgc2hhcGUgcm91bmQgODU4NyBhbHJlYWR5IGV4ZW1wdHMuIFRoZSBleGVtcHRpb24gd2FzIHNwZWxsZWQgaW4gdGhlIGxhbmd1YWdlIGl0IHdhcyBmaXJzdCBuZWVkZWQgaW46IG1rZHRlbXBTeW5jIHBsdXMKd3JpdGVGaWxlU3luYy4gcm91bmQxNDUxNiBpcyBhIFB5dGhvbiB0ZXN0LCBzbyBpdHMgdGVtcGZpbGUubWtkdGVtcCBhbmQgaXRzIG93biB3cml0ZSgpIGhlbHBlciB3ZW50IHVuc2Vlbi4KClRoZSBzaGFwZSBub3cgaGFzIGl0cyBQeXRob24gc3BlbGxpbmcgdG9vLCBzbyB0aGUgcnVsZSBzdGF5cyBhIHNoYXBlIGluc3RlYWQgb2YgZ3Jvd2luZyBhIG5hbWUuCgpSZWQtZmlyc3Q6IHRoZSBndWFyZCBpcyByZWQgb24gdGhlIGJhc2UgYW5kIGdyZWVuIG9uIHRoaXMgdHJlZS4KQk9EWQpweXRob24zIHNjcmlwdHMvbGFuZC5weSAtLXRvb2xpbmcgLS1ndWFyZHMtc3Vic2V0IC0tbGFuZSB3MjIgLS1icmFuY2ggdzIyL3JvdW5kLSROIC0tYmFzZSAiJEJBU0UiIFwKICAtLW1lc3NhZ2UtZmlsZSAvdG1wL21zZyROIC0tdGl0bGUtZmlsZSAvdG1wL3RpdGxlJE4gLS1ib2R5LWZpbGUgL3RtcC9ib2R5JE4gXAogIC0tZmlsZXMgdGVzdHMvcm91bmQ5MzUxLW5vLXRlc3QtcmVhZHMtaW5kZXgtaHRtbC1kaXJlY3RseS50ZXN0LmNqcyBcCiAgICB0ZXN0cy9yb3VuZCROLXRoZS1leGNlcHRpb24tbGlzdC1ob2xkcy11cC50ZXN0LmNqcyBkb2NzL2xhbmUtbm90ZXMvdzIyLm1kIGRvY3MvbGFuZS1ub3Rlcy5tZCBcCiAgICBzY3JpcHRzL3BhdGNoLSROLnB5IHNjcmlwdHMvcHJlcC0kTi5weSBzY3JpcHRzL2xhbmQtJE4uc2ggXAogIC0tcGF0Y2ggc2NyaXB0cy9wYXRjaC0kTi5weSBcCiAgLS10ZXN0IHRlc3RzL3JvdW5kOTM1MS1uby10ZXN0LXJlYWRzLWluZGV4LWh0bWwtZGlyZWN0bHkudGVzdC5janMgXAogIC0tcHJlcCAiVlBfTlVNPSROIHB5dGhvbjMgc2NyaXB0cy9wcmVwLSROLnB5IiAtLXJlcG8tZGlyICIkUkVQTyIgPiAvdG1wL2xhbmQkTi5sb2cgMj4mMQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/land-14673.sh') or '.', exist_ok=True)
io.open('scripts/land-14673.sh', 'w', encoding='utf-8', newline='\n').write(F4)
REMOVED = r"""
| [w22.md](lane-notes/w22.md) | 18 | The landing path's own bytes: what a patch module carried before this lane, what it costs now, and the rule a round here follows. |
"""
