# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html a4815c35d19417faebef77bda910d1099b052c9d58a9c80262a2668d70609c5f d52c70305fa6031ab1ffa53cba202dd362e8aa6e528b10f59e855f7c62dc4f82"
HUNKS_0 = "index.html 6 4274"
WHOLEFILE_1 = "app-1.dab0296754.js absent 34e47d75d48ab97dfcdeb58056968cd51b3458a5938f89818a281bda80e9538d"
WHOLEFILE_2 = "scripts/bundles.manifest c41b8027e08110be2f40d73db3fce28ac85c74238b965c82d90ce9a8f060011c 0b1992e3777a0b13b8fd0cfcf506a63f9105ebdc7395d6088cc895bd7767a15d"
WHOLEFILE_3 = "docs/lane-notes.md 3003c209bdddb0ba375da4442ada880a52bfb744e85a06b7c9d6b651d3a30ddf 4f73559e206098d36229af312ee1e1992e8d97e08b8667a56c05c9ae7b5195dd"
HUNKS_3 = "docs/lane-notes.md 1 2080"
BASEFILE_4 = "docs/lane-notes/w11.md bea6180177e187450d953ad5066b802fa7d25c93cbe7ed2a220ffa5145085836"
HUNKS_4 = "docs/lane-notes/w11.md 1 3702"
WHOLEFILE_5 = "scripts/round-13952-sharecopy-apply.py absent 75ca7349ab0b8d3d1fa8018b7e0897e7c5a80be0466cd990f88b93826e111f11"
WHOLEFILE_6 = "scripts/round-13952-sharecopy-prep.sh absent fc416052c59f378e79210c95af4fdd6426e95037d7e08e92d634507e932f5d75"
WHOLEFILE_7 = "tests/round13952-sharecopy-translates.test.cjs absent e577207897d6c896c3f67e99c2a51624afa0947cec70de7ce8e7d3d30d11ba1f"
WHOLEFILE_8 = "app-1.52092c1dd5.js 276323cb87cb61717a3379b57289b47d5474610af505971c0964354ce91b4aa0 absent"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index 241e1e76..38e5f9d8 100644
--- a/index.html
+++ b/index.html
@@ -5190,7 +5190,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.52092c1dd5.js"></script>
+<script src="app-1.dab0296754.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
@@ -8964,7 +8964,7 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
         copyText(url, function (ok) {
           if (ok) toast(T("Link copied"));
           if (plMsg) plMsg.textContent = ok
-            ? T("Share link copied for") + " \"" + pl.name + "\". " + T("Anyone who opens it can add this playlist.")
+            ? T("Share link copied for {name}.").replace("{name}", "\"" + pl.name + "\"") + " " + T("Anyone who opens it can add this playlist.")
             : T("Could not copy. The link is shown - copy it yourself.");
           if (!ok) vpAsk(T("Copy this link"), url, { readonly: true, okLabel: T("Done") });
         });
@@ -9043,7 +9043,7 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
   function cleanUrl() { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
   try {
     var added = sessionStorage.getItem("vp-plshare-added");
-    if (added) { sessionStorage.removeItem("vp-plshare-added"); if (plMsg) plMsg.textContent = T("Added the shared playlist") + " \"" + added + "\"."; }
+    if (added) { sessionStorage.removeItem("vp-plshare-added"); if (plMsg) plMsg.textContent = T("Added the shared playlist {name}.").replace("{name}", "\"" + added + "\""); }
   } catch (e) {}
 
   var raw = null;
@@ -9143,7 +9143,7 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
     copyText(url, function (ok) {
       if (ok) {
         if (window.toast) window.toast(T("Queue link copied"));
-        if (msg) msg.textContent = T("Queue share link copied.") + " " + T("Anyone who opens it can add these") + " " + shown7399 + " " + (shown7399 === 1 ? T("video") : T("videos")) + "." + left7399;
+        if (msg) msg.textContent = T("Queue share link copied.") + " " + (shown7399 === 1 ? T("Anyone who opens it can add this one video.") : T("Anyone who opens it can add these {n} videos.").replace("{n}", shown7399)) + left7399;
       } else vpAsk(T("Copy this link"), url, { readonly: true, okLabel: T("Done") });
     });
   });
@@ -9272,7 +9272,7 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
     var url = encodeWl(items);
     copyText(url, function (ok) {
       if (ok) {
-        if (window.toast) window.toast(T("Watch later link copied") + " - " + T("Anyone who opens it can add these") + " " + shown7399 + " " + (shown7399 === 1 ? T("video") : T("videos")) + "." + left7399);
+        if (window.toast) window.toast(T("Watch later link copied") + " - " + (shown7399 === 1 ? T("Anyone who opens it can add this one video.") : T("Anyone who opens it can add these {n} videos.").replace("{n}", shown7399)) + left7399);
       } else if (window.vpAsk) window.vpAsk(T("Copy this link"), url, { readonly: true, okLabel: T("Done") });
     });
   });
