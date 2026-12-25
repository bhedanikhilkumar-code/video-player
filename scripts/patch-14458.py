# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round14458-a-refused-rating-is-never-called-saved.browser.cjs absent 3f17b23fb0948476f464212a278d5153534fbd9445d5ff0468834785e7cd00b8"
WHOLEFILE_1 = "docs/lane-notes.md 57d66ed31862b7b768f356c6dd0f201226cf2316ff4886b2ff5e3a1ba7f12d5c 48ddf45ef7572f6e789b9ac226fe4acb24722902c45a39bec40564f1bb1063f7"
HUNKS_1 = "docs/lane-notes.md 1 2082"
BASEFILE_2 = "docs/lane-notes/w11.md 91b402845e3eeb1bc529fa091ea2fa625a83afc5ee533bd02ee3237a3ece8f2e"
HUNKS_2 = "docs/lane-notes/w11.md 1 2718"
WHOLEFILE_3 = "scripts/round-14458-apply.py absent 041c49d54f6619ac57ad0446f9730d6a04ed0ece60db7d6171ae785505c50452"
WHOLEFILE_4 = "scripts/bundles.manifest 111dc5985f8815d09f08e6b97a2ed521a3afc5f3688ede2d72f667de53bf03c0 456acb5d63cded90d431ffae6a6be55333c6edb42e7d9a34fdad4f021d3a1f26"
WHOLEFILE_5 = "index.html 82dd3cadda974f0079016129ecb9b5f52058cd00d0949c33ad775a79042197ae fd2248d854ee64724ec15f2b805a97343663fc66cd4614d4cae383fba7a30830"
HUNKS_5 = "index.html 1 677"
WHOLEFILE_6 = "app-1.e487c5261d.js absent 215e504f36eb00e0a0d36501967b854733f0f8b0326802663c7187eb8bc6b656"
WHOLEFILE_7 = "app-1.b077fa918d.js bb515664eed12f6ba931903b11b22a8f29fcaa5b88cd28a104d4a9333fff3820 absent"
BASEFILE_8 = "rounds/NUMBERS.md 31a6608c6e8cd3606810ab7cc1c12f442cc2c5812a4afb4fdd417e05ffa5a22a"
HUNK_1 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index ddc0bf945..448be21be 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -31,7 +31,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w4.md](lane-notes/w4.md) | 58 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 178 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 113 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
-| [w11.md](lane-notes/w11.md) | 206 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
+| [w11.md](lane-notes/w11.md) | 207 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 153 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 103 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes/w11.md b/docs/lane-notes/w11.md
index 7eef4e8da..33b31b8ca 100644
--- a/docs/lane-notes/w11.md
+++ b/docs/lane-notes/w11.md
@@ -3764,3 +3764,27 @@ so it failed on a count) - the second control changed both numbers and landed on
 Also recorded here rather than in a round of its own: the commit subject for 14425 says "section 78" while the section is
 79, because 78 was already taken and the gate refused the prepared tree with "two rules share a number: 78". The document,
 the guard and the lane note all say 79; only the subject line is one number behind.
