# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "tests/round14230-reverse-empty.test.cjs absent e6da6850812026183604011f93c1194748045cc8df271144ecf7bdb15b97161f"
WHOLEFILE_1 = "docs/lane-notes.md 4a45726ee1a5b44c4626a9299972fa0733b6810c4acfa27e6af695b5c83f0618 94a86e31bb906a0a6e8ab8bbafeebfe3bdcb2f8808500ec9676d4bf106520a22"
HUNKS_1 = "docs/lane-notes.md 1 2082"
BASEFILE_2 = "docs/lane-notes/w11.md f8dacfe466553c7c4a0b696f8ea2aca370b6f709c3044324901b6e299bd38ee3"
HUNKS_2 = "docs/lane-notes/w11.md 1 1702"
WHOLEFILE_3 = "scripts/round-14230-reverse-empty-apply.py absent 5693488275b73e5c93de221ffb1b6b4b962d75c251ed60a320a3cb903618331f"
WHOLEFILE_4 = "scripts/bundles.manifest 9e32b42c35b4c42c680c9ecc7caee1551332ab77cf7a527195ede0e47d40aa14 92c84c74a87d9a4b041ea631ca71ab0a98e08a10bfff15e4cd6c8e7253f67075"
WHOLEFILE_5 = "index.html 9ed279b34056f6ce41e7577fdadfb3caa872e9304deaf96208dcc4859ac56425 2536821c54d2ddf0f44d1736647defe56a011a8760007d879330620514df3c6c"
HUNKS_5 = "index.html 1 677"
WHOLEFILE_6 = "app-1.9dfb89b536.js absent 22f3cb5d621c24d356080969f3b0b01fd32bc3cb8a820a2f489eb63729276837"
WHOLEFILE_7 = "app-1.c454d09a19.js e3fe3fa8f8ff4434f93f4f1cd6bc5d2b10ef9f28e1bbe09da0ea1eacb5e5eb2a absent"
BASEFILE_8 = "rounds/NUMBERS.md d884f94ad6efcaed7fdf3b3841154f98947fc44f3b6703fb6d98f1908e2c6131"
HUNK_1 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 40e93e192..de22330d7 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -31,7 +31,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w4.md](lane-notes/w4.md) | 51 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 172 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 113 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
-| [w11.md](lane-notes/w11.md) | 201 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
+| [w11.md](lane-notes/w11.md) | 202 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 153 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 102 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
"""
HUNK_2 = r"""
diff --git a/docs/lane-notes/w11.md b/docs/lane-notes/w11.md
index 444d3214e..ac67b3066 100644
--- a/docs/lane-notes/w11.md
+++ b/docs/lane-notes/w11.md
@@ -3652,3 +3652,22 @@ history is already empty.", both with their Hindi and Gujarati rows in the same
 
 The guard holds both empty checks in front of their confirms, and holds the two rows with a Devanagari and a Gujarati column, so a
 row that loses its translation or a handler that loses its check goes red.