@@ -9402,7 +9402,7 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
     var url = encodeFav(items);
     copyText(url, function (ok) {
       if (ok) {
-        if (window.toast) window.toast(T("Favourites link copied") + " - " + T("Anyone who opens it can add these") + " " + shown7399 + " " + (shown7399 === 1 ? T("video") : T("videos")) + "." + left7399);
+        if (window.toast) window.toast(T("Favourites link copied") + " - " + (shown7399 === 1 ? T("Anyone who opens it can add this one video.") : T("Anyone who opens it can add these {n} videos.").replace("{n}", shown7399)) + left7399);
       } else if (window.vpAsk) window.vpAsk(T("Copy this link"), url, { readonly: true, okLabel: T("Done") });
     });
   });
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index c2310d6c..dd11324a 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -31,7 +31,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w4.md](lane-notes/w4.md) | 51 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 159 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 110 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
-| [w11.md](lane-notes/w11.md) | 186 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
+| [w11.md](lane-notes/w11.md) | 187 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 142 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 101 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w11.md b/docs/lane-notes/w11.md
index bc1822a7..92fc3bb5 100644
--- a/docs/lane-notes/w11.md
+++ b/docs/lane-notes/w11.md
@@ -3359,3 +3359,35 @@ and not defects. The count comes from the file, not from a console that truncate
 
 Batching: oldest-first, about eight sites per round, one sentence family per round, and every round carries its Hindi and
 Gujarati wording. w6's 69 strings (48 repaint + 21 rows) are w6's and are not touched here.
