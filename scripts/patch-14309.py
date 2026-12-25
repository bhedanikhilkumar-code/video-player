# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round14309-commit-plan-doc.test.cjs absent ad86d3a597c21824d7e39e41baa84e664033ca815c50e3da4e5b40767c96dc27"
BASEFILE_1 = "docs/guard-discipline.md 6894c6393a6ec7e45e3a08617eda8b3be7b85c93e902e2f839325fcdd011f64b"
HUNKS_1 = "docs/guard-discipline.md 1 3209"
WHOLEFILE_2 = "docs/lane-notes.md 2b81bb190c7fe98831c0f0bc60d55d49950cad02f9c4d7656f35fab058285a60 983f15567637b04d636ec3f3a7a8836db7a6bba9f2e72ee8457dfa15d004b452"
HUNKS_2 = "docs/lane-notes.md 1 2082"
BASEFILE_3 = "docs/lane-notes/w11.md afd5fb55f7ec7613c7fa1a1dc7810d2c219b9e7dcb860017b3760d7908a0e038"
HUNKS_3 = "docs/lane-notes/w11.md 1 1776"
WHOLEFILE_4 = "scripts/round-14309-apply.py absent dc5043d2b6dec1f966aa1b1c63f3510b21c391516bf447eeb1fb6be53d0f9869"
BASEFILE_5 = "rounds/NUMBERS.md 7258882b2b4b9bbbfa72034f40aadd2ad625e30b60ef976c03c5a63710d7e102"
HUNK_1 = r"""
diff --git a/docs/guard-discipline.md b/docs/guard-discipline.md
index f0d54708c..13a799ba0 100644
--- a/docs/guard-discipline.md
+++ b/docs/guard-discipline.md
@@ -1970,3 +1970,34 @@ wrong module the same night - the guard stayed red for that reason and not becau
 guard names before writing a fix, and read the bundle: the page loads `app-1` through `app-5`, and a function lives in one of
 them. A bundle-edit prep asserts the sentence or the function is in the file it is about to edit and refuses otherwise, so a
 wrong-module round stops at the prep instead of at a red guard.
+
+
+## 77. A round that lands as several commits: the plan comes from the landing's own prep run
+
+`--commits <plan file>` builds one commit per entry under one gate, one sample and one merge, and it is only safe when the
+plan names exactly what the landing commits. Three traps, each measured on 2026-12-25:
+
+**The plan must be built from the same prep run whose tree is committed.** The landing runs its own prep after it has read the
+plan, and a prep that relinks a bundle gives the file a new content hash. Round 14192's first plan named `app-1.1e7f31acd6.js`
+while the landing's own prep had just written `app-1.e140...`; the landing refused it - "commit 1 of the plan names
+app-1.<hash>.js, which is not in this landing's file list, so the gate never saw it" - and the same round lost four attempts
+to that shape before it landed with one prep run by hand, a plan built from that run's output, and `--no-prep`.
+
+**package.json does not belong in the patch of a round that waits on a moving main.** A whole-file copy is a claim that nobody
+else changed the file, and on a main where other lanes bump the version every few minutes that claim is false within the same
+minute: the landing aborted with "the copy it carries drops a line no patch script accounts for: '  "version": "84.5.0",'" at
+84.5.0, then again at 84.6.0 and 84.7.0. The lander declares package.json itself when it writes the version, and the gate then
+authorises it; leave the file out of the patch and out of `--files`.
+
+**`--no-prep` skips the version write, so the merge carries its base version and nothing is tagged.** The lander says so
+("this landing does not declare package.json, so the merge carries its base version ... a real round should write the
+version"). A round that must tag therefore needs the version in the patch with base == prep base and no re-apply; a round that
+only has to be right lands without a tag, and the report says which it was.
+
+**The commit subjects are the record.** A plan builder that carries the previous round's sentences puts the wrong history on
+a green merge: round 14230 shipped three commits whose subjects describe round 14192's change. Read the subjects back from
+`commits/<sha>` before reporting, and take them from a file per round rather than from a template.
+
+**When it conflicts, start over.** With `--no-prep` there is no re-apply, so a main that moved after the gate is a fresh prep
+and a fresh plan, not a retry inside the landing. Two landings from one lane stay at least ten minutes apart, and every
+landing holds its claim ref from the moment the number is printed.
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 3443852b3..863101fc7 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -31,7 +31,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w4.md](lane-notes/w4.md) | 51 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 173 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 113 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
-| [w11.md](lane-notes/w11.md) | 202 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
+| [w11.md](lane-notes/w11.md) | 203 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 153 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 102 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes/w11.md b/docs/lane-notes/w11.md
index ac67b3066..da439d20f 100644
--- a/docs/lane-notes/w11.md
+++ b/docs/lane-notes/w11.md
@@ -3671,3 +3671,18 @@ keeps the one-video sentence for the one case it names. No new row: the sentence
 
 The guard holds the empty check in front of the one-video sentence inside the Reverse handler, checks the reused row still has
 its Devanagari and Gujarati columns, and pins the other surface that answers this way so the round cannot move it.
+
+## 14309 (w11): the doc carries the multi-commit traps, pinned to the lander's own flags
+
+Today cost five landing attempts and one wrong record, so the rules go where the next lane will read them: section 77 of
+`docs/guard-discipline.md`, with the abort text that paid for each one. The plan must be built from the same prep run whose
+tree is committed (a re-prep relinks the bundle and the plan names a hash the gate never saw); package.json does not belong in
+the patch of a round that waits on a moving main (a whole-file copy drops another lane's version - measured at 84.5.0, then
+84.6.0, then 84.7.0 in ten minutes); `--no-prep` writes no version, so a round that must tag needs the version in the patch
+with base == prep base; the commit subjects are the record, and a template that carries the previous round's sentences puts
+the wrong history on a green merge (round 14230 did); and a conflict under `--no-prep` is a fresh prep and a fresh plan, not a
+retry inside the landing.
+
+The guard reads the section and checks the three flags it names still exist in `scripts/land.py --help` - `--commits`,
+`--no-prep`, `--fix-version` - so the doc cannot drift from the tool without going red. It is a docs/test round: no bundle, no
+index.html, no relink.
"""
F0 = base64.b64decode(r'''Ly8gUm91bmQgMTQzMDkgKHcxMSk6IHRoZSBtdWx0aS1jb21taXQgcnVsZXMgaW4gZG9jcy9ndWFyZC1kaXNjaXBsaW5lLm1kIGFyZSB0aGUgb25lcyB0aGlzIHJlcG8ncyBsYW5kZXIgYWN0dWFsbHkgaGFzLgovLwovLyBUaGUgZG9jIGdhaW5lZCBzZWN0aW9uIDc3IGZyb20gdGhlIGZpdmUgYXR0ZW1wdHMgcm91bmQgMTQxOTIgbG9zdCB0byB0aGUgcGxhbi9idW5kbGUgYW5kIHBhY2thZ2UuanNvbiB0cmFwcywgcGx1cyByb3VuZAovLyAxNDIzMCdzIHN1YmplY3RzLiBBIGRvYyB0aGF0IGRyaWZ0cyBmcm9tIHRoZSB0b29sIGlzIHdvcnNlIHRoYW4gbm8gZG9jLCBzbyB0aGlzIGd1YXJkIHJlYWRzIHRoZSBzZWN0aW9uIGFuZCBjaGVja3MgdGhhdAovLyB0aGUgdHdvIGZsYWdzIGl0IG5hbWVzIHN0aWxsIGV4aXN0IGluIHNjcmlwdHMvbGFuZC5weSdzIG93biBoZWxwLCBhbmQgdGhhdCBlYWNoIHJ1bGUgaXMgc3RpbGwgaW4gdGhlIHRleHQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0Jyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKCmNvbnN0IHJvb3QgPSBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKTsKY29uc3QgZG9jID0gZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihyb290LCAnZG9jcycsICdndWFyZC1kaXNjaXBsaW5lLm1kJyksICd1dGY4Jyk7CmNvbnN0IGF0ID0gZG9jLmluZGV4T2YoJyMjIDc3LiBBIHJvdW5kIHRoYXQgbGFuZHMgYXMgc2V2ZXJhbCBjb21taXRzJyk7CmFzc2VydC5vayhhdCA+IDAsICd0aGUgZG9jIGNhcnJpZXMgdGhlIG11bHRpLWNvbW1pdCBydWxlIGFzIGl0cyBvd24gbnVtYmVyZWQgc2VjdGlvbicpOwoKY29uc3Qgc2VjdGlvbiA9IGRvYy5zbGljZShhdCwgZG9jLmluZGV4T2YoJ1xuIyMgJywgYXQgKyA1KSA+IDAgPyBkb2MuaW5kZXhPZignXG4jIyAnLCBhdCArIDUpIDogZG9jLmxlbmd0aCk7CmNvbnN0IHJ1bGVzID0gWwogIFsndGhlIHBsYW4gY29tZXMgZnJvbSB0aGUgbGFuZGluZ1wncyBvd24gcHJlcCBydW4nLCAvc2FtZSBwcmVwIHJ1biB3aG9zZSB0cmVlIGlzIGNvbW1pdHRlZC9dLAogIFsncGFja2FnZS5qc29uIHN0YXlzIG91dCBvZiB0aGUgcGF0Y2gnLCAvcGFja2FnZVwuanNvbiBkb2VzIG5vdCBiZWxvbmcgaW4gdGhlIHBhdGNoL10sCiAgWyctLW5vLXByZXAgd3JpdGVzIG5vIHZlcnNpb24nLCAvLS1uby1wcmVwLnswLDQwfXNraXBzIHRoZSB2ZXJzaW9uIHdyaXRlL10sCiAgWyd0aGUgc3ViamVjdHMgYXJlIHRoZSByZWNvcmQnLCAvY29tbWl0IHN1YmplY3RzIGFyZSB0aGUgcmVjb3JkL10sCiAgWydhIGNvbmZsaWN0IHN0YXJ0cyBvdmVyJywgL1doZW4gaXQgY29uZmxpY3RzLCBzdGFydCBvdmVyL10KXTsKZm9yIChjb25zdCBbd2hhdCwgcmVdIG9mIHJ1bGVzKSBhc3NlcnQubWF0Y2goc2VjdGlvbiwgcmUsICd0aGUgc2VjdGlvbiBzdGlsbCBzYXlzICcgKyB3aGF0KTsKCi8vIHRoZSBmbGFncyB0aGUgc2VjdGlvbiBuYW1lcyBhcmUgdGhlIGxhbmRlcidzIG93bgpjb25zdCBoZWxwID0gZXhlY0ZpbGVTeW5jKCdweXRob24zJywgWydzY3JpcHRzL2xhbmQucHknLCAnLS1oZWxwJ10sIHsgY3dkOiByb290LCBlbmNvZGluZzogJ3V0ZjgnIH0pOwphc3NlcnQubWF0Y2goaGVscCwgLy0tY29tbWl0c1xzK1xTKy8sICdsYW5kLnB5IHN0aWxsIG9mZmVycyAtLWNvbW1pdHMnKTsKYXNzZXJ0Lm1hdGNoKGhlbHAsIC8tLW5vLXByZXAvLCAnbGFuZC5weSBzdGlsbCBvZmZlcnMgLS1uby1wcmVwJyk7CgovLyBhbmQgdGhlIHNlbnRlbmNlIHRoYXQgbWFrZXMgdGhlIHRyYXAgYSB0cmFwOiB0aGUgbGFuZGVyIGRlY2xhcmVzIHRoZSBmaWxlIGl0c2VsZgphc3NlcnQubWF0Y2goaGVscCwgLy0tZml4LXZlcnNpb24vLCAnbGFuZC5weSBzdGlsbCBvZmZlcnMgLS1maXgtdmVyc2lvbiwgd2hpY2ggaXMgd2hhdCB3cml0ZXMgdGhlIHZlcnNpb24gdGhlIHJvdW5kIGNhbm5vdCcpOwoKY29uc29sZS5sb2coJ1BBU1MgdGhlIG11bHRpLWNvbW1pdCBydWxlcyBhcmUgaW4gdGhlIGRvYyBhbmQgdGhlIGZsYWdzIHRoZXkgbmFtZSBhcmUgdGhlIGxhbmRlclwncycpOwo=''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14309-commit-plan-doc.test.cjs') or '.', exist_ok=True)
io.open('tests/round14309-commit-plan-doc.test.cjs', 'w', encoding='utf-8', newline='\n').write(F0)
F4 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwojIDE0MzA5ICh3MTEpOiB0aGUgZ3VhcmQtZGlzY2lwbGluZSBkb2MgbmFtZXMgdGhlIHRocmVlIHRyYXBzIGEgbXVsdGktY29tbWl0IHJvdW5kIGhpdHMsIHdpdGggdGhlIG1lYXN1cmVtZW50cyBiZWhpbmQgdGhlbS4KIyBFdmVyeXRoaW5nIGhlcmUgd2FzIHBhaWQgZm9yIHRvZGF5OiByb3VuZCAxNDE5MiAodGhyZWUgY29tbWl0cywgcGxhbiBhbmQgYnVuZGxlKSBhbmQgcm91bmQgMTQyMzAgKHN1YmplY3RzKSwgcGx1cyB0aGUKIyBwYWNrYWdlLmpzb24gdHJhcCB0aGF0IGNvc3QgZml2ZSBhdHRlbXB0cy4gVGhlIGRvYyBjYXJyaWVzIHRoZSB3b3JraW5nIHNoYXBlLCBhbmQgdGhlIGd1YXJkIHBpbnMgaXQgdG8gbGFuZC5weSdzIHJlYWwgZmxhZ3MuCmltcG9ydCBvcywgc3lzCgpOVU0gPSBvcy5wYXRoLmJhc2VuYW1lKF9fZmlsZV9fKS5zcGxpdCgnLScpWzFdCkdVQVJEID0gJ3Rlc3RzL3JvdW5kJyArIE5VTSArICctY29tbWl0LXBsYW4tZG9jLnRlc3QuY2pzJwpET0MgPSAnZG9jcy9ndWFyZC1kaXNjaXBsaW5lLm1kJwoKQU5DSE9SID0gJycnKipXaGVuIGEgZ3VhcmQgZ29lcyByZWQgb24gbWFpbiwgZmlyc3QgYXNrIHdoZXRoZXIgdGhlIGFwcCBnb3QgYmV0dGVyLioqJycnClNFQ1RJT04gPSAnJycKCiMjIDc3LiBBIHJvdW5kIHRoYXQgbGFuZHMgYXMgc2V2ZXJhbCBjb21taXRzOiB0aGUgcGxhbiBjb21lcyBmcm9tIHRoZSBsYW5kaW5nJ3Mgb3duIHByZXAgcnVuCgpgLS1jb21taXRzIDxwbGFuIGZpbGU+YCBidWlsZHMgb25lIGNvbW1pdCBwZXIgZW50cnkgdW5kZXIgb25lIGdhdGUsIG9uZSBzYW1wbGUgYW5kIG9uZSBtZXJnZSwgYW5kIGl0IGlzIG9ubHkgc2FmZSB3aGVuIHRoZQpwbGFuIG5hbWVzIGV4YWN0bHkgd2hhdCB0aGUgbGFuZGluZyBjb21taXRzLiBUaHJlZSB0cmFwcywgZWFjaCBtZWFzdXJlZCBvbiAyMDI2LTEyLTI1OgoKKipUaGUgcGxhbiBtdXN0IGJlIGJ1aWx0IGZyb20gdGhlIHNhbWUgcHJlcCBydW4gd2hvc2UgdHJlZSBpcyBjb21taXR0ZWQuKiogVGhlIGxhbmRpbmcgcnVucyBpdHMgb3duIHByZXAgYWZ0ZXIgaXQgaGFzIHJlYWQgdGhlCnBsYW4sIGFuZCBhIHByZXAgdGhhdCByZWxpbmtzIGEgYnVuZGxlIGdpdmVzIHRoZSBmaWxlIGEgbmV3IGNvbnRlbnQgaGFzaC4gUm91bmQgMTQxOTIncyBmaXJzdCBwbGFuIG5hbWVkIGBhcHAtMS4xZTdmMzFhY2Q2LmpzYAp3aGlsZSB0aGUgbGFuZGluZydzIG93biBwcmVwIGhhZCBqdXN0IHdyaXR0ZW4gYGFwcC0xLmUxNDAuLi5gOyB0aGUgbGFuZGluZyByZWZ1c2VkIGl0IC0gImNvbW1pdCAxIG9mIHRoZSBwbGFuIG5hbWVzCmFwcC0xLjxoYXNoPi5qcywgd2hpY2ggaXMgbm90IGluIHRoaXMgbGFuZGluZydzIGZpbGUgbGlzdCwgc28gdGhlIGdhdGUgbmV2ZXIgc2F3IGl0IiAtIGFuZCB0aGUgc2FtZSByb3VuZCBsb3N0IGZvdXIgYXR0ZW1wdHMKdG8gdGhhdCBzaGFwZSBiZWZvcmUgaXQgbGFuZGVkIHdpdGggb25lIHByZXAgcnVuIGJ5IGhhbmQsIGEgcGxhbiBidWlsdCBmcm9tIHRoYXQgcnVuJ3Mgb3V0cHV0LCBhbmQgYC0tbm8tcHJlcGAuCgoqKnBhY2thZ2UuanNvbiBkb2VzIG5vdCBiZWxvbmcgaW4gdGhlIHBhdGNoIG9mIGEgcm91bmQgdGhhdCB3YWl0cyBvbiBhIG1vdmluZyBtYWluLioqIEEgd2hvbGUtZmlsZSBjb3B5IGlzIGEgY2xhaW0gdGhhdCBub2JvZHkKZWxzZSBjaGFuZ2VkIHRoZSBmaWxlLCBhbmQgb24gYSBtYWluIHdoZXJlIG90aGVyIGxhbmVzIGJ1bXAgdGhlIHZlcnNpb24gZXZlcnkgZmV3IG1pbnV0ZXMgdGhhdCBjbGFpbSBpcyBmYWxzZSB3aXRoaW4gdGhlIHNhbWUKbWludXRlOiB0aGUgbGFuZGluZyBhYm9ydGVkIHdpdGggInRoZSBjb3B5IGl0IGNhcnJpZXMgZHJvcHMgYSBsaW5lIG5vIHBhdGNoIHNjcmlwdCBhY2NvdW50cyBmb3I6ICcgICJ2ZXJzaW9uIjogIjg0LjUuMCIsJyIgYXQKODQuNS4wLCB0aGVuIGFnYWluIGF0IDg0LjYuMCBhbmQgODQuNy4wLiBUaGUgbGFuZGVyIGRlY2xhcmVzIHBhY2thZ2UuanNvbiBpdHNlbGYgd2hlbiBpdCB3cml0ZXMgdGhlIHZlcnNpb24sIGFuZCB0aGUgZ2F0ZSB0aGVuCmF1dGhvcmlzZXMgaXQ7IGxlYXZlIHRoZSBmaWxlIG91dCBvZiB0aGUgcGF0Y2ggYW5kIG91dCBvZiBgLS1maWxlc2AuCgoqKmAtLW5vLXByZXBgIHNraXBzIHRoZSB2ZXJzaW9uIHdyaXRlLCBzbyB0aGUgbWVyZ2UgY2FycmllcyBpdHMgYmFzZSB2ZXJzaW9uIGFuZCBub3RoaW5nIGlzIHRhZ2dlZC4qKiBUaGUgbGFuZGVyIHNheXMgc28KKCJ0aGlzIGxhbmRpbmcgZG9lcyBub3QgZGVjbGFyZSBwYWNrYWdlLmpzb24sIHNvIHRoZSBtZXJnZSBjYXJyaWVzIGl0cyBiYXNlIHZlcnNpb24gLi4uIGEgcmVhbCByb3VuZCBzaG91bGQgd3JpdGUgdGhlCnZlcnNpb24iKS4gQSByb3VuZCB0aGF0IG11c3QgdGFnIHRoZXJlZm9yZSBuZWVkcyB0aGUgdmVyc2lvbiBpbiB0aGUgcGF0Y2ggd2l0aCBiYXNlID09IHByZXAgYmFzZSBhbmQgbm8gcmUtYXBwbHk7IGEgcm91bmQgdGhhdApvbmx5IGhhcyB0byBiZSByaWdodCBsYW5kcyB3aXRob3V0IGEgdGFnLCBhbmQgdGhlIHJlcG9ydCBzYXlzIHdoaWNoIGl0IHdhcy4KCioqVGhlIGNvbW1pdCBzdWJqZWN0cyBhcmUgdGhlIHJlY29yZC4qKiBBIHBsYW4gYnVpbGRlciB0aGF0IGNhcnJpZXMgdGhlIHByZXZpb3VzIHJvdW5kJ3Mgc2VudGVuY2VzIHB1dHMgdGhlIHdyb25nIGhpc3Rvcnkgb24KYSBncmVlbiBtZXJnZTogcm91bmQgMTQyMzAgc2hpcHBlZCB0aHJlZSBjb21taXRzIHdob3NlIHN1YmplY3RzIGRlc2NyaWJlIHJvdW5kIDE0MTkyJ3MgY2hhbmdlLiBSZWFkIHRoZSBzdWJqZWN0cyBiYWNrIGZyb20KYGNvbW1pdHMvPHNoYT5gIGJlZm9yZSByZXBvcnRpbmcsIGFuZCB0YWtlIHRoZW0gZnJvbSBhIGZpbGUgcGVyIHJvdW5kIHJhdGhlciB0aGFuIGZyb20gYSB0ZW1wbGF0ZS4KCioqV2hlbiBpdCBjb25mbGljdHMsIHN0YXJ0IG92ZXIuKiogV2l0aCBgLS1uby1wcmVwYCB0aGVyZSBpcyBubyByZS1hcHBseSwgc28gYSBtYWluIHRoYXQgbW92ZWQgYWZ0ZXIgdGhlIGdhdGUgaXMgYSBmcmVzaCBwcmVwCmFuZCBhIGZyZXNoIHBsYW4sIG5vdCBhIHJldHJ5IGluc2lkZSB0aGUgbGFuZGluZy4gVHdvIGxhbmRpbmdzIGZyb20gb25lIGxhbmUgc3RheSBhdCBsZWFzdCB0ZW4gbWludXRlcyBhcGFydCwgYW5kIGV2ZXJ5CmxhbmRpbmcgaG9sZHMgaXRzIGNsYWltIHJlZiBmcm9tIHRoZSBtb21lbnQgdGhlIG51bWJlciBpcyBwcmludGVkLgonJycKR1VBUkRfU1JDID0gJycnLy8gUm91bmQgJXMgKHcxMSk6IHRoZSBtdWx0aS1jb21taXQgcnVsZXMgaW4gZG9jcy9ndWFyZC1kaXNjaXBsaW5lLm1kIGFyZSB0aGUgb25lcyB0aGlzIHJlcG8ncyBsYW5kZXIgYWN0dWFsbHkgaGFzLgovLwovLyBUaGUgZG9jIGdhaW5lZCBzZWN0aW9uIDc3IGZyb20gdGhlIGZpdmUgYXR0ZW1wdHMgcm91bmQgMTQxOTIgbG9zdCB0byB0aGUgcGxhbi9idW5kbGUgYW5kIHBhY2thZ2UuanNvbiB0cmFwcywgcGx1cyByb3VuZAovLyAxNDIzMCdzIHN1YmplY3RzLiBBIGRvYyB0aGF0IGRyaWZ0cyBmcm9tIHRoZSB0b29sIGlzIHdvcnNlIHRoYW4gbm8gZG9jLCBzbyB0aGlzIGd1YXJkIHJlYWRzIHRoZSBzZWN0aW9uIGFuZCBjaGVja3MgdGhhdAovLyB0aGUgdHdvIGZsYWdzIGl0IG5hbWVzIHN0aWxsIGV4aXN0IGluIHNjcmlwdHMvbGFuZC5weSdzIG93biBoZWxwLCBhbmQgdGhhdCBlYWNoIHJ1bGUgaXMgc3RpbGwgaW4gdGhlIHRleHQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0Jyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jIH0gPSByZXF1aXJlKCdub2RlOmNoaWxkX3Byb2Nlc3MnKTsKCmNvbnN0IHJvb3QgPSBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKTsKY29uc3QgZG9jID0gZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihyb290LCAnZG9jcycsICdndWFyZC1kaXNjaXBsaW5lLm1kJyksICd1dGY4Jyk7CmNvbnN0IGF0ID0gZG9jLmluZGV4T2YoJyMjIDc3LiBBIHJvdW5kIHRoYXQgbGFuZHMgYXMgc2V2ZXJhbCBjb21taXRzJyk7CmFzc2VydC5vayhhdCA+IDAsICd0aGUgZG9jIGNhcnJpZXMgdGhlIG11bHRpLWNvbW1pdCBydWxlIGFzIGl0cyBvd24gbnVtYmVyZWQgc2VjdGlvbicpOwoKY29uc3Qgc2VjdGlvbiA9IGRvYy5zbGljZShhdCwgZG9jLmluZGV4T2YoJ1xcbiMjICcsIGF0ICsgNSkgPiAwID8gZG9jLmluZGV4T2YoJ1xcbiMjICcsIGF0ICsgNSkgOiBkb2MubGVuZ3RoKTsKY29uc3QgcnVsZXMgPSBbCiAgWyd0aGUgcGxhbiBjb21lcyBmcm9tIHRoZSBsYW5kaW5nXFwncyBvd24gcHJlcCBydW4nLCAvc2FtZSBwcmVwIHJ1biB3aG9zZSB0cmVlIGlzIGNvbW1pdHRlZC9dLAogIFsncGFja2FnZS5qc29uIHN0YXlzIG91dCBvZiB0aGUgcGF0Y2gnLCAvcGFja2FnZVxcLmpzb24gZG9lcyBub3QgYmVsb25nIGluIHRoZSBwYXRjaC9dLAogIFsnLS1uby1wcmVwIHdyaXRlcyBubyB2ZXJzaW9uJywgLy0tbm8tcHJlcC57MCw0MH1za2lwcyB0aGUgdmVyc2lvbiB3cml0ZS9dLAogIFsndGhlIHN1YmplY3RzIGFyZSB0aGUgcmVjb3JkJywgL2NvbW1pdCBzdWJqZWN0cyBhcmUgdGhlIHJlY29yZC9dLAogIFsnYSBjb25mbGljdCBzdGFydHMgb3ZlcicsIC9XaGVuIGl0IGNvbmZsaWN0cywgc3RhcnQgb3Zlci9dCl07CmZvciAoY29uc3QgW3doYXQsIHJlXSBvZiBydWxlcykgYXNzZXJ0Lm1hdGNoKHNlY3Rpb24sIHJlLCAndGhlIHNlY3Rpb24gc3RpbGwgc2F5cyAnICsgd2hhdCk7CgovLyB0aGUgZmxhZ3MgdGhlIHNlY3Rpb24gbmFtZXMgYXJlIHRoZSBsYW5kZXIncyBvd24KY29uc3QgaGVscCA9IGV4ZWNGaWxlU3luYygncHl0aG9uMycsIFsnc2NyaXB0cy9sYW5kLnB5JywgJy0taGVscCddLCB7IGN3ZDogcm9vdCwgZW5jb2Rpbmc6ICd1dGY4JyB9KTsKYXNzZXJ0Lm1hdGNoKGhlbHAsIC8tLWNvbW1pdHNccytcUysvLCAnbGFuZC5weSBzdGlsbCBvZmZlcnMgLS1jb21taXRzJyk7CmFzc2VydC5tYXRjaChoZWxwLCAvLS1uby1wcmVwLywgJ2xhbmQucHkgc3RpbGwgb2ZmZXJzIC0tbm8tcHJlcCcpOwoKLy8gYW5kIHRoZSBzZW50ZW5jZSB0aGF0IG1ha2VzIHRoZSB0cmFwIGEgdHJhcDogdGhlIGxhbmRlciBkZWNsYXJlcyB0aGUgZmlsZSBpdHNlbGYKYXNzZXJ0Lm1hdGNoKGhlbHAsIC8tLWZpeC12ZXJzaW9uLywgJ2xhbmQucHkgc3RpbGwgb2ZmZXJzIC0tZml4LXZlcnNpb24sIHdoaWNoIGlzIHdoYXQgd3JpdGVzIHRoZSB2ZXJzaW9uIHRoZSByb3VuZCBjYW5ub3QnKTsKCmNvbnNvbGUubG9nKCdQQVNTIHRoZSBtdWx0aS1jb21taXQgcnVsZXMgYXJlIGluIHRoZSBkb2MgYW5kIHRoZSBmbGFncyB0aGV5IG5hbWUgYXJlIHRoZSBsYW5kZXJcXCdzJyk7CicnJyAlIE5VTQoKCmRlZiBtYWluKCk6CiAgICBvcGVuKEdVQVJELCAndycsIGVuY29kaW5nPSd1dGY4Jykud3JpdGUoR1VBUkRfU1JDKQogICAgcHJpbnQoJ2FwcGx5OiB3cm90ZSAnICsgR1VBUkQpCiAgICBzcmMgPSBvcGVuKERPQywgZW5jb2Rpbmc9J3V0ZjgnKS5yZWFkKCkKICAgIGlmICcjIyA3Ny4gQSByb3VuZCB0aGF0IGxhbmRzIGFzIHNldmVyYWwgY29tbWl0cycgaW4gc3JjOgogICAgICAgIHByaW50KCdhcHBseTogdGhlIGRvYyBhbHJlYWR5IGNhcnJpZXMgc2VjdGlvbiA3NycpCiAgICAgICAgcmV0dXJuIDAKICAgIGlmIHNyYy5jb3VudChBTkNIT1IpICE9IDE6CiAgICAgICAgcHJpbnQoJ2FwcGx5OiBSRUZVU0VEIC0gdGhlIGRvYyBkb2VzIG5vdCBjYXJyeSB0aGUgYW5jaG9yIGV4YWN0bHkgb25jZScpCiAgICAgICAgcmV0dXJuIDMKICAgIGlmICdcbiMjIDc3LicgaW4gc3JjOgogICAgICAgIHByaW50KCdhcHBseTogUkVGVVNFRCAtIHNlY3Rpb24gNzcgaXMgdGFrZW4gYnkgc29tZXRoaW5nIGVsc2UnKQogICAgICAgIHJldHVybiAzCiAgICBvcGVuKERPQywgJ3cnLCBlbmNvZGluZz0ndXRmOCcpLndyaXRlKHNyYy5yc3RyaXAoJ1xuJykgKyAnXG4nICsgU0VDVElPTikKICAgIHByaW50KCdhcHBseTogZG9jcy9ndWFyZC1kaXNjaXBsaW5lLm1kIGdhaW5lZCBzZWN0aW9uIDc3JykKICAgIHJldHVybiAwCgoKaWYgX19uYW1lX18gPT0gJ19fbWFpbl9fJzoKICAgIHN5cy5leGl0KG1haW4oKSkK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/round-14309-apply.py') or '.', exist_ok=True)
io.open('scripts/round-14309-apply.py', 'w', encoding='utf-8', newline='\n').write(F4)
REMOVED = r"""
| [w11.md](lane-notes/w11.md) | 202 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
BASEFILE_9 = "rounds/NUMBERS.md 7258882b2b4b9bbbfa72034f40aadd2ad625e30b60ef976c03c5a63710d7e102"