+
+## 14458 (w11): a refused rating is said out loud - the writer the row tests for was never on `window`
+
+The info card's rating row (round 61) writes through `window.vpSafeSet475` when it can and falls back to a bare
+`try`/`catch` when it cannot. Round 14375 made the row honest by letting the writer decide what is said: a refused write
+leaves the map alone and "lets its own storage sentence do the talking". Measured on the base, that sentence never comes.
+`vpSafeSet475` is a function inside the main closure and was never put on `window` - only `vpStorageWarn475` was - so
+`typeof window.vpSafeSet475 === "function"` is false in the page, the fallback runs, the refusal is swallowed with
+`ok = false`, and a person who taps a star on a full store gets silence: the rating is not saved and nothing says so.
+
+Measured before the change: the store stays null, the stars stay where they were (no lie on the row), the toast list holds
+only "Added to favourites" and a badge, and `typeof window.vpSafeSet475` reads `undefined` in the page. After exposing the
+writer next to the warning it already exposes, the same guard passes: the refusal now arrives as "Could not save: browser
+storage is full or blocked. Your latest changes may be lost - export a backup."
+
+The fix is one line at the exposure site, and it is the general repair rather than the rating row's own: every inline
+caller that tests `typeof window.vpSafeSet475 === "function"` - the A-Z sort save, the rating row, the rest - now takes the
+path that answers instead of a bare catch that cannot.
+
+Red first: the guard is the one that failed on the base with `the failure is said in words a person can act on, got:
+["Added to favourites: Fake player video", "🏆 Badge unlocked: Night owl"]`, and it is green on the fixed tree, so the
+proof is the guard itself rather than a mutation. Instrument note for the next lane: this one hid behind the third
+channel - the failure sentence arrives through `toastFail9064` about 900 ms after the tap, so a guard that reads the toast
+for under a second reports silence that is real for the wrong reason.
"""
HUNK_5 = r"""
diff --git a/index.html b/index.html
index ff506cad7..956bfddcf 100644
--- a/index.html
+++ b/index.html
@@ -5258,7 +5258,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.b077fa918d.js"></script>
+<script src="app-1.e487c5261d.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
F0 = base64.b64decode(r'''Ly8gUm91bmQgMTQ0NTggKHcxMSk6IGEgcmF0aW5nIHRoZSBicm93c2VyIHJlZnVzZXMgaXMgbm90IGNhbGxlZCBzYXZlZCwgYW5kIHRoZSBzdGFycyBkbyBub3QgbW92ZS4KLy8KLy8gVGhlIHJhdGluZyBzdG9yZSBpcyBvbmUgbG9jYWxTdG9yYWdlIGtleSwgYW5kIGl0cyB3cml0ZSBjYW4gYmUgcmVmdXNlZCAoZnVsbCBzdG9yYWdlLCBhIGJsb2NrZWQgc2l0ZSwgYSBwcml2YXRlIHdpbmRvdykuCi8vIFRoZSByZWZ1c2FsIHBhdGggcmV0dXJucyBiZWZvcmUgdGhlICJSYXRpbmcgc2F2ZWQiIHNlbnRlbmNlLCBiZWZvcmUgdGhlIHJhdGluZy1jaGFuZ2UgZXZlbnQgYW5kIGJlZm9yZSB0aGUgcmVwYWludCAtIHNvCi8vIHRoZSByb3cga2VlcHMgc2hvd2luZyB0aGUgc3RhcnMgdGhlIHN0b3JlIGFjdHVhbGx5IGhvbGRzIGFuZCB0aGUgcGVyc29uIGlzIHRvbGQgdGhlaXIgY2hhbmdlIHdhcyBsb3N0LiBUaGUgZ3VhcmQgZHJpdmVzCi8vIGV4YWN0bHkgdGhhdDogdGhlIHN0b3JlIHJlZnVzZXMgdGhlIHdyaXRlLCBhIHN0YXIgaXMgdGFwcGVkLCBhbmQgdGhlIGFzc2VydGlvbnMgYXJlIHRoYXQgbm90aGluZyBjbGFpbXMgYSBzYXZlLCB0aGF0IHRoZQovLyBzdGFycyBzdGlsbCByZWFkIHRoZSBvbGQgdmFsdWUsIGFuZCB0aGF0IHRoZSBzdG9yYWdlIHdhcm5pbmcgaXMgdGhlIHNlbnRlbmNlIHRoYXQgYXJyaXZlcyBpbnN0ZWFkLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgYXdhaXQgcC5hZGRJbml0U2NyaXB0KCgpID0+IHsKICAgIGNvbnN0IG9yaWcgPSBTdG9yYWdlLnByb3RvdHlwZS5zZXRJdGVtOwogICAgd2luZG93Ll9fb3JpZ1NldCA9IG9yaWc7CiAgICBTdG9yYWdlLnByb3RvdHlwZS5zZXRJdGVtID0gZnVuY3Rpb24gKGssIHYpIHsKICAgICAgaWYgKGsgPT09ICd2cC1yYXRlLnYxJykgewogICAgICAgIGNvbnN0IGUgPSBuZXcgRXJyb3IoJ3RoZSBxdW90YSBpcyBmdWxsJyk7CiAgICAgICAgZS5uYW1lID0gJ1F1b3RhRXhjZWVkZWRFcnJvcic7CiAgICAgICAgdGhyb3cgZTsKICAgICAgfQogICAgICByZXR1cm4gb3JpZy5jYWxsKHRoaXMsIGssIHYpOwogICAgfTsKICB9KTsKICBjb25zdCBmYWtlID0gcmVxdWlyZSgnLi9mYWtlLXBsYXllci1pZnJhbWUuY2pzJyk7CiAgY29uc3QgcGxheSA9IHJlcXVpcmUoJy4vcGxheS1saW5rLmNqcycpOwogIGF3YWl0IHAuY29udGV4dCgpLnJvdXRlKCcqKi9vZW1iZWQqKicsIChyKSA9PiByLmZ1bGZpbGwoewogICAgc3RhdHVzOiAyMDAsCiAgICBjb250ZW50VHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nLAogICAgaGVhZGVyczogeyAnYWNjZXNzLWNvbnRyb2wtYWxsb3ctb3JpZ2luJzogJyonIH0sCiAgICBib2R5OiBKU09OLnN0cmluZ2lmeSh7IHRpdGxlOiAnUmVmdXNlZCByYXRpbmcnLCBhdXRob3JfbmFtZTogJ1Byb2JlJyB9KQogIH0pKTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBsb2NhbFN0b3JhZ2UuY2xlYXIoKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkoeyBxdWV1ZTogW10sIGZhdnM6IFtdLCBsYXRlcjogW10sIGhpc3Q6IFtdIH0pKTsKICB9KTsKICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2xvYWQnIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNTAwKTsKICBhd2FpdCBmYWtlLmluc3RhbGwocCk7CiAgYXdhaXQgcGxheS5wbGF5TGluayhwKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDcwMCk7CiAgY29uc3QgZmF2ID0gYXdhaXQgcC4kKCcjZmF2QnRuJyk7CiAgYXNzZXJ0Lm9rKGZhdiwgJ3RoZSBwbGF5ZXIgb2ZmZXJzIHRoZSBmYXZvdXJpdGUgY2hpcCcpOwogIGF3YWl0IGZhdi5jbGljayh7IGZvcmNlOiB0cnVlIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNjAwKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIHdpbmRvdy5fX3NhaWQgPSBbXTsKICAgIGNvbnN0IHQgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjdnBUb2FzdCcpOwogICAgbGV0IGxhc3QgPSAnJzsKICAgIHNldEludGVydmFsKCgpID0+IHsKICAgICAgY29uc3QgbiA9IHQgPyAodC5pbm5lclRleHQgfHwgJycpLnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKSA6ICcnOwogICAgICBpZiAobiAmJiBuICE9PSBsYXN0KSB3aW5kb3cuX19zYWlkLnB1c2gobik7CiAgICAgIGxhc3QgPSBuOwogICAgfSwgNDApOwogIH0pOwogIGNvbnN0IHN0YXJzID0gYXdhaXQgcC4kJCgnLnJhdGUtc3RhcicpOwogIGFzc2VydC5lcXVhbChzdGFycy5sZW5ndGgsIDUsICd0aGUgcmF0aW5nIHJvdyBjYXJyaWVzIGZpdmUgc3RhcnMnKTsKICBhd2FpdCBzdGFyc1szXS5jbGljaygpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMzAwMCk7CiAgY29uc3Qgb3V0ID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiAoewogICAgc3RvcmVkOiBsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtcmF0ZS52MScpLAogICAgcHJlc3NlZDogWy4uLmRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5yYXRlLXN0YXInKV0ubWFwKChiKSA9PiBiLmdldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJykpLAogICAgc2FpZDogd2luZG93Ll9fc2FpZAogIH0pKTsKICBhc3NlcnQuZXF1YWwob3V0LnN0b3JlZCwgbnVsbCwgJ3RoZSByZWZ1c2VkIHdyaXRlIGxlZnQgbm8gcmF0aW5nIGluIHRoZSBzdG9yZScpOwogIGFzc2VydC5vayghb3V0LnNhaWQuc29tZSgocykgPT4gL3JhdGluZyBzYXZlZC9pLnRlc3QocykpLAogICAgJ25vIHNlbnRlbmNlIGNsYWltcyB0aGUgcmF0aW5nIHdhcyBzYXZlZCwgZ290OiAnICsgSlNPTi5zdHJpbmdpZnkob3V0LnNhaWQpKTsKICBhc3NlcnQub2soIW91dC5zYWlkLnNvbWUoKHMpID0+IC9yYXRpbmcgY2xlYXJlZC9pLnRlc3QocykpLAogICAgJ2FuZCBub25lIGNsYWltcyBhIHJhdGluZyB3YXMgY2xlYXJlZCwgZ290OiAnICsgSlNPTi5zdHJpbmdpZnkob3V0LnNhaWQpKTsKICBhc3NlcnQub2sob3V0LnByZXNzZWQuZXZlcnkoKHYpID0+IHYgPT09ICdmYWxzZScpLAogICAgJ3RoZSBzdGFycyBzdGlsbCByZWFkIHRoZSB2YWx1ZSB0aGUgc3RvcmUgaG9sZHMsIGdvdDogJyArIEpTT04uc3RyaW5naWZ5KG91dC5wcmVzc2VkKSk7CiAgYXNzZXJ0Lm9rKG91dC5zYWlkLnNvbWUoKHMpID0+IC9jb3VsZCBub3Qgc2F2ZS9pLnRlc3QocykpLAogICAgJ3RoZSBmYWlsdXJlIGlzIHNhaWQgaW4gd29yZHMgYSBwZXJzb24gY2FuIGFjdCBvbiwgZ290OiAnICsgSlNPTi5zdHJpbmdpZnkob3V0LnNhaWQpKTsKfSk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14458-a-refused-rating-is-never-called-saved.browser.cjs') or '.', exist_ok=True)
io.open('tests/round14458-a-refused-rating-is-never-called-saved.browser.cjs', 'w', encoding='utf-8', newline='\n').write(F0)
F3 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwojIDE0NDU4ICh3MTEpOiBhIHJlZnVzZWQgcmF0aW5nIGlzIHNhaWQgb3V0IGxvdWQgLSB0aGUgd3JpdGVyIHRoZSByYXRpbmcgcm93IHRlc3RzIGZvciBpcyBhY3R1YWxseSByZWFjaGFibGUuCiMKIyBUaGUgaW5mbyBjYXJkJ3MgcmF0aW5nIHJvdyAocm91bmQgNjEpIHdyaXRlcyB0aHJvdWdoIHdpbmRvdy52cFNhZmVTZXQ0NzUgd2hlbiBpdCBjYW4sIGFuZCBmYWxscyBiYWNrIHRvIGEgYmFyZSB0cnkvY2F0Y2gKIyB3aGVuIGl0IGNhbm5vdC4gUm91bmQgMTQzNzUgbWFkZSB0aGUgcm93IGhvbmVzdCBieSBsZXR0aW5nIHRoZSB3cml0ZXIgZGVjaWRlIHdoYXQgaXMgc2FpZDogYSByZWZ1c2VkIHdyaXRlIGxlYXZlcyB0aGUgbWFwCiMgYWxvbmUgYW5kICJsZXRzIGl0cyBvd24gc3RvcmFnZSBzZW50ZW5jZSBkbyB0aGUgdGFsa2luZyIuIE1lYXN1cmVkIG9uIHRoZSBiYXNlOiB0aGF0IHNlbnRlbmNlIG5ldmVyIGNvbWVzLiB2cFNhZmVTZXQ0NzUgaXMKIyBhIGZ1bmN0aW9uIGluc2lkZSB0aGUgbWFpbiBjbG9zdXJlIGFuZCB3YXMgbmV2ZXIgcHV0IG9uIHdpbmRvdyAtIG9ubHkgdnBTdG9yYWdlV2FybjQ3NSB3YXMgLSBzbyBgdHlwZW9mCiMgd2luZG93LnZwU2FmZVNldDQ3NSA9PT0gImZ1bmN0aW9uImAgaXMgZmFsc2UgaW4gdGhlIHBhZ2UsIHRoZSBmYWxsYmFjayBydW5zLCB0aGUgcmVmdXNhbCBpcyBzd2FsbG93ZWQgd2l0aCBvaz1mYWxzZSwgYW5kIGEKIyBwZXJzb24gd2hvIHRhcHMgYSBzdGFyIG9uIGEgZnVsbCBzdG9yZSBnZXRzIHNpbGVuY2U6IG5vIHJhdGluZyBzYXZlZCwgbm8gd29yZCB0aGF0IGl0IHdhcyBub3QuIEV4cG9zaW5nIHRoZSB3cml0ZXIgbmV4dCB0bwojIHRoZSB3YXJuaW5nIGl0IGFscmVhZHkgZXhwb3NlcyBwdXRzIGV2ZXJ5IGlubGluZSBjYWxsZXIgKHRoZSByYXRpbmcgcm93LCB0aGUgQS1aIHNvcnQgc2F2ZSwgdGhlIHJlc3QpIG9uIHRoZSBhbnN3ZXJlZCBwYXRoLgppbXBvcnQgZ2xvYiwgaGFzaGxpYiwgb3MsIHN1YnByb2Nlc3MsIHN5cwoKQU5DSE9SID0gJyAgd2luZG93LnZwU3RvcmFnZVdhcm40NzUgPSBzdG9yYWdlV2FybjsgLy8gZG93bmxvYWRlciBibG9jayBsaXZlcyBvdXRzaWRlIHRoaXMgY2xvc3VyZScKQURERUQgPSAoQU5DSE9SICsgJ1xuJwogICAgICAgICAnICAvKiBSb3VuZCAxNDQ1OCAodzExKTogdGhlIHdyaXRlciB0aGF0IGFuc3dlcnMgd2FzIG5ldmVyIHJlYWNoYWJsZSBmcm9tIHRoZSBpbmxpbmUgc2NyaXB0cy4gUm91bmQgMTQzNzUgbWFkZSB0aGUgcmF0aW5nXG4nCiAgICAgICAgICcgICAgIHJvdyBjYWxsIGl0ICJ3aGVuIGl0IGNhbiIgYW5kIGxldCBpdHMgc3RvcmFnZSBzZW50ZW5jZSBkbyB0aGUgdGFsa2luZzsgbWVhc3VyZWQgd2l0aCB0aGUgc3RvcmUgcmVmdXNpbmcgdGhlIHdyaXRlLFxuJwogICAgICAgICAnICAgICB0aGUgc2VudGVuY2UgbmV2ZXIgY2FtZSwgYmVjYXVzZSBvbmx5IHRoZSB3YXJuaW5nIHdhcyBleHBvc2VkIGFuZCB0aGUgd3JpdGVyIHN0YXllZCBpbnNpZGUgdGhpcyBjbG9zdXJlIC0gc28gdGhlIHJvd1xuJwogICAgICAgICAnICAgICB0b29rIGl0cyBvd24gYmFyZSBjYXRjaCBhbmQgc2FpZCBub3RoaW5nIGF0IGFsbC4gVGhlIHdyaXRlciBpcyBleHBvc2VkIG5leHQgdG8gdGhlIHdhcm5pbmcgaXQgdXNlcy4gKi9cbicKICAgICAgICAgJyAgd2luZG93LnZwU2FmZVNldDQ3NSA9IHZwU2FmZVNldDQ3NTsnKQoKCmRlZiBtYWluKCk6CiAgICBodG1sID0gb3BlbignaW5kZXguaHRtbCcsIGVuY29kaW5nPSd1dGY4JykucmVhZCgpCiAgICBidW5kbGVzID0gW2MgZm9yIGMgaW4gc29ydGVkKGdsb2IuZ2xvYignYXBwLSouanMnKSkgaWYgYyBpbiBodG1sXQogICAgaGl0ID0gW24gZm9yIG4gaW4gYnVuZGxlcyBpZiBvcGVuKG4sIGVuY29kaW5nPSd1dGY4JykucmVhZCgpLmNvdW50KEFOQ0hPUikgPT0gMV0KICAgIHByaW50KCdhcHBseTogdGhlIHN0b3JhZ2Utd2FybmluZyBsaW5lIGlzIGluICcgKyBzdHIoaGl0KSkKICAgIGlmIGxlbihoaXQpICE9IDE6CiAgICAgICAgcHJpbnQoJ2FwcGx5OiBSRUZVU0VEIC0gZXhwZWN0ZWQgdGhlIGFuY2hvciBpbiBleGFjdGx5IG9uZSBidW5kbGUnKQogICAgICAgIHJldHVybiAzCiAgICBwYXRoID0gaGl0WzBdCiAgICBiID0gb3BlbihwYXRoLCBlbmNvZGluZz0ndXRmOCcpLnJlYWQoKQogICAgaWYgJ3dpbmRvdy52cFNhZmVTZXQ0NzUgPSB2cFNhZmVTZXQ0NzU7JyBpbiBiOgogICAgICAgIHByaW50KCdhcHBseTogdGhlIHdyaXRlciBpcyBhbHJlYWR5IGV4cG9zZWQnKQogICAgZWxzZToKICAgICAgICBvcGVuKHBhdGgsICd3JywgZW5jb2Rpbmc9J3V0ZjgnKS53cml0ZShiLnJlcGxhY2UoQU5DSE9SLCBBRERFRCkpCiAgICBkYXRhID0gb3BlbihwYXRoLCAncmInKS5yZWFkKCkKICAgIG51bSA9IHBhdGguc3BsaXQoJy4nKVswXS5zcGxpdCgnLScpWzFdCiAgICBuZXduYW1lID0gJ2FwcC0nICsgbnVtICsgJy4nICsgaGFzaGxpYi5zaGExKGRhdGEpLmhleGRpZ2VzdCgpWzoxMF0gKyAnLmpzJwogICAgaWYgbmV3bmFtZSAhPSBwYXRoOgogICAgICAgIG9zLnJlbmFtZShwYXRoLCBuZXduYW1lKQogICAgICAgIGh0bWwgPSBvcGVuKCdpbmRleC5odG1sJywgZW5jb2Rpbmc9J3V0ZjgnKS5yZWFkKCkKICAgICAgICBpZiBwYXRoIG5vdCBpbiBodG1sOgogICAgICAgICAgICBwcmludCgnYXBwbHk6IGluZGV4Lmh0bWwgZG9lcyBub3QgbmFtZSAnICsgcGF0aCkKICAgICAgICAgICAgcmV0dXJuIDUKICAgICAgICBvcGVuKCdpbmRleC5odG1sJywgJ3cnLCBlbmNvZGluZz0ndXRmOCcpLndyaXRlKGh0bWwucmVwbGFjZShwYXRoLCBuZXduYW1lKSkKICAgICAgICBwcmludCgnYXBwbHk6IHJlbGlua2VkICcgKyBwYXRoICsgJyAtPiAnICsgbmV3bmFtZSkKICAgIGZvciBjbWQgaW4gKFsnc2gnLCAnc2NyaXB0cy9jaGVjay1idW5kbGVzLnNoJywgJy0td3JpdGUnXSwgWydzaCcsICdzY3JpcHRzL2NoZWNrLWJ1bmRsZXMuc2gnXSk6CiAgICAgICAgcCA9IHN1YnByb2Nlc3MucnVuKGNtZCwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQogICAgICAgIGlmIHAucmV0dXJuY29kZSAhPSAwOgogICAgICAgICAgICBwcmludCgnYXBwbHk6ICcgKyAnICcuam9pbihjbWQpICsgJyBmYWlsZWQ6ICcgKyAocC5zdGRvdXQgKyBwLnN0ZGVycikuc3RyaXAoKSkKICAgICAgICAgICAgcmV0dXJuIDYKICAgIHByaW50KCdhcHBseTogdGhlIHdyaXRlciB0aGF0IGFuc3dlcnMgYSByZWZ1c2VkIHdyaXRlIGlzIHJlYWNoYWJsZSBmcm9tIHRoZSBwYWdlJykKICAgIHJldHVybiAwCgoKaWYgX19uYW1lX18gPT0gJ19fbWFpbl9fJzoKICAgIHN5cy5leGl0KG1haW4oKSkK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/round-14458-apply.py') or '.', exist_ok=True)
io.open('scripts/round-14458-apply.py', 'w', encoding='utf-8', newline='\n').write(F3)
F4 = base64.b64decode(r'''YXBwLTEuZTQ4N2M1MjYxZC5qcyBlNDg3YzUyNjFkCmFwcC0yLmNiMTBlMmEwNDUuanMgY2IxMGUyYTA0NQphcHAtMy5hMzU2MDFlZDE5LmpzIGEzNTYwMWVkMTkKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F4)
REMOVED = r"""
<script src="app-1.b077fa918d.js"></script>
app-1.b077fa918d.js b077fa918d
| [w11.md](lane-notes/w11.md) | 206 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
BASEFILE_9 = "rounds/NUMBERS.md 31a6608c6e8cd3606810ab7cc1c12f442cc2c5812a4afb4fdd417e05ffa5a22a"