+
+## Round 13952 (w11): the share-link sentences put the count and the name inside the sentence
+
+Four sentences were assembled outside a `T()` call from pieces that each translate. Every piece has a row, but the rows are
+complete clauses, so the value landed after the Hindi and Gujarati verb. The prefix test separates this family from the rows
+that are written as prefixes and are correct: these four are not prefixes.
+
+The proof, per site, is the string the old form produced and the string the new key produces:
+
+1. index.html:8967 `T("Share link copied for") + ' "' + pl.name + '".'`
+   old hi: "के लिए शेयर लिंक कॉपी हुआ "My list"." - the name lands after "के लिए", so the sentence reads backwards.
+   new key "Share link copied for {name}." hi "{name} के लिए शेयर लिंक कॉपी हुआ." -> ""My list" के लिए शेयर लिंक कॉपी हुआ."
+2. index.html:9046 `T("Added the shared playlist") + name`
+   old hi: "शेयर की गई प्लेलिस्ट जुड़ गई My list" - the name trails the clause.
+   new key "Added the shared playlist {name}." hi "शेयर की गई प्लेलिस्ट {name} जुड़ गई." -> "शेयर की गई प्लेलिस्ट My list जुड़ गई."
+3. index.html:9146 / 9275 / 9405 and the QR hint line in the bundle
+   `T("Anyone who opens it can add these") + " " + n + " " + T("videos") + "."`
+   old hi: "जो भी इसे खोलेगा वह ये जोड़ सकता है 3 वीडियो." - the count lands after the verb.
+   new keys "Anyone who opens it can add this one video." hi "जो भी इसे खोलेगा वह यह एक वीडियो जोड़ सकता है." and
+   "Anyone who opens it can add these {n} videos." hi "जो भी इसे खोलेगा वह ये {n} वीडियो जोड़ सकता है."
+
+Left alone, verified as prefixes and therefore correct. **Prefix rows are correct by design; a fragment row that ends
+with a separator expects the value after it**, in every language, so a site whose row is a prefix is not a defect and must
+not be rewritten. "Subtitles shifted by " (hi "सबटाइटल इतना आगे-पीछे: "), "Cues
+removed before the start:", "Dimmer set to " (hi "डिमर सेट: "), "The subtitle timing is already at its limit." with its
+bracketed value, the label-plus-unit sites (9065, 9180, 9306, 9436, 11767 - a translated unit word after the number is the
+same order in Hindi and Gujarati), and index.html:11652 T("at least") + streak + T("days watched in a row"), which
+assembles "कम से कम 5 दिन लगातार देखे" and reads correctly.
+
+Guard: tests/round13952-sharecopy-translates.test.cjs asserts the four new keys exist with their Hindi and Gujarati rows,
+that each row keeps its placeholder, that the old compositions are gone, and that the call sites use the new keys. Red on
+the base ("the new key is in the table: Share link copied for {name}."), green with the repair.
"""
F2 = base64.b64decode(r'''YXBwLTEuZGFiMDI5Njc1NC5qcyBkYWIwMjk2NzU0CmFwcC0yLjQyYjk0YzZiZDguanMgNDJiOTRjNmJkOAphcHAtMy5mNGQ3NjE3OWM0LmpzIGY0ZDc2MTc5YzQKYXBwLTQuYjM5NDNkMmUwZS5qcyBiMzk0M2QyZTBlCmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwojIFJvdW5kIDEzOTUyICh3MTEpOiB0aGUgc2hhcmUtbGluayBzZW50ZW5jZXMgcHV0IHRoZSBjb3VudCBhbmQgdGhlIG5hbWUgYWZ0ZXIgdGhlIEhpbmRpIHZlcmIuCmltcG9ydCBzeXMKCkVESVRTID0gWwogICAgKAogICAgICAgICcnJ1QoIlNoYXJlIGxpbmsgY29waWVkIGZvciIpICsgIiBcXCIiICsgcGwubmFtZSArICJcXCIuICIgKyBUKCJBbnlvbmUgd2hvIG9wZW5zIGl0IGNhbiBhZGQgdGhpcyBwbGF5bGlzdC4iKScnJywKICAgICAgICAnJydUKCJTaGFyZSBsaW5rIGNvcGllZCBmb3Ige25hbWV9LiIpLnJlcGxhY2UoIntuYW1lfSIsICJcXCIiICsgcGwubmFtZSArICJcXCIiKSArICIgIiArIFQoIkFueW9uZSB3aG8gb3BlbnMgaXQgY2FuIGFkZCB0aGlzIHBsYXlsaXN0LiIpJycnLAogICAgKSwKICAgICgKICAgICAgICAnJydUKCJBZGRlZCB0aGUgc2hhcmVkIHBsYXlsaXN0IikgKyAiIFxcIiIgKyBhZGRlZCArICJcXCIuIicnJywKICAgICAgICAnJydUKCJBZGRlZCB0aGUgc2hhcmVkIHBsYXlsaXN0IHtuYW1lfS4iKS5yZXBsYWNlKCJ7bmFtZX0iLCAiXFwiIiArIGFkZGVkICsgIlxcIiIpJycnLAogICAgKSwKICAgICgKICAgICAgICAnJydUKCJBbnlvbmUgd2hvIG9wZW5zIGl0IGNhbiBhZGQgdGhlc2UiKSArICIgIiArIHNob3duNzM5OSArICIgIiArIChzaG93bjczOTkgPT09IDEgPyBUKCJ2aWRlbyIpIDogVCgidmlkZW9zIikpICsgIi4iJycnLAogICAgICAgICcnJyhzaG93bjczOTkgPT09IDEgPyBUKCJBbnlvbmUgd2hvIG9wZW5zIGl0IGNhbiBhZGQgdGhpcyBvbmUgdmlkZW8uIikgOiBUKCJBbnlvbmUgd2hvIG9wZW5zIGl0IGNhbiBhZGQgdGhlc2Uge259IHZpZGVvcy4iKS5yZXBsYWNlKCJ7bn0iLCBzaG93bjczOTkpKScnJywKICAgICksCl0KCkFOQ0hPUiA9ICcnJyJTaGFyZSBsaW5rIGNvcGllZCBmb3IiOiBbIuCkleClhyDgpLLgpL/gpI8g4KS24KWH4KSv4KSwIOCksuCkv+CkguCklSDgpJXgpYngpKrgpYAg4KS54KWB4KSGIiwgIuCqruCqvuCqn+CrhyDgqrbgq4fgqrAg4Kqy4Kq/4KqC4KqVIOCqleCri+CqquCrgCDgqqXgqogiXScnJwoKUk9XUyA9IEFOQ0hPUiArICcnJywKICAgICJTaGFyZSBsaW5rIGNvcGllZCBmb3Ige25hbWV9LiI6IFsie25hbWV9IOCkleClhyDgpLLgpL/gpI8g4KS24KWH4KSv4KSwIOCksuCkv+CkguCklSDgpJXgpYngpKrgpYAg4KS54KWB4KSGLiIsICJ7bmFtZX0g4Kqu4Kq+4Kqf4KuHIOCqtuCrh+CqsCDgqrLgqr/gqoLgqpUg4KqV4KuL4Kqq4KuAIOCqpeCqiC4iXSwKICAgICJBZGRlZCB0aGUgc2hhcmVkIHBsYXlsaXN0IHtuYW1lfS4iOiBbIuCktuClh+Ckr+CksCDgpJXgpYAg4KSX4KSIIOCkquCljeCksuClh+CksuCkv+CkuOCljeCknyB7bmFtZX0g4KSc4KWB4KSh4KS8IOCkl+CkiC4iLCAi4Kq24KuH4KqwIOCqleCqsOCrh+CqsuCrgCDgqqrgq43gqrLgq4fgqrLgqr/gqrjgq43gqp8ge25hbWV9IOCqieCqruCrh+CqsOCqvuCqiC4iXSwKICAgICJBbnlvbmUgd2hvIG9wZW5zIGl0IGNhbiBhZGQgdGhpcyBvbmUgdmlkZW8uIjogWyLgpJzgpYsg4KSt4KWAIOCkh+CkuOClhyDgpJbgpYvgpLLgpYfgpJfgpL4g4KS14KS5IOCkr+CkuSDgpI/gpJUg4KS14KWA4KSh4KS/4KSv4KWLIOCknOCli+CkoeCkvCDgpLjgpJXgpKTgpL4g4KS54KWILiIsICLgqpzgq4cg4Kqq4KqjIOCqhiDgqpbgq4vgqrLgqrbgq4cg4Kqk4KuHIOCqhiDgqo/gqpUg4Kq14KuA4Kqh4Kq/4Kqv4KuLIOCqieCqruCrh+CqsOCrgCDgqrbgqpXgqrbgq4cuIl0sCiAgICAiQW55b25lIHdobyBvcGVucyBpdCBjYW4gYWRkIHRoZXNlIHtufSB2aWRlb3MuIjogWyLgpJzgpYsg4KSt4KWAIOCkh+CkuOClhyDgpJbgpYvgpLLgpYfgpJfgpL4g4KS14KS5IOCkr+ClhyB7bn0g4KS14KWA4KSh4KS/4KSv4KWLIOCknOCli+CkoeCkvCDgpLjgpJXgpKTgpL4g4KS54KWILiIsICLgqpzgq4cg4Kqq4KqjIOCqhiDgqpbgq4vgqrLgqrbgq4cg4Kqk4KuHIOCqhiB7bn0g4Kq14KuA4Kqh4Kq/4Kqv4KuLIOCqieCqruCrh+CqsOCrgCDgqrbgqpXgqrbgq4cuIl0nJycKCgpkZWYgbWFpbigpOgogICAgcGF0aCA9ICdpbmRleC5odG1sJwogICAgcyA9IG9wZW4ocGF0aCwgZW5jb2Rpbmc9J3V0ZjgnKS5yZWFkKCkKICAgIGlmICdTaGFyZSBsaW5rIGNvcGllZCBmb3Ige25hbWV9LicgaW4gczoKICAgICAgICBwcmludCgnYXBwbHk6IGFscmVhZHkgYXBwbGllZCcpCiAgICAgICAgcmV0dXJuIDAKICAgIGZvciBvbGQsIG5ldyBpbiBFRElUUzoKICAgICAgICBuID0gcy5jb3VudChvbGQpCiAgICAgICAgaWYgbiA8IDE6CiAgICAgICAgICAgIHByaW50KCdhcHBseTogYW5jaG9yIG5vdCBmb3VuZCAoJWQpOiAlcycgJSAobiwgb2xkWzo3MF0pKQogICAgICAgICAgICByZXR1cm4gMgogICAgICAgIHMgPSBzLnJlcGxhY2Uob2xkLCBuZXcpCiAgICBvcGVuKHBhdGgsICd3JywgZW5jb2Rpbmc9J3V0ZjgnKS53cml0ZShzKQogICAgIyB0aGUgcm93cyBsaXZlIGluIHRoZSBidW5kbGUgdGhlIHBhZ2UgbG9hZHMKICAgIGltcG9ydCBnbG9iLCBoYXNobGliLCBvcywgc3VicHJvY2VzcwogICAgaHRtbCA9IG9wZW4oJ2luZGV4Lmh0bWwnLCBlbmNvZGluZz0ndXRmOCcpLnJlYWQoKQogICAgYXBwMSA9IG5leHQoKGMgZm9yIGMgaW4gc29ydGVkKGdsb2IuZ2xvYignYXBwLTEuKi5qcycpKSBpZiBjIGluIGh0bWwpLCBOb25lKQogICAgaWYgbm90IGFwcDE6CiAgICAgICAgcHJpbnQoJ2FwcGx5OiBubyBhcHAtMSBidW5kbGUgaW4gdGhlIHRyZWUnKQogICAgICAgIHJldHVybiA0CiAgICBiID0gb3BlbihhcHAxLCBlbmNvZGluZz0ndXRmOCcpLnJlYWQoKQogICAgaWYgJ1NoYXJlIGxpbmsgY29waWVkIGZvciB7bmFtZX0uJyBpbiBiOgogICAgICAgIHByaW50KCdhcHBseTogcm93cyBhbHJlYWR5IGluIHRoZSBidW5kbGUnKQogICAgICAgIHJldHVybiAwCiAgICBpZiBiLmNvdW50KEFOQ0hPUikgIT0gMToKICAgICAgICBwcmludCgnYXBwbHk6IHRoZSByb3cgYW5jaG9yIGFwcGVhcnMgJWQgdGltZXMgaW4gJXMsIGV4cGVjdGVkIDEnICUgKGIuY291bnQoQU5DSE9SKSwgYXBwMSkpCiAgICAgICAgcmV0dXJuIDMKICAgIGIgPSBiLnJlcGxhY2UoQU5DSE9SLCBST1dTKQogICAgIyB0aGUgUVIgaGludCBsaW5lIGxpdmVzIGluIHRoZSBidW5kbGUsIG5vdCBpbiBpbmRleC5odG1sCiAgICBiX29sZCA9ICdUKCJBbnlvbmUgd2hvIG9wZW5zIGl0IGNhbiBhZGQgdGhlc2UiKSArICIgIiArIGl0ZW1zLmxlbmd0aCArICIgIiArIChpdGVtcy5sZW5ndGggPT09IDEgPyBUKCJ2aWRlbyIpIDogVCgidmlkZW9zIikpICsgIi4iJwogICAgYl9uZXcgPSAnKGl0ZW1zLmxlbmd0aCA9PT0gMSA/IFQoIkFueW9uZSB3aG8gb3BlbnMgaXQgY2FuIGFkZCB0aGlzIG9uZSB2aWRlby4iKSA6IFQoIkFueW9uZSB3aG8gb3BlbnMgaXQgY2FuIGFkZCB0aGVzZSB7bn0gdmlkZW9zLiIpLnJlcGxhY2UoIntufSIsIGl0ZW1zLmxlbmd0aCkpJwogICAgaWYgYi5jb3VudChiX29sZCkgIT0gMToKICAgICAgICBwcmludCgnYXBwbHk6IHRoZSBidW5kbGUgaGludCBhbmNob3IgYXBwZWFycyAlZCB0aW1lcywgZXhwZWN0ZWQgMScgJSBiLmNvdW50KGJfb2xkKSkKICAgICAgICByZXR1cm4gOAogICAgYiA9IGIucmVwbGFjZShiX29sZCwgYl9uZXcpCiAgICBvcGVuKGFwcDEsICd3JywgZW5jb2Rpbmc9J3V0ZjgnKS53cml0ZShiKQogICAgZGF0YSA9IG9wZW4oYXBwMSwgJ3JiJykucmVhZCgpCiAgICBuZXduYW1lID0gJ2FwcC0xLiVzLmpzJyAlIGhhc2hsaWIuc2hhMShkYXRhKS5oZXhkaWdlc3QoKVs6MTBdCiAgICBpZiBuZXduYW1lICE9IGFwcDE6CiAgICAgICAgb3MucmVuYW1lKGFwcDEsIG5ld25hbWUpCiAgICAgICAgaHRtbCA9IG9wZW4oJ2luZGV4Lmh0bWwnLCBlbmNvZGluZz0ndXRmOCcpLnJlYWQoKQogICAgICAgIGlmIGFwcDEgbm90IGluIGh0bWw6CiAgICAgICAgICAgIHByaW50KCdhcHBseTogaW5kZXguaHRtbCBkb2VzIG5vdCBuYW1lICVzJyAlIGFwcDEpCiAgICAgICAgICAgIHJldHVybiA1CiAgICAgICAgb3BlbignaW5kZXguaHRtbCcsICd3JywgZW5jb2Rpbmc9J3V0ZjgnKS53cml0ZShodG1sLnJlcGxhY2UoYXBwMSwgbmV3bmFtZSkpCiAgICAgICAgciA9IHN1YnByb2Nlc3MucnVuKFsnc2gnLCAnc2NyaXB0cy9jaGVjay1idW5kbGVzLnNoJywgJy0td3JpdGUnXSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQogICAgICAgIGlmIHIucmV0dXJuY29kZSAhPSAwOgogICAgICAgICAgICBwcmludCgnYXBwbHk6IG1hbmlmZXN0IHJld3JpdGUgZmFpbGVkOiAnICsgKHIuc3RkZXJyIG9yIHIuc3Rkb3V0KS5zdHJpcCgpKQogICAgICAgICAgICByZXR1cm4gNgogICAgICAgIHIgPSBzdWJwcm9jZXNzLnJ1bihbJ3NoJywgJ3NjcmlwdHMvY2hlY2stYnVuZGxlcy5zaCddLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUpCiAgICAgICAgaWYgci5yZXR1cm5jb2RlICE9IDA6CiAgICAgICAgICAgIHByaW50KCdhcHBseTogYnVuZGxlcyBkbyBub3QgY2hlY2sgb3V0OiAnICsgKHIuc3Rkb3V0ICsgci5zdGRlcnIpLnN0cmlwKCkpCiAgICAgICAgICAgIHJldHVybiA3CiAgICAgICAgcHJpbnQoJ2FwcGx5OiByZWxpbmtlZCAlcyAtPiAlcycgJSAoYXBwMSwgbmV3bmFtZSkpCiAgICBwcmludCgnYXBwbHk6IHRoZSBzaGFyZS1saW5rIHNlbnRlbmNlcyBjYXJyeSB0aGVpciBjb3VudCBhbmQgbmFtZSBpbnNpZGUgdGhlIHRyYW5zbGF0ZWQgc2VudGVuY2UnKQogICAgcmV0dXJuIDAKCgppZiBfX25hbWVfXyA9PSAnX19tYWluX18nOgogICAgc3lzLmV4aXQobWFpbigpKQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/round-13952-sharecopy-apply.py') or '.', exist_ok=True)
io.open('scripts/round-13952-sharecopy-apply.py', 'w', encoding='utf-8', newline='\n').write(F5)
F6 = base64.b64decode(r'''IyEvYmluL3NoCiMgUm91bmQgMTM5NTIgKHcxMSk6IHRoZSBzaGFyZS1saW5rIHNlbnRlbmNlcyBwdXQgdGhlIGNvdW50IGFuZCB0aGUgbmFtZSBpbnNpZGUgdGhlIHNlbnRlbmNlLgpzZXQgLWUKY2QgIiQoZGlybmFtZSAiJDAiKS8uLiIKZ2l0IGZldGNoIC0tcXVpZXQgb3JpZ2luICtyZWZzL2hlYWRzL21haW46cmVmcy9yZW1vdGVzL29yaWdpbi9tYWluCmlmICEgZ3JlcCAtcSAnXjEzOTUyJyByb3VuZHMvTlVNQkVSUy5tZCAyPi9kZXYvbnVsbDsgdGhlbgogIGdpdCByZXNldCAtLWhhcmQgLS1xdWlldCBvcmlnaW4vbWFpbgogIGZvciBmIGluIGFwcC0qLlswLTlhLWZdKi5qczsgZG8KICAgIFsgLWUgIiRmIiBdIHx8IGNvbnRpbnVlCiAgICBnaXQgbHMtZmlsZXMgLS1lcnJvci11bm1hdGNoICIkZiIgPi9kZXYvbnVsbCAyPiYxICYmIGNvbnRpbnVlCiAgICBybSAtZiAiJGYiCiAgZG9uZQpmaQpCQVNFPSQoZ2l0IHJldi1wYXJzZSBIRUFEKQpPTEQ9JChnaXQgc2hvdyBIRUFEOmluZGV4Lmh0bWwgfCBncmVwIC1vICdhcHAtMVwuWzAtOWEtZl0qXC5qcycgfCBoZWFkIC0xKQpweXRob24zIHNjcmlwdHMvcm91bmQtMTM5NTItc2hhcmVjb3B5LWFwcGx5LnB5IHx8IGV4aXQgJD8KTk9URT0iZG9jcy9sYW5lLW5vdGVzL3cxMS5tZCIKaWYgISBncmVwIC1xICJeIyMgUm91bmQgMTM5NTIiICIkTk9URSIgMj4vZGV2L251bGwgJiYgWyAtZiAvdG1wL24xMzk1Mi5tZCBdOyB0aGVuCiAgY2F0IC90bXAvbjEzOTUyLm1kID4+ICIkTk9URSIKZmkKQ09VTlQ9JChncmVwIC1jICdeIyMgJyAiJE5PVEUiKQpweXRob24zIC0gIiRDT1VOVCIgPDwnUFlJRFgnCmltcG9ydCByZSwgc3lzCmNvdW50ID0gc3lzLmFyZ3ZbMV0KcCA9ICdkb2NzL2xhbmUtbm90ZXMubWQnCnQgPSBvcGVuKHAsIGVuY29kaW5nPSd1dGYtOCcpLnJlYWQoKQpuZXcsIG4gPSByZS5zdWJuKHInKFx8IFxbdzExXC5tZFxdXChsYW5lLW5vdGVzL3cxMVwubWRcKSBcfCApXGQrKCBcfCknLCBsYW1iZGEgbTogbS5ncm91cCgxKSArIGNvdW50ICsgbS5ncm91cCgyKSwgdCwgY291bnQ9MSkKaWYgbiAhPSAxOgogICAgcmFpc2UgU3lzdGVtRXhpdCgncHJlcDogZG9jcy9sYW5lLW5vdGVzLm1kIGhhcyBubyByb3cgZm9yIHcxMS5tZCB0byBjb3VudCcpCm9wZW4ocCwgJ3cnLCBlbmNvZGluZz0ndXRmLTgnKS53cml0ZShuZXcpClBZSURYCk5FVz0kKGdyZXAgLW8gJ2FwcC0xXC5bMC05YS1mXSpcLmpzJyBpbmRleC5odG1sIHwgaGVhZCAtMSkKcHl0aG9uMyBzY3JpcHRzL21rcGF0Y2gucHkgc2NyaXB0cy9wYXRjaC0xMzk1Mi5weSAiJEJBU0UiIGluZGV4Lmh0bWwgIiRORVciIHNjcmlwdHMvYnVuZGxlcy5tYW5pZmVzdCBkb2NzL2xhbmUtbm90ZXMubWQgZG9jcy9sYW5lLW5vdGVzL3cxMS5tZCBzY3JpcHRzL3JvdW5kLTEzOTUyLXNoYXJlY29weS1hcHBseS5weSBzY3JpcHRzL3JvdW5kLTEzOTUyLXNoYXJlY29weS1wcmVwLnNoIHRlc3RzL3JvdW5kMTM5NTItc2hhcmVjb3B5LXRyYW5zbGF0ZXMudGVzdC5janMgIiRPTEQiID4vZGV2L251bGwKcHJpbnRmICdCQVNFRklMRV85ID0gInJvdW5kcy9OVU1CRVJTLm1kICVzIlxuJyAiJChnaXQgc2hvdyBIRUFEOnJvdW5kcy9OVU1CRVJTLm1kIHwgc2hhMjU2c3VtIHwgY3V0IC1kJyAnIC1mMSkiID4+IHNjcmlwdHMvcGF0Y2gtMTM5NTIucHkKZWNobyAiYmFzZSAkQkFTRSIKZWNobyAicGF0Y2ggc2NyaXB0cy9wYXRjaC0xMzk1Mi5weSIKZWNobyAiZmlsZXMgaW5kZXguaHRtbCAkTkVXIHNjcmlwdHMvYnVuZGxlcy5tYW5pZmVzdCBkb2NzL2xhbmUtbm90ZXMubWQgZG9jcy9sYW5lLW5vdGVzL3cxMS5tZCBzY3JpcHRzL3JvdW5kLTEzOTUyLXNoYXJlY29weS1hcHBseS5weSBzY3JpcHRzL3JvdW5kLTEzOTUyLXNoYXJlY29weS1wcmVwLnNoIHRlc3RzL3JvdW5kMTM5NTItc2hhcmVjb3B5LXRyYW5zbGF0ZXMudGVzdC5janMgc2NyaXB0cy9wYXRjaC0xMzk1Mi5weSIK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/round-13952-sharecopy-prep.sh') or '.', exist_ok=True)
io.open('scripts/round-13952-sharecopy-prep.sh', 'w', encoding='utf-8', newline='\n').write(F6)
F7 = base64.b64decode(r'''LyogUm91bmQgMTM5NTIgKHcxMSk6IHRoZSBzaGFyZS1saW5rIHNlbnRlbmNlcyBwdXQgdGhlIGNvdW50IGFuZCB0aGUgbmFtZSBpbnNpZGUgdGhlIHNlbnRlbmNlLgogICBPbGQgZm9ybSwgbWVhc3VyZWQ6IFQoIlNoYXJlIGxpbmsgY29waWVkIGZvciIpICsgJyAiJyArIG5hbWUgKyAnIi4nIHJlYWRzICLgpJXgpYcg4KSy4KS/4KSPIOCktuClh+Ckr+CksCDgpLLgpL/gpILgpJUg4KSV4KWJ4KSq4KWAIOCkueClgeCkhiAiTXkgbGlzdCIuIgogICBpbiBIaW5kaSAtIHRoZSBuYW1lIGxhbmRzIGFmdGVyICLgpJXgpYcg4KSy4KS/4KSPIiwgc28gdGhlIHNlbnRlbmNlIHJlYWRzIGJhY2t3YXJkcy4gVGhlIHNhbWUgc2hhcGUgcHV0IHRoZSBjb3VudCBhZnRlciB0aGUKICAgdmVyYjogVCgiQW55b25lIHdobyBvcGVucyBpdCBjYW4gYWRkIHRoZXNlIikgKyAiICIgKyBuICsgIiAiICsgVCgidmlkZW9zIikgKyAiLiIgcmVhZHMKICAgIuCknOCliyDgpK3gpYAg4KSH4KS44KWHIOCkluCli+CksuClh+Ckl+CkviDgpLXgpLkg4KSv4KWHIOCknOCli+CkoeCkvCDgpLjgpJXgpKTgpL4g4KS54KWIIDMg4KS14KWA4KSh4KS/4KSv4KWLLiIgQSByb3cgd3JpdHRlbiBhcyBhIFBSRUZJWCBpcyBmaW5lICh0aGUgdmFsdWUgZm9sbG93cyB0aGUgc2VwYXJhdG9yKTsKICAgdGhlc2Ugcm93cyBhcmUgY29tcGxldGUgY2xhdXNlcywgc28gdGhlIHZhbHVlIGhhcyB0byBnbyBpbnNpZGUgdGhlIGtleSBhcyBhIHBsYWNlaG9sZGVyLiAqLwpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKCmNvbnN0IHNyYyA9IHJlcXVpcmUoJy4vcGFnZS1zb3VyY2UuY2pzJykoKTsKCmNvbnN0IEtFWVMgPSBbCiAgeyBrZXk6ICdTaGFyZSBsaW5rIGNvcGllZCBmb3Ige25hbWV9LicsIHBoOiAne25hbWV9JywgaGk6ICd7bmFtZX0g4KSV4KWHIOCksuCkv+CkjyDgpLbgpYfgpK/gpLAg4KSy4KS/4KSC4KSVIOCkleClieCkquClgCDgpLngpYHgpIYuJywgZ3U6ICd7bmFtZX0g4Kqu4Kq+4Kqf4KuHIOCqtuCrh+CqsCDgqrLgqr/gqoLgqpUg4KqV4KuL4Kqq4KuAIOCqpeCqiC4nIH0sCiAgeyBrZXk6ICdBZGRlZCB0aGUgc2hhcmVkIHBsYXlsaXN0IHtuYW1lfS4nLCBwaDogJ3tuYW1lfScsIGhpOiAn4KS24KWH4KSv4KSwIOCkleClgCDgpJfgpIgg4KSq4KWN4KSy4KWH4KSy4KS/4KS44KWN4KSfIHtuYW1lfSDgpJzgpYHgpKHgpLwg4KSX4KSILicsIGd1OiAn4Kq24KuH4KqwIOCqleCqsOCrh+CqsuCrgCDgqqrgq43gqrLgq4fgqrLgqr/gqrjgq43gqp8ge25hbWV9IOCqieCqruCrh+CqsOCqvuCqiC4nIH0sCiAgeyBrZXk6ICdBbnlvbmUgd2hvIG9wZW5zIGl0IGNhbiBhZGQgdGhpcyBvbmUgdmlkZW8uJywgcGg6IG51bGwsIGhpOiAn4KSc4KWLIOCkreClgCDgpIfgpLjgpYcg4KSW4KWL4KSy4KWH4KSX4KS+IOCkteCkuSDgpK/gpLkg4KSP4KSVIOCkteClgOCkoeCkv+Ckr+CliyDgpJzgpYvgpKHgpLwg4KS44KSV4KSk4KS+IOCkueCliC4nLCBndTogJ+CqnOCrhyDgqqrgqqMg4KqGIOCqluCri+CqsuCqtuCrhyDgqqTgq4cg4KqGIOCqj+CqlSDgqrXgq4DgqqHgqr/gqq/gq4sg4KqJ4Kqu4KuH4Kqw4KuAIOCqtuCqleCqtuCrhy4nIH0sCiAgeyBrZXk6ICdBbnlvbmUgd2hvIG9wZW5zIGl0IGNhbiBhZGQgdGhlc2Uge259IHZpZGVvcy4nLCBwaDogJ3tufScsIGhpOiAn4KSc4KWLIOCkreClgCDgpIfgpLjgpYcg4KSW4KWL4KSy4KWH4KSX4KS+IOCkteCkuSDgpK/gpYcge259IOCkteClgOCkoeCkv+Ckr+CliyDgpJzgpYvgpKHgpLwg4KS44KSV4KSk4KS+IOCkueCliC4nLCBndTogJ+CqnOCrhyDgqqrgqqMg4KqGIOCqluCri+CqsuCqtuCrhyDgqqTgq4cg4KqGIHtufSDgqrXgq4DgqqHgqr/gqq/gq4sg4KqJ4Kqu4KuH4Kqw4KuAIOCqtuCqleCqtuCrhy4nIH0sCl07Cgpmb3IgKGNvbnN0IGsgb2YgS0VZUykgewogIGNvbnN0IGkgPSBzcmMuaW5kZXhPZihKU09OLnN0cmluZ2lmeShrLmtleSkgKyAnOiBbJyk7CiAgYXNzZXJ0Lm9rKGkgPj0gMCwgJ3RoZSBuZXcga2V5IGlzIGluIHRoZSB0YWJsZTogJyArIGsua2V5KTsKICBjb25zdCBzZWcgPSBzcmMuc2xpY2UoaSwgaSArIDYwMCk7CiAgYXNzZXJ0Lm9rKHNlZy5pbmNsdWRlcyhrLmhpKSwgJ3RoZSBIaW5kaSByb3cgaXMgdGhlIHNlbnRlbmNlIHdpdGggdGhlIHZhbHVlIGluc2lkZSBpdDogJyArIGsua2V5ICsgJyAtPiAnICsgay5oaSk7CiAgYXNzZXJ0Lm9rKHNlZy5pbmNsdWRlcyhrLmd1KSwgJ3RoZSBHdWphcmF0aSByb3cgaXMgdGhlIHNlbnRlbmNlIHdpdGggdGhlIHZhbHVlIGluc2lkZSBpdDogJyArIGsua2V5ICsgJyAtPiAnICsgay5ndSk7CiAgaWYgKGsucGgpIGFzc2VydC5vayhzZWcuc2xpY2UoMCwgc2VnLmluZGV4T2YoJ10nKSkuaW5jbHVkZXMoay5waCksICd0aGUgcm93IGtlZXBzIHRoZSBwbGFjZWhvbGRlcjogJyArIGsua2V5KTsKfQoKLy8gdGhlIG9sZCBjb21wb3NpdGlvbiBtdXN0IG5vdCBjb21lIGJhY2sKY29uc3QgT0xEID0gWwogICdUKCJTaGFyZSBsaW5rIGNvcGllZCBmb3IiKSArJywKICAnVCgiQWRkZWQgdGhlIHNoYXJlZCBwbGF5bGlzdCIpICsnLAogICdUKCJBbnlvbmUgd2hvIG9wZW5zIGl0IGNhbiBhZGQgdGhlc2UiKSArJywKXTsKZm9yIChjb25zdCBvIG9mIE9MRCkgewogIGFzc2VydC5lcXVhbChzcmMuaW5kZXhPZihvKSwgLTEsICd0aGUgb2xkIGNvbXBvc2l0aW9uIGlzIGdvbmU6ICcgKyBvKTsKfQoKLy8gYW5kIHRoZSBjYWxsIHNpdGVzIHVzZSB0aGUgbmV3IGtleXMKYXNzZXJ0Lm9rKHNyYy5pbmNsdWRlcygnVCgiU2hhcmUgbGluayBjb3BpZWQgZm9yIHtuYW1lfS4iKS5yZXBsYWNlKCJ7bmFtZX0iJyksICd0aGUgc2hhcmUgbGluayBsaW5lIGJ1aWxkcyBpdHMgc2VudGVuY2UgZnJvbSB0aGUgcGxhY2Vob2xkZXIga2V5Jyk7CmFzc2VydC5vayhzcmMuaW5jbHVkZXMoJ1QoIkFkZGVkIHRoZSBzaGFyZWQgcGxheWxpc3Qge25hbWV9LiIpLnJlcGxhY2UoIntuYW1lfSInKSwgJ3RoZSBhZGRlZC1wbGF5bGlzdCBsaW5lIGJ1aWxkcyBpdHMgc2VudGVuY2UgZnJvbSB0aGUgcGxhY2Vob2xkZXIga2V5Jyk7CmFzc2VydC5vayhzcmMuaW5jbHVkZXMoJ1QoIkFueW9uZSB3aG8gb3BlbnMgaXQgY2FuIGFkZCB0aGVzZSB7bn0gdmlkZW9zLiIpLnJlcGxhY2UoIntufSInKSwgJ3RoZSBjb3VudCBsaW5lIGJ1aWxkcyBpdHMgc2VudGVuY2UgZnJvbSB0aGUgcGxhY2Vob2xkZXIga2V5Jyk7CmFzc2VydC5vayhzcmMuaW5jbHVkZXMoJ1QoIkFueW9uZSB3aG8gb3BlbnMgaXQgY2FuIGFkZCB0aGlzIG9uZSB2aWRlby4iKScpLCAndGhlIHNpbmd1bGFyIGxpbmUgaGFzIGl0cyBvd24gd2hvbGUgc2VudGVuY2UnKTsKCmNvbnNvbGUubG9nKCdyb3VuZDEzOTUyOiBmb3VyIHNlbnRlbmNlcyBjYXJyeSB0aGVpciB2YWx1ZSBpbnNpZGUgdGhlIHRyYW5zbGF0ZWQga2V5Jyk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13952-sharecopy-translates.test.cjs') or '.', exist_ok=True)
io.open('tests/round13952-sharecopy-translates.test.cjs', 'w', encoding='utf-8', newline='\n').write(F7)
REMOVED = r"""
            ? T("Share link copied for") + " \"" + pl.name + "\". " + T("Anyone who opens it can add this playlist.")
        if (msg) msg.textContent = T("Queue share link copied.") + " " + T("Anyone who opens it can add these") + " " + shown7399 + " " + (shown7399 === 1 ? T("video") : T("videos")) + "." + left7399;
        if (window.toast) window.toast(T("Favourites link copied") + " - " + T("Anyone who opens it can add these") + " " + shown7399 + " " + (shown7399 === 1 ? T("video") : T("videos")) + "." + left7399);
        if (window.toast) window.toast(T("Watch later link copied") + " - " + T("Anyone who opens it can add these") + " " + shown7399 + " " + (shown7399 === 1 ? T("video") : T("videos")) + "." + left7399);
    if (added) { sessionStorage.removeItem("vp-plshare-added"); if (plMsg) plMsg.textContent = T("Added the shared playlist") + " \"" + added + "\"."; }
<script src="app-1.52092c1dd5.js"></script>
app-1.52092c1dd5.js 52092c1dd5
| [w11.md](lane-notes/w11.md) | 186 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
BASEFILE_9 = "rounds/NUMBERS.md d713775260b6bbc73076395899716c0c285b696c8ea0f7431b4d0a8de11ef9f2"

BASEFILE_10 = "package.json efca6df224275e2dffb0eeccf1e6633b52897c67deae4a8af5471ef6edd89ac1"
WHOLEFILE_10 = "package.json efca6df224275e2dffb0eeccf1e6633b52897c67deae4a8af5471ef6edd89ac1 3beba1350e67f8aa73799455e5ed25e1c44bc6bc5eb1ef406e53bfe4cdde7997"

REMOVED_BY_LANDING = r"""
  "version": "71.7.0",
"""