+
+## 14230 (w11): an empty playlist is told it has no videos, not that it has one
+
+Reverse order refuses whenever the list is under two videos, with one sentence for every such list:
+
+```
+if (pl.items.length < 2) { plSay(T("A playlist with one video has no order to reverse.")); return; }
+```
+
+So a playlist holding nothing was told about one video. Measured in a fresh profile: seed an empty playlist, open its More
+menu, tap Reverse order, and the card says "A playlist with one video has no order to reverse." while the same card's header
+reads "Empty 0 videos" and its list says "No videos in this playlist yet."
+
+The app already answers this list the right way wherever it needs to - queueing from an empty playlist says
+`if (!pl.items.length) { plSay(T("No videos in this playlist yet.")); return; }` - so Reverse gives the same answer first and
+keeps the one-video sentence for the one case it names. No new row: the sentence and both its languages are already there.
+
+The guard holds the empty check in front of the one-video sentence inside the Reverse handler, checks the reused row still has
+its Devanagari and Gujarati columns, and pins the other surface that answers this way so the round cannot move it.
"""
HUNK_5 = r"""
diff --git a/index.html b/index.html
index 2030da861..d01a96d93 100644
--- a/index.html
+++ b/index.html
@@ -5239,7 +5239,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.c454d09a19.js"></script>
+<script src="app-1.9dfb89b536.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
"""
F0 = base64.b64decode(r'''Ly8gUm91bmQgMTQyMzAgKHcxMSk6IGFuIGVtcHR5IHBsYXlsaXN0IGlzIG5vdCB0b2xkIGl0IGhhcyBvbmUgdmlkZW8uCi8vCi8vIFJldmVyc2Ugb3JkZXIgcmVmdXNlcyB3aGVuZXZlciB0aGUgbGlzdCBpcyB1bmRlciB0d28sIHdpdGggdGhlIHNlbnRlbmNlICJBIHBsYXlsaXN0IHdpdGggb25lIHZpZGVvIGhhcyBubyBvcmRlciB0bwovLyByZXZlcnNlLiIgLSBzbyBhIHBsYXlsaXN0IGhvbGRpbmcgbm90aGluZyB3YXMgdG9sZCBhYm91dCBvbmUgdmlkZW8uIFRoZSBhcHAgYWxyZWFkeSBhbnN3ZXJzIGFuIGVtcHR5IHBsYXlsaXN0IHdpdGgKLy8gIk5vIHZpZGVvcyBpbiB0aGlzIHBsYXlsaXN0IHlldC4iIHdoZXJldmVyIGl0IG5lZWRzIHRvIChwbFF1ZXVlTmV4dDIwMiksIGFuZCBSZXZlcnNlIG5vdyBnaXZlcyB0aGF0IGFuc3dlciBmaXJzdC4KLy8KLy8gTXV0YXRpb24gY2hlY2s6IHRha2UgdGhlIGVtcHR5IGNoZWNrIG91dCBhbmQgdGhlIGZpcnN0IGFzc2VydGlvbiBnb2VzIHJlZDsgbW92ZSBpdCBiZWxvdyB0aGUgb25lLXZpZGVvIHNlbnRlbmNlIGFuZAovLyB0aGUgc2Vjb25kIG9uZSBkb2VzLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgaHRtbCA9IHJlcXVpcmUoJy4vcGFnZS1zb3VyY2UuY2pzJykoKTsKCmNvbnN0IE9ORSA9ICdpZiAocGwuaXRlbXMubGVuZ3RoIDwgMikgeyBwbFNheShUKCJBIHBsYXlsaXN0IHdpdGggb25lIHZpZGVvIGhhcyBubyBvcmRlciB0byByZXZlcnNlLiIpKTsgcmV0dXJuOyB9JzsKY29uc3QgRU1QVFkgPSAnaWYgKCFwbC5pdGVtcy5sZW5ndGgpIHsgcGxTYXkoVCgiTm8gdmlkZW9zIGluIHRoaXMgcGxheWxpc3QgeWV0LiIpKTsgcmV0dXJuOyB9JzsKCmNvbnN0IGF0ID0gaHRtbC5pbmRleE9mKE9ORSk7CmFzc2VydC5vayhhdCA+IDAsICd0aGUgb25lLXZpZGVvIHJlZnVzYWwgaXMgd2hlcmUgdGhpcyB0ZXN0IGV4cGVjdHMgaXQnKTsKY29uc3QgaGVhZCA9IGh0bWwubGFzdEluZGV4T2YoJ2J0bihUKCJSZXZlcnNlIG9yZGVyIiknLCBhdCk7CmFzc2VydC5vayhoZWFkID4gMCwgJ2FuZCBpdCBzdGlsbCBoYW5ncyBvZmYgUmV2ZXJzZSBvcmRlcicpOwpjb25zdCBzbGljZSA9IGh0bWwuc2xpY2UoaGVhZCwgYXQgKyBPTkUubGVuZ3RoKTsKYXNzZXJ0Lm9rKHNsaWNlLmluZGV4T2YoRU1QVFkpID49IDAsICdSZXZlcnNlIG9yZGVyIGFuc3dlcnMgYW4gZW1wdHkgcGxheWxpc3QgYmVmb3JlIGl0IGNvdW50cyB0byB0d28nKTsKYXNzZXJ0Lm9rKHNsaWNlLmluZGV4T2YoRU1QVFkpIDwgc2xpY2UuaW5kZXhPZihPTkUpLCAnYW5kIHRoYXQgYW5zd2VyIGNvbWVzIGJlZm9yZSB0aGUgb25lLXZpZGVvIHNlbnRlbmNlJyk7CgovLyB0aGUgc2VudGVuY2UgaXQgcmV1c2VzIGlzIHRoZSBhcHAncyBvd24sIHdpdGggYm90aCBsYW5ndWFnZXMKY29uc3Qgcm93ID0gaHRtbC5pbmRleE9mKCciTm8gdmlkZW9zIGluIHRoaXMgcGxheWxpc3QgeWV0LiI6IFsnKTsKYXNzZXJ0Lm9rKHJvdyA+IDAsICd0aGUgZW1wdHkgYW5zd2VyIGhhcyBpdHMgb3duIHJvdycpOwpjb25zdCBxdW90ZWQgPSBodG1sLnNsaWNlKHJvdywgaHRtbC5pbmRleE9mKCddJywgcm93KSkubWF0Y2goLyIoW14iXSopIi9nKS5zbGljZSgxKS5tYXAoKHEpID0+IHEuc2xpY2UoMSwgLTEpKTsKYXNzZXJ0Lm1hdGNoKHF1b3RlZFswXSwgL1tcdTA5MDAtXHUwOTdGXS8sICd0aGUgSGluZGkgcm93IGlzIEhpbmRpOiAnICsgcXVvdGVkWzBdKTsKYXNzZXJ0Lm1hdGNoKHF1b3RlZFsxXSwgL1tcdTBBODAtXHUwQUZGXS8sICd0aGUgR3VqYXJhdGkgcm93IGlzIEd1amFyYXRpOiAnICsgcXVvdGVkWzFdKTsKCi8vIHRoZSBvdGhlciBzdXJmYWNlIHRoYXQgYWxyZWFkeSBhbnN3ZXJlZCB0aGlzIHdheSBpcyB1bnRvdWNoZWQKYXNzZXJ0Lm9rKGh0bWwuaW5kZXhPZignZnVuY3Rpb24gcGxRdWV1ZU5leHQyMDIocGwpIHsgaWYgKCFwbC5pdGVtcy5sZW5ndGgpIHsgcGxTYXkoVCgiTm8gdmlkZW9zIGluIHRoaXMgcGxheWxpc3QgeWV0LiIpKTsgcmV0dXJuOyB9JykgPiAwLAogICdxdWV1ZWluZyBhbiBlbXB0eSBwbGF5bGlzdCBzdGlsbCBhbnN3ZXJzIHRoZSBzYW1lIHdheScpOwoKY29uc29sZS5sb2coJ1BBU1MgYW4gZW1wdHkgcGxheWxpc3QgaXMgdG9sZCBpdCBoYXMgbm8gdmlkZW9zLCBub3QgdGhhdCBpdCBoYXMgb25lJyk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round14230-reverse-empty.test.cjs') or '.', exist_ok=True)
io.open('tests/round14230-reverse-empty.test.cjs', 'w', encoding='utf-8', newline='\n').write(F0)
F3 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwojIDE0MjMwICh3MTEpOiBhbiBlbXB0eSBwbGF5bGlzdCBoYXMgbm8gb3JkZXIgdG8gcmV2ZXJzZSwgYW5kIHNheXMgc28gaW4gaXRzIG93biB3b3Jkcy4KIyBSZXZlcnNlIG9yZGVyIHJlZnVzZXMgd2l0aCAiQSBwbGF5bGlzdCB3aXRoIG9uZSB2aWRlbyBoYXMgbm8gb3JkZXIgdG8gcmV2ZXJzZS4iIHdoZW5ldmVyIHRoZSBsaXN0IGlzIHVuZGVyIHR3bywgc28gYQojIHBsYXlsaXN0IHdpdGggbm90aGluZyBpbiBpdCB3YXMgdG9sZCBhYm91dCBvbmUgdmlkZW8uIFRoZSBhcHAgYWxyZWFkeSBhbnN3ZXJzIGFuIGVtcHR5IHBsYXlsaXN0IGVsc2V3aGVyZSB3aXRoCiMgIk5vIHZpZGVvcyBpbiB0aGlzIHBsYXlsaXN0IHlldC4iIChwbFF1ZXVlTmV4dDIwMik7IFJldmVyc2UgZ2V0cyB0aGUgc2FtZSBhbnN3ZXIgYmVmb3JlIHRoZSBvbmUtdmlkZW8gc2VudGVuY2UuCiMgVGhlIHJvdW5kIG51bWJlciBpcyByZWFkIGZyb20gdGhpcyBmaWxlJ3Mgb3duIG5hbWUsIHNvIGEgcGxhY2Vob2xkZXIgY2Fubm90IGxlYWsgaW50byB0aGUgZ3VhcmQgaXQgd3JpdGVzLgppbXBvcnQgZ2xvYiwgaGFzaGxpYiwgb3MsIHN1YnByb2Nlc3MsIHN5cwoKTlVNID0gb3MucGF0aC5iYXNlbmFtZShfX2ZpbGVfXykuc3BsaXQoJy0nKVsxXQpHVUFSRCA9ICd0ZXN0cy9yb3VuZCcgKyBOVU0gKyAnLXJldmVyc2UtZW1wdHkudGVzdC5janMnCgpPTEQgPSAnICAgICAgICBpZiAocGwuaXRlbXMubGVuZ3RoIDwgMikgeyBwbFNheShUKCJBIHBsYXlsaXN0IHdpdGggb25lIHZpZGVvIGhhcyBubyBvcmRlciB0byByZXZlcnNlLiIpKTsgcmV0dXJuOyB9JwpORVcgPSAoJyAgICAgICAgaWYgKCFwbC5pdGVtcy5sZW5ndGgpIHsgcGxTYXkoVCgiTm8gdmlkZW9zIGluIHRoaXMgcGxheWxpc3QgeWV0LiIpKTsgcmV0dXJuOyB9XG4nICsgT0xEKQoKR1VBUkRfU1JDID0gJycnLy8gUm91bmQgJXMgKHcxMSk6IGFuIGVtcHR5IHBsYXlsaXN0IGlzIG5vdCB0b2xkIGl0IGhhcyBvbmUgdmlkZW8uCi8vCi8vIFJldmVyc2Ugb3JkZXIgcmVmdXNlcyB3aGVuZXZlciB0aGUgbGlzdCBpcyB1bmRlciB0d28sIHdpdGggdGhlIHNlbnRlbmNlICJBIHBsYXlsaXN0IHdpdGggb25lIHZpZGVvIGhhcyBubyBvcmRlciB0bwovLyByZXZlcnNlLiIgLSBzbyBhIHBsYXlsaXN0IGhvbGRpbmcgbm90aGluZyB3YXMgdG9sZCBhYm91dCBvbmUgdmlkZW8uIFRoZSBhcHAgYWxyZWFkeSBhbnN3ZXJzIGFuIGVtcHR5IHBsYXlsaXN0IHdpdGgKLy8gIk5vIHZpZGVvcyBpbiB0aGlzIHBsYXlsaXN0IHlldC4iIHdoZXJldmVyIGl0IG5lZWRzIHRvIChwbFF1ZXVlTmV4dDIwMiksIGFuZCBSZXZlcnNlIG5vdyBnaXZlcyB0aGF0IGFuc3dlciBmaXJzdC4KLy8KLy8gTXV0YXRpb24gY2hlY2s6IHRha2UgdGhlIGVtcHR5IGNoZWNrIG91dCBhbmQgdGhlIGZpcnN0IGFzc2VydGlvbiBnb2VzIHJlZDsgbW92ZSBpdCBiZWxvdyB0aGUgb25lLXZpZGVvIHNlbnRlbmNlIGFuZAovLyB0aGUgc2Vjb25kIG9uZSBkb2VzLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgaHRtbCA9IHJlcXVpcmUoJy4vcGFnZS1zb3VyY2UuY2pzJykoKTsKCmNvbnN0IE9ORSA9ICdpZiAocGwuaXRlbXMubGVuZ3RoIDwgMikgeyBwbFNheShUKCJBIHBsYXlsaXN0IHdpdGggb25lIHZpZGVvIGhhcyBubyBvcmRlciB0byByZXZlcnNlLiIpKTsgcmV0dXJuOyB9JzsKY29uc3QgRU1QVFkgPSAnaWYgKCFwbC5pdGVtcy5sZW5ndGgpIHsgcGxTYXkoVCgiTm8gdmlkZW9zIGluIHRoaXMgcGxheWxpc3QgeWV0LiIpKTsgcmV0dXJuOyB9JzsKCmNvbnN0IGF0ID0gaHRtbC5pbmRleE9mKE9ORSk7CmFzc2VydC5vayhhdCA+IDAsICd0aGUgb25lLXZpZGVvIHJlZnVzYWwgaXMgd2hlcmUgdGhpcyB0ZXN0IGV4cGVjdHMgaXQnKTsKY29uc3QgaGVhZCA9IGh0bWwubGFzdEluZGV4T2YoJ2J0bihUKCJSZXZlcnNlIG9yZGVyIiknLCBhdCk7CmFzc2VydC5vayhoZWFkID4gMCwgJ2FuZCBpdCBzdGlsbCBoYW5ncyBvZmYgUmV2ZXJzZSBvcmRlcicpOwpjb25zdCBzbGljZSA9IGh0bWwuc2xpY2UoaGVhZCwgYXQgKyBPTkUubGVuZ3RoKTsKYXNzZXJ0Lm9rKHNsaWNlLmluZGV4T2YoRU1QVFkpID49IDAsICdSZXZlcnNlIG9yZGVyIGFuc3dlcnMgYW4gZW1wdHkgcGxheWxpc3QgYmVmb3JlIGl0IGNvdW50cyB0byB0d28nKTsKYXNzZXJ0Lm9rKHNsaWNlLmluZGV4T2YoRU1QVFkpIDwgc2xpY2UuaW5kZXhPZihPTkUpLCAnYW5kIHRoYXQgYW5zd2VyIGNvbWVzIGJlZm9yZSB0aGUgb25lLXZpZGVvIHNlbnRlbmNlJyk7CgovLyB0aGUgc2VudGVuY2UgaXQgcmV1c2VzIGlzIHRoZSBhcHAncyBvd24sIHdpdGggYm90aCBsYW5ndWFnZXMKY29uc3Qgcm93ID0gaHRtbC5pbmRleE9mKCciTm8gdmlkZW9zIGluIHRoaXMgcGxheWxpc3QgeWV0LiI6IFsnKTsKYXNzZXJ0Lm9rKHJvdyA+IDAsICd0aGUgZW1wdHkgYW5zd2VyIGhhcyBpdHMgb3duIHJvdycpOwpjb25zdCBxdW90ZWQgPSBodG1sLnNsaWNlKHJvdywgaHRtbC5pbmRleE9mKCddJywgcm93KSkubWF0Y2goLyIoW14iXSopIi9nKS5zbGljZSgxKS5tYXAoKHEpID0+IHEuc2xpY2UoMSwgLTEpKTsKYXNzZXJ0Lm1hdGNoKHF1b3RlZFswXSwgL1tcXHUwOTAwLVxcdTA5N0ZdLywgJ3RoZSBIaW5kaSByb3cgaXMgSGluZGk6ICcgKyBxdW90ZWRbMF0pOwphc3NlcnQubWF0Y2gocXVvdGVkWzFdLCAvW1xcdTBBODAtXFx1MEFGRl0vLCAndGhlIEd1amFyYXRpIHJvdyBpcyBHdWphcmF0aTogJyArIHF1b3RlZFsxXSk7CgovLyB0aGUgb3RoZXIgc3VyZmFjZSB0aGF0IGFscmVhZHkgYW5zd2VyZWQgdGhpcyB3YXkgaXMgdW50b3VjaGVkCmFzc2VydC5vayhodG1sLmluZGV4T2YoJ2Z1bmN0aW9uIHBsUXVldWVOZXh0MjAyKHBsKSB7IGlmICghcGwuaXRlbXMubGVuZ3RoKSB7IHBsU2F5KFQoIk5vIHZpZGVvcyBpbiB0aGlzIHBsYXlsaXN0IHlldC4iKSk7IHJldHVybjsgfScpID4gMCwKICAncXVldWVpbmcgYW4gZW1wdHkgcGxheWxpc3Qgc3RpbGwgYW5zd2VycyB0aGUgc2FtZSB3YXknKTsKCmNvbnNvbGUubG9nKCdQQVNTIGFuIGVtcHR5IHBsYXlsaXN0IGlzIHRvbGQgaXQgaGFzIG5vIHZpZGVvcywgbm90IHRoYXQgaXQgaGFzIG9uZScpOwonJycgJSBOVU0KCgpkZWYgbWFpbigpOgogICAgb3BlbihHVUFSRCwgJ3cnLCBlbmNvZGluZz0ndXRmOCcpLndyaXRlKEdVQVJEX1NSQykKICAgIHByaW50KCdhcHBseTogd3JvdGUgJyArIEdVQVJEKQoKICAgIGh0bWwgPSBvcGVuKCdpbmRleC5odG1sJywgZW5jb2Rpbmc9J3V0ZjgnKS5yZWFkKCkKICAgIGJ1bmRsZXMgPSBbYyBmb3IgYyBpbiBzb3J0ZWQoZ2xvYi5nbG9iKCdhcHAtKi5qcycpKSBpZiBjIGluIGh0bWxdCiAgICBoaXQgPSBbbiBmb3IgbiBpbiBidW5kbGVzIGlmIG9wZW4obiwgZW5jb2Rpbmc9J3V0ZjgnKS5yZWFkKCkuY291bnQoT0xEKSA9PSAxXQogICAgcHJpbnQoJ2FwcGx5OiB0aGUgcmV2ZXJzZSBoYW5kbGVyIGlzIGluICcgKyBzdHIoaGl0KSkKICAgIGlmIGxlbihoaXQpICE9IDE6CiAgICAgICAgcHJpbnQoJ2FwcGx5OiBSRUZVU0VEIC0gZXhwZWN0ZWQgdGhlIHJldmVyc2UgaGFuZGxlciBpbiBleGFjdGx5IG9uZSBidW5kbGUnKQogICAgICAgIHJldHVybiAzCiAgICBiID0gb3BlbihoaXRbMF0sIGVuY29kaW5nPSd1dGY4JykucmVhZCgpCiAgICBvcGVuKGhpdFswXSwgJ3cnLCBlbmNvZGluZz0ndXRmOCcpLndyaXRlKGIucmVwbGFjZShPTEQsIE5FVykpCgogICAgcGF0aCA9IGhpdFswXQogICAgZGF0YSA9IG9wZW4ocGF0aCwgJ3JiJykucmVhZCgpCiAgICBudW0gPSBwYXRoLnNwbGl0KCcuJylbMF0uc3BsaXQoJy0nKVsxXQogICAgbmV3bmFtZSA9ICdhcHAtJyArIG51bSArICcuJyArIGhhc2hsaWIuc2hhMShkYXRhKS5oZXhkaWdlc3QoKVs6MTBdICsgJy5qcycKICAgIGlmIG5ld25hbWUgIT0gcGF0aDoKICAgICAgICBvcy5yZW5hbWUocGF0aCwgbmV3bmFtZSkKICAgICAgICBodG1sID0gb3BlbignaW5kZXguaHRtbCcsIGVuY29kaW5nPSd1dGY4JykucmVhZCgpCiAgICAgICAgaWYgcGF0aCBub3QgaW4gaHRtbDoKICAgICAgICAgICAgcHJpbnQoJ2FwcGx5OiBpbmRleC5odG1sIGRvZXMgbm90IG5hbWUgJyArIHBhdGgpCiAgICAgICAgICAgIHJldHVybiA1CiAgICAgICAgb3BlbignaW5kZXguaHRtbCcsICd3JywgZW5jb2Rpbmc9J3V0ZjgnKS53cml0ZShodG1sLnJlcGxhY2UocGF0aCwgbmV3bmFtZSkpCiAgICAgICAgcHJpbnQoJ2FwcGx5OiByZWxpbmtlZCAnICsgcGF0aCArICcgLT4gJyArIG5ld25hbWUpCiAgICBmb3IgY21kIGluIChbJ3NoJywgJ3NjcmlwdHMvY2hlY2stYnVuZGxlcy5zaCcsICctLXdyaXRlJ10sIFsnc2gnLCAnc2NyaXB0cy9jaGVjay1idW5kbGVzLnNoJ10pOgogICAgICAgIHAgPSBzdWJwcm9jZXNzLnJ1bihjbWQsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSkKICAgICAgICBpZiBwLnJldHVybmNvZGUgIT0gMDoKICAgICAgICAgICAgcHJpbnQoJ2FwcGx5OiAnICsgJyAnLmpvaW4oY21kKSArICcgZmFpbGVkOiAnICsgKHAuc3Rkb3V0ICsgcC5zdGRlcnIpLnN0cmlwKCkpCiAgICAgICAgICAgIHJldHVybiA2CiAgICBwcmludCgnYXBwbHk6IGFuIGVtcHR5IHBsYXlsaXN0IGFuc3dlcnMgaW5zdGVhZCBvZiBjb3VudGluZyB0byB0d28nKQogICAgcmV0dXJuIDAKCgppZiBfX25hbWVfXyA9PSAnX19tYWluX18nOgogICAgc3lzLmV4aXQobWFpbigpKQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/round-14230-reverse-empty-apply.py') or '.', exist_ok=True)
io.open('scripts/round-14230-reverse-empty-apply.py', 'w', encoding='utf-8', newline='\n').write(F3)
F4 = base64.b64decode(r'''YXBwLTEuOWRmYjg5YjUzNi5qcyA5ZGZiODliNTM2CmFwcC0yLjY3MWM2ZWY4MTIuanMgNjcxYzZlZjgxMgphcHAtMy5mZTM3MDhkYzU4LmpzIGZlMzcwOGRjNTgKYXBwLTQuMWY4OGJiNWMxOS5qcyAxZjg4YmI1YzE5CmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F4)
REMOVED = r"""
<script src="app-1.c454d09a19.js"></script>
app-1.c454d09a19.js c454d09a19
| [w11.md](lane-notes/w11.md) | 201 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
BASEFILE_9 = "rounds/NUMBERS.md d884f94ad6efcaed7fdf3b3841154f98947fc44f3b6703fb6d98f1908e2c6131"
