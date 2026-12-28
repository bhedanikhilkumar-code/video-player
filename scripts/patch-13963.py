# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html 3e17dd3884dec0bbbddd0b83e7feacc840d0bdeda8930c2f8648d63bde2cd24c 3b63387b8d2347306e0eedcf5c1a9a1b463b520ac68862e417a24ab3de5c80a3"
HUNKS_0 = "index.html 4 4275"
WHOLEFILE_1 = "app-1.3886445794.js absent 3536dc826f1e5b52c574078086eb781805d946e5fcbb136de1deb515c97d84c9"
WHOLEFILE_2 = "scripts/bundles.manifest 7616ae2f450e2ba9545fd24bf90f4e4e68ec0d44a0d2d25b8ff8e9e39addc67d babb5e2ad02f8e20debd7e5da44bd44f3bf709683335db013e8d711ed515d3f6"
WHOLEFILE_3 = "docs/lane-notes.md c13db53825dc4c6c64c044257d6fa882b81c0e1a5b4eb5e4432c6d4b53dbef29 3a445ffc081d5cdbfefeb43fb6d3a385d1b6f46135d001adc07c78ea86257a67"
HUNKS_3 = "docs/lane-notes.md 1 2080"
BASEFILE_4 = "docs/lane-notes/w11.md 493242918287754bcba745c2e80d759da4fe9b25914c001d2fd54dcb5949b2cb"
HUNKS_4 = "docs/lane-notes/w11.md 1 2548"
WHOLEFILE_5 = "scripts/round-13963-shareadded-apply.py absent c12b59a787e28df438d6afa7bb6624c19ab8fcbf5cd9c06f75e4787c5185d11e"
WHOLEFILE_6 = "scripts/round-13963-shareadded-prep.sh absent 3dc14bb84db31b85db47f226c0b815a63cd0faf5bd689879d5a94f9110b9df21"
WHOLEFILE_7 = "tests/round13963-shareadded-translates.test.cjs absent a08fb9615d8e4768cfa4a2d4b552e291d9a5bad6f9d82f85b1e4227291de3661"
WHOLEFILE_8 = "app-1.d9fa188ed2.js bf443dcc491f8658ae40a6cf7ba97a801a9abbb7c6fc35504f0109c4bd29493e absent"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index fb9f6524..7048a8aa 100644
--- a/index.html
+++ b/index.html
@@ -5190,7 +5190,7 @@ var qrcode=function(){function i(t,r){function a(t,r){g=function(t){for(var r=ne
    own label width, as the backup row does since round 3367. */
 #rampCard .chip { flex: 0 1 auto; }
 </style>
-<script src="app-1.d9fa188ed2.js"></script>
+<script src="app-1.3886445794.js"></script>
 <script id="round8322-attr-guard">
 /* Round 8322 (worker 4): the page's remaining idle churn is dozens of paint functions writing ARIA state onto
    controls that are hidden inside collapsed sections - every one of them setting the attribute unconditionally, on a
@@ -9198,7 +9198,7 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
       // already taken and skipped the reload. Its own try cannot fail the save.
         // Round 7398: the videos past the 50-video cap vanished from a shared queue link while the note said
         // "Added N videos" as if every one had landed. The ones that did not fit are named now.
-      try { sessionStorage.setItem("vp-qshare-added", (n === 0 ? T("Nothing new to add: those videos are already in your queue.") : T("Added") + " " + n + " " + (n === 1 ? T("video") : T("videos")) + " " + T("from the shared link.")) + (full7398 ? " " + T("{n} not added: the queue is full at " + QUEUE_CAP + " videos.").replace("{n}", full7398) : "")); } catch (e2) {}
+      try { sessionStorage.setItem("vp-qshare-added", (n === 0 ? T("Nothing new to add: those videos are already in your queue.") : (n === 1 ? T("Added one video from the shared link.") : T("Added {n} videos from the shared link.").replace("{n}", n))) + (full7398 ? " " + T("{n} not added: the queue is full at " + QUEUE_CAP + " videos.").replace("{n}", full7398) : "")); } catch (e2) {}
       location.replace(location.pathname);
     }
     add.addEventListener("click", function () { take(false); });
@@ -9322,7 +9322,7 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
       // Round 13914 (w3-storage): the marker that says what came back had its own failure reported as this
       // save's, so a browser that refuses sessionStorage said "Could not save" over rows the store had
       // already taken and skipped the reload. Its own try cannot fail the save.
-      try { sessionStorage.setItem("vp-wlshare-added", (n === 0 ? T("Nothing new to add: those videos are already in your Watch later.") : T("Added") + " " + n + " " + (n === 1 ? T("video") : T("videos")) + " " + T("from the shared link.")) + (full ? " " + T("{n} not added: Watch later is full at " + LATER_CAP + " videos.").replace("{n}", full) : "")); } catch (e2) {}
+      try { sessionStorage.setItem("vp-wlshare-added", (n === 0 ? T("Nothing new to add: those videos are already in your Watch later.") : (n === 1 ? T("Added one video from the shared link.") : T("Added {n} videos from the shared link.").replace("{n}", n))) + (full ? " " + T("{n} not added: Watch later is full at " + LATER_CAP + " videos.").replace("{n}", full) : "")); } catch (e2) {}
       location.replace(location.pathname);
     }
     add.addEventListener("click", function () { take(false); });
@@ -9451,7 +9451,7 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
       // Round 13914 (w3-storage): the marker that says what came back had its own failure reported as this
       // save's, so a browser that refuses sessionStorage said "Could not save" over rows the store had
       // already taken and skipped the reload. Its own try cannot fail the save.
-      try { sessionStorage.setItem("vp-favshare-added", (n === 0 ? T("Nothing new to add: those videos are already in your favourites.") : T("Added") + " " + n + " " + (n === 1 ? T("video") : T("videos")) + " " + T("from the shared link."))); } catch (e2) {}
+      try { sessionStorage.setItem("vp-favshare-added", (n === 0 ? T("Nothing new to add: those videos are already in your favourites.") : (n === 1 ? T("Added one video from the shared link.") : T("Added {n} videos from the shared link.").replace("{n}", n)))); } catch (e2) {}
       location.replace(location.pathname);
     }
     add.addEventListener("click", function () { take(false); });
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 1d060648..3c793a42 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -31,7 +31,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w4.md](lane-notes/w4.md) | 51 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
 | [w17.md](lane-notes/w17.md) | 160 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 110 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
-| [w11.md](lane-notes/w11.md) | 188 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
+| [w11.md](lane-notes/w11.md) | 189 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 142 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
 | [w14.md](lane-notes/w14.md) | 119 | Offline and update: the service worker, the cache, the update prompt, what a person sees with no network, and the round that found the update check claiming the latest version with the network down. |
 | [w15.md](lane-notes/w15.md) | 101 | Performance and long sessions: big stores, 200+ rows, scroll and render cost, memory over an hour of use, and the clear that a no-op guard turned into nothing. |
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w11.md b/docs/lane-notes/w11.md
index 83d11679..5941c70c 100644
--- a/docs/lane-notes/w11.md
+++ b/docs/lane-notes/w11.md
@@ -3403,3 +3403,24 @@ anchor that ends at the closing `]` of an existing row keeps its own comma, so t
 round carries is already published as v71.7": another lane had published that version between the prep and the merge. The
 refusal is safe - nothing was pushed or merged - and re-running the launcher against the new tip re-derives the version from
 the tree it lands on. It landed as v71.8 on the second run, with no change to the round's content.
+
+## Round 13963 (w11): the share-added sentence puts the count inside the sentence
+
+The share-added line was assembled from four pieces that each translate:
+`T("Added") + " " + n + " " + (n === 1 ? T("video") : T("videos")) + " " + T("from the shared link.")`. Their rows are
+separate words inside one clause, not prefixes, so the assembled Hindi read "जोड़ा गया 3 वीडियो शेयर लिंक से." - the count
+and the verb in English order, where Hindi wants "शेयर लिंक से 3 वीडियो जोड़े गए."
+
+Two keys replace it, one per number, and both carry their Hindi and Gujarati rows:
+- "Added one video from the shared link." hi "शेयर लिंक से एक वीडियो जोड़ा गया.", gu "શેર લિંકથી એક વીડિયો ઉમેરાયો."
+- "Added {n} videos from the shared link." hi "शेयर लिंक से {n} वीडियो जोड़े गए.", gu "શેર લિંકથી {n} વિડિયો ઉમેરાયા."
+The call site becomes `(n === 1 ? T("Added one video from the shared link.") : T("Added {n} videos from the shared link.").replace("{n}", n))`.
+Three sites carried the old shape - the queue share and the Watch later share both write this marker, and one more copy sat
+in the same file.
+
+Left alone again, with the reason: the bracketed values after a complete sentence ("The subtitle timing is already at its
+limit." + " (n)" and "This file already carries the timing saved in it, so the shift is at zero." + " (n)") read correctly -
+a parenthetical is language-neutral - and the label-plus-unit sites are labels.
+
+Guard: tests/round13963-shareadded-translates.test.cjs - both new keys exist with their hi/gu rows and the placeholder, the
+old composition is gone, the call site uses the new keys. Red on the base, green with the repair.
"""
F2 = base64.b64decode(r'''YXBwLTEuMzg4NjQ0NTc5NC5qcyAzODg2NDQ1Nzk0CmFwcC0yLjNkNmY4OWIzZTUuanMgM2Q2Zjg5YjNlNQphcHAtMy5mNGQ3NjE3OWM0LmpzIGY0ZDc2MTc5YzQKYXBwLTQuYjM5NDNkMmUwZS5qcyBiMzk0M2QyZTBlCmFwcC01LjQyMTExNDQ5YWUuanMgNDIxMTE0NDlhZQo=''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/bundles.manifest') or '.', exist_ok=True)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(F2)
F5 = base64.b64decode(r'''IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwojIFJvdW5kIDEzOTYzICh3MTEpOiB0aGUgc2hhcmUtYWRkZWQgc2VudGVuY2UgcHV0cyB0aGUgY291bnQgYmVmb3JlIHRoZSBIaW5kaSB2ZXJiLgppbXBvcnQgZ2xvYiwgaGFzaGxpYiwgb3MsIHN1YnByb2Nlc3MsIHN5cwoKT0xEX1EgPSAnJydUKCJBZGRlZCIpICsgIiAiICsgbiArICIgIiArIChuID09PSAxID8gVCgidmlkZW8iKSA6IFQoInZpZGVvcyIpKSArICIgIiArIFQoImZyb20gdGhlIHNoYXJlZCBsaW5rLiIpJycnCk5FV19RID0gJycnKG4gPT09IDEgPyBUKCJBZGRlZCBvbmUgdmlkZW8gZnJvbSB0aGUgc2hhcmVkIGxpbmsuIikgOiBUKCJBZGRlZCB7bn0gdmlkZW9zIGZyb20gdGhlIHNoYXJlZCBsaW5rLiIpLnJlcGxhY2UoIntufSIsIG4pKScnJwoKQU5DSE9SID0gJycnImZyb20gdGhlIHNoYXJlZCBsaW5rLiI6IFsi4KS24KWH4KSv4KSwIOCksuCkv+CkguCklSDgpLjgpYcuIiwgIuCqtuCrh+CqsCDgqrLgqr/gqoLgqpXgqqXgq4AuIl0nJycKUk9XUyA9IEFOQ0hPUiArICcnJywKICAgICJBZGRlZCBvbmUgdmlkZW8gZnJvbSB0aGUgc2hhcmVkIGxpbmsuIjogWyLgpLbgpYfgpK/gpLAg4KSy4KS/4KSC4KSVIOCkuOClhyDgpI/gpJUg4KS14KWA4KSh4KS/4KSv4KWLIOCknOCli+CkoeCkvOCkviDgpJfgpK/gpL4uIiwgIuCqtuCrh+CqsCDgqrLgqr/gqoLgqpXgqqXgq4Ag4KqP4KqVIOCqteCrgOCqoeCqv+Cqr+CriyDgqongqq7gq4fgqrDgqr7gqq/gq4suIl0sCiAgICAiQWRkZWQge259IHZpZGVvcyBmcm9tIHRoZSBzaGFyZWQgbGluay4iOiBbIuCktuClh+Ckr+CksCDgpLLgpL/gpILgpJUg4KS44KWHIHtufSDgpLXgpYDgpKHgpL/gpK/gpYsg4KSc4KWL4KSh4KS84KWHIOCkl+Ckjy4iLCAi4Kq24KuH4KqwIOCqsuCqv+CqguCqleCqpeCrgCB7bn0g4Kq14KuA4Kqh4Kq/4Kqv4KuLIOCqieCqruCrh+CqsOCqvuCqr+Cqvi4iXScnJwoKCmRlZiBtYWluKCk6CiAgICBzID0gb3BlbignaW5kZXguaHRtbCcsIGVuY29kaW5nPSd1dGY4JykucmVhZCgpCiAgICBpZiAnQWRkZWQge259IHZpZGVvcyBmcm9tIHRoZSBzaGFyZWQgbGluay4nIGluIHM6CiAgICAgICAgcHJpbnQoJ2FwcGx5OiBhbHJlYWR5IGFwcGxpZWQnKQogICAgICAgIHJldHVybiAwCiAgICBuID0gcy5jb3VudChPTERfUSkKICAgIGlmIG4gPCAxOgogICAgICAgIHByaW50KCdhcHBseTogdGhlIHNoYXJlLWFkZGVkIGFuY2hvciB3YXMgbm90IGZvdW5kJykKICAgICAgICByZXR1cm4gMgogICAgcyA9IHMucmVwbGFjZShPTERfUSwgTkVXX1EpCiAgICBvcGVuKCdpbmRleC5odG1sJywgJ3cnLCBlbmNvZGluZz0ndXRmOCcpLndyaXRlKHMpCiAgICBodG1sID0gb3BlbignaW5kZXguaHRtbCcsIGVuY29kaW5nPSd1dGY4JykucmVhZCgpCiAgICBhcHAxID0gbmV4dCgoYyBmb3IgYyBpbiBzb3J0ZWQoZ2xvYi5nbG9iKCdhcHAtMS4qLmpzJykpIGlmIGMgaW4gaHRtbCksIE5vbmUpCiAgICBpZiBub3QgYXBwMToKICAgICAgICBwcmludCgnYXBwbHk6IG5vIGFwcC0xIGJ1bmRsZSBpbiB0aGUgdHJlZScpCiAgICAgICAgcmV0dXJuIDQKICAgIGIgPSBvcGVuKGFwcDEsIGVuY29kaW5nPSd1dGY4JykucmVhZCgpCiAgICBpZiBiLmNvdW50KEFOQ0hPUikgIT0gMToKICAgICAgICBwcmludCgnYXBwbHk6IHRoZSByb3cgYW5jaG9yIGFwcGVhcnMgJWQgdGltZXMgaW4gJXMsIGV4cGVjdGVkIDEnICUgKGIuY291bnQoQU5DSE9SKSwgYXBwMSkpCiAgICAgICAgcmV0dXJuIDMKICAgIGIgPSBiLnJlcGxhY2UoQU5DSE9SLCBST1dTKQogICAgb3BlbihhcHAxLCAndycsIGVuY29kaW5nPSd1dGY4Jykud3JpdGUoYikKICAgIGRhdGEgPSBvcGVuKGFwcDEsICdyYicpLnJlYWQoKQogICAgbmV3bmFtZSA9ICdhcHAtMS4lcy5qcycgJSBoYXNobGliLnNoYTEoZGF0YSkuaGV4ZGlnZXN0KClbOjEwXQogICAgaWYgbmV3bmFtZSAhPSBhcHAxOgogICAgICAgIG9zLnJlbmFtZShhcHAxLCBuZXduYW1lKQogICAgICAgIGh0bWwgPSBvcGVuKCdpbmRleC5odG1sJywgZW5jb2Rpbmc9J3V0ZjgnKS5yZWFkKCkKICAgICAgICBpZiBhcHAxIG5vdCBpbiBodG1sOgogICAgICAgICAgICBwcmludCgnYXBwbHk6IGluZGV4Lmh0bWwgZG9lcyBub3QgbmFtZSAlcycgJSBhcHAxKQogICAgICAgICAgICByZXR1cm4gNQogICAgICAgIG9wZW4oJ2luZGV4Lmh0bWwnLCAndycsIGVuY29kaW5nPSd1dGY4Jykud3JpdGUoaHRtbC5yZXBsYWNlKGFwcDEsIG5ld25hbWUpKQogICAgICAgIHIgPSBzdWJwcm9jZXNzLnJ1bihbJ3NoJywgJ3NjcmlwdHMvY2hlY2stYnVuZGxlcy5zaCcsICctLXdyaXRlJ10sIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSkKICAgICAgICBpZiByLnJldHVybmNvZGUgIT0gMDoKICAgICAgICAgICAgcHJpbnQoJ2FwcGx5OiBtYW5pZmVzdCByZXdyaXRlIGZhaWxlZDogJyArIChyLnN0ZGVyciBvciByLnN0ZG91dCkuc3RyaXAoKSkKICAgICAgICAgICAgcmV0dXJuIDYKICAgICAgICByID0gc3VicHJvY2Vzcy5ydW4oWydzaCcsICdzY3JpcHRzL2NoZWNrLWJ1bmRsZXMuc2gnXSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlKQogICAgICAgIGlmIHIucmV0dXJuY29kZSAhPSAwOgogICAgICAgICAgICBwcmludCgnYXBwbHk6IGJ1bmRsZXMgZG8gbm90IGNoZWNrIG91dDogJyArIChyLnN0ZG91dCArIHIuc3RkZXJyKS5zdHJpcCgpKQogICAgICAgICAgICByZXR1cm4gNwogICAgICAgIHByaW50KCdhcHBseTogcmVsaW5rZWQgJXMgLT4gJXMnICUgKGFwcDEsIG5ld25hbWUpKQogICAgcHJpbnQoJ2FwcGx5OiB0aGUgc2hhcmUtYWRkZWQgc2VudGVuY2UgY2FycmllcyBpdHMgY291bnQgaW5zaWRlIHRoZSB0cmFuc2xhdGVkIHNlbnRlbmNlICglZCBzaXRlcyknICUgbikKICAgIHJldHVybiAwCgoKaWYgX19uYW1lX18gPT0gJ19fbWFpbl9fJzoKICAgIHN5cy5leGl0KG1haW4oKSkK''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/round-13963-shareadded-apply.py') or '.', exist_ok=True)
io.open('scripts/round-13963-shareadded-apply.py', 'w', encoding='utf-8', newline='\n').write(F5)
F6 = base64.b64decode(r'''IyEvYmluL3NoCiMgUm91bmQgMTM5NjMgKHcxMSk6IHRoZSBzaGFyZS1hZGRlZCBzZW50ZW5jZSBwdXRzIHRoZSBjb3VudCBpbnNpZGUgdGhlIHNlbnRlbmNlLgpzZXQgLWUKY2QgIiQoZGlybmFtZSAiJDAiKS8uLiIKZ2l0IGZldGNoIC0tcXVpZXQgb3JpZ2luICtyZWZzL2hlYWRzL21haW46cmVmcy9yZW1vdGVzL29yaWdpbi9tYWluCmlmICEgZ3JlcCAtcSAnXjEzOTYzJyByb3VuZHMvTlVNQkVSUy5tZCAyPi9kZXYvbnVsbDsgdGhlbgogIGdpdCByZXNldCAtLWhhcmQgLS1xdWlldCBvcmlnaW4vbWFpbgogIGZvciBmIGluIGFwcC0qLlswLTlhLWZdKi5qczsgZG8KICAgIFsgLWUgIiRmIiBdIHx8IGNvbnRpbnVlCiAgICBnaXQgbHMtZmlsZXMgLS1lcnJvci11bm1hdGNoICIkZiIgPi9kZXYvbnVsbCAyPiYxICYmIGNvbnRpbnVlCiAgICBybSAtZiAiJGYiCiAgZG9uZQpmaQpCQVNFPSQoZ2l0IHJldi1wYXJzZSBIRUFEKQpPTEQ9JChnaXQgc2hvdyBIRUFEOmluZGV4Lmh0bWwgfCBncmVwIC1vICdhcHAtMVwuWzAtOWEtZl0qXC5qcycgfCBoZWFkIC0xKQpweXRob24zIHNjcmlwdHMvcm91bmQtMTM5NjMtc2hhcmVhZGRlZC1hcHBseS5weSB8fCBleGl0ICQ/Ck5PVEU9ImRvY3MvbGFuZS1ub3Rlcy93MTEubWQiCmlmICEgZ3JlcCAtcSAiXiMjIFJvdW5kIDEzOTYzIiAiJE5PVEUiIDI+L2Rldi9udWxsICYmIFsgLWYgL3RtcC9uMTM5NjMubWQgXTsgdGhlbgogIGNhdCAvdG1wL24xMzk2My5tZCA+PiAiJE5PVEUiCmZpCkNPVU5UPSQoZ3JlcCAtYyAnXiMjICcgIiROT1RFIikKcHl0aG9uMyAtICIkQ09VTlQiIDw8J1BZSURYJwppbXBvcnQgcmUsIHN5cwpjb3VudCA9IHN5cy5hcmd2WzFdCnAgPSAnZG9jcy9sYW5lLW5vdGVzLm1kJwp0ID0gb3BlbihwLCBlbmNvZGluZz0ndXRmLTgnKS5yZWFkKCkKbmV3LCBuID0gcmUuc3VibihyJyhcfCBcW3cxMVwubWRcXVwobGFuZS1ub3Rlcy93MTFcLm1kXCkgXHwgKVxkKyggXHwpJywgbGFtYmRhIG06IG0uZ3JvdXAoMSkgKyBjb3VudCArIG0uZ3JvdXAoMiksIHQsIGNvdW50PTEpCmlmIG4gIT0gMToKICAgIHJhaXNlIFN5c3RlbUV4aXQoJ3ByZXA6IGRvY3MvbGFuZS1ub3Rlcy5tZCBoYXMgbm8gcm93IGZvciB3MTEubWQgdG8gY291bnQnKQpvcGVuKHAsICd3JywgZW5jb2Rpbmc9J3V0Zi04Jykud3JpdGUobmV3KQpQWUlEWApORVc9JChncmVwIC1vICdhcHAtMVwuWzAtOWEtZl0qXC5qcycgaW5kZXguaHRtbCB8IGhlYWQgLTEpCnB5dGhvbjMgc2NyaXB0cy9ta3BhdGNoLnB5IHNjcmlwdHMvcGF0Y2gtMTM5NjMucHkgIiRCQVNFIiBpbmRleC5odG1sICIkTkVXIiBzY3JpcHRzL2J1bmRsZXMubWFuaWZlc3QgZG9jcy9sYW5lLW5vdGVzLm1kIGRvY3MvbGFuZS1ub3Rlcy93MTEubWQgc2NyaXB0cy9yb3VuZC0xMzk2My1zaGFyZWFkZGVkLWFwcGx5LnB5IHNjcmlwdHMvcm91bmQtMTM5NjMtc2hhcmVhZGRlZC1wcmVwLnNoIHRlc3RzL3JvdW5kMTM5NjMtc2hhcmVhZGRlZC10cmFuc2xhdGVzLnRlc3QuY2pzICIkT0xEIiA+L2Rldi9udWxsCnByaW50ZiAnQkFTRUZJTEVfOSA9ICJyb3VuZHMvTlVNQkVSUy5tZCAlcyJcbicgIiQoZ2l0IHNob3cgSEVBRDpyb3VuZHMvTlVNQkVSUy5tZCB8IHNoYTI1NnN1bSB8IGN1dCAtZCcgJyAtZjEpIiA+PiBzY3JpcHRzL3BhdGNoLTEzOTYzLnB5CmVjaG8gImJhc2UgJEJBU0UiCmVjaG8gInBhdGNoIHNjcmlwdHMvcGF0Y2gtMTM5NjMucHkiCmVjaG8gImZpbGVzIGluZGV4Lmh0bWwgJE5FVyBzY3JpcHRzL2J1bmRsZXMubWFuaWZlc3QgZG9jcy9sYW5lLW5vdGVzLm1kIGRvY3MvbGFuZS1ub3Rlcy93MTEubWQgc2NyaXB0cy9yb3VuZC0xMzk2My1zaGFyZWFkZGVkLWFwcGx5LnB5IHNjcmlwdHMvcm91bmQtMTM5NjMtc2hhcmVhZGRlZC1wcmVwLnNoIHRlc3RzL3JvdW5kMTM5NjMtc2hhcmVhZGRlZC10cmFuc2xhdGVzLnRlc3QuY2pzIHNjcmlwdHMvcGF0Y2gtMTM5NjMucHkiCg==''').decode('utf-8')
os.makedirs(os.path.dirname('scripts/round-13963-shareadded-prep.sh') or '.', exist_ok=True)
io.open('scripts/round-13963-shareadded-prep.sh', 'w', encoding='utf-8', newline='\n').write(F6)
F7 = base64.b64decode(r'''LyogUm91bmQgMTM5NjMgKHcxMSk6IHRoZSBzaGFyZS1hZGRlZCBzZW50ZW5jZSBwdXRzIHRoZSBjb3VudCBpbnNpZGUgdGhlIHNlbnRlbmNlLgogICBPbGQgZm9ybSwgbWVhc3VyZWQ6IFQoIkFkZGVkIikgKyAiICIgKyBuICsgIiAiICsgVCgidmlkZW9zIikgKyAiICIgKyBUKCJmcm9tIHRoZSBzaGFyZWQgbGluay4iKSBhc3NlbWJsZXMKICAgIuCknOCli+CkoeCkvOCkviDgpJfgpK/gpL4gMyDgpLXgpYDgpKHgpL/gpK/gpYsg4KS24KWH4KSv4KSwIOCksuCkv+CkguCklSDgpLjgpYcuIiAtIGV2ZXJ5IHBpZWNlIHRyYW5zbGF0ZXMsIGJ1dCB0aGUgY291bnQgYW5kIHRoZSB2ZXJiIGFyZSBpbiBFbmdsaXNoIG9yZGVyLCBzbyB0aGUKICAgSGluZGkgcmVhZHMgYmFja3dhcmRzLiBBIHByZWZpeCByb3cgd291bGQgYmUgY29ycmVjdCAodGhlIHZhbHVlIGZvbGxvd3MgdGhlIHNlcGFyYXRvcik7IHRoZXNlIHJvd3MgYXJlIHNlcGFyYXRlIHdvcmRzCiAgIGluc2lkZSBvbmUgY2xhdXNlLCBzbyB0aGUgc2VudGVuY2UgaGFzIHRvIGJlY29tZSBvbmUga2V5IHdpdGggdGhlIGNvdW50IGluIGEgcGxhY2Vob2xkZXIuICovCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwoKY29uc3Qgc3JjID0gcmVxdWlyZSgnLi9wYWdlLXNvdXJjZS5janMnKSgpOwoKY29uc3QgS0VZUyA9IFsKICB7IGtleTogJ0FkZGVkIG9uZSB2aWRlbyBmcm9tIHRoZSBzaGFyZWQgbGluay4nLCBwaDogbnVsbCwgaGk6ICfgpLbgpYfgpK/gpLAg4KSy4KS/4KSC4KSVIOCkuOClhyDgpI/gpJUg4KS14KWA4KSh4KS/4KSv4KWLIOCknOCli+CkoeCkvOCkviDgpJfgpK/gpL4uJywgZ3U6ICfgqrbgq4fgqrAg4Kqy4Kq/4KqC4KqV4Kql4KuAIOCqj+CqlSDgqrXgq4DgqqHgqr/gqq/gq4sg4KqJ4Kqu4KuH4Kqw4Kq+4Kqv4KuLLicgfSwKICB7IGtleTogJ0FkZGVkIHtufSB2aWRlb3MgZnJvbSB0aGUgc2hhcmVkIGxpbmsuJywgcGg6ICd7bn0nLCBoaTogJ+CktuClh+Ckr+CksCDgpLLgpL/gpILgpJUg4KS44KWHIHtufSDgpLXgpYDgpKHgpL/gpK/gpYsg4KSc4KWL4KSh4KS84KWHIOCkl+Ckjy4nLCBndTogJ+CqtuCrh+CqsCDgqrLgqr/gqoLgqpXgqqXgq4Age259IOCqteCrgOCqoeCqv+Cqr+CriyDgqongqq7gq4fgqrDgqr7gqq/gqr4uJyB9LApdOwoKZm9yIChjb25zdCBrIG9mIEtFWVMpIHsKICBjb25zdCBpID0gc3JjLmluZGV4T2YoSlNPTi5zdHJpbmdpZnkoay5rZXkpICsgJzogWycpOwogIGFzc2VydC5vayhpID49IDAsICd0aGUgbmV3IGtleSBpcyBpbiB0aGUgdGFibGU6ICcgKyBrLmtleSk7CiAgY29uc3Qgc2VnID0gc3JjLnNsaWNlKGksIGkgKyA0MDApOwogIGFzc2VydC5vayhzZWcuaW5jbHVkZXMoay5oaSksICd0aGUgSGluZGkgcm93IGNhcnJpZXMgdGhlIGNvdW50IGluc2lkZSB0aGUgc2VudGVuY2U6ICcgKyBrLmtleSArICcgLT4gJyArIGsuaGkpOwogIGFzc2VydC5vayhzZWcuaW5jbHVkZXMoay5ndSksICd0aGUgR3VqYXJhdGkgcm93IGNhcnJpZXMgdGhlIGNvdW50IGluc2lkZSB0aGUgc2VudGVuY2U6ICcgKyBrLmtleSArICcgLT4gJyArIGsuZ3UpOwogIGlmIChrLnBoKSBhc3NlcnQub2soc2VnLnNsaWNlKDAsIHNlZy5pbmRleE9mKCddJykpLmluY2x1ZGVzKGsucGgpLCAndGhlIHJvdyBrZWVwcyB0aGUgcGxhY2Vob2xkZXI6ICcgKyBrLmtleSk7Cn0KCmNvbnN0IE9MRCA9ICdUKCJBZGRlZCIpICsgIiAiICsgbiArICIgIiArIChuID09PSAxID8gVCgidmlkZW8iKSA6IFQoInZpZGVvcyIpKSArICIgIiArIFQoImZyb20gdGhlIHNoYXJlZCBsaW5rLiIpJzsKYXNzZXJ0LmVxdWFsKHNyYy5pbmRleE9mKE9MRCksIC0xLCAndGhlIG9sZCBjb21wb3NpdGlvbiBpcyBnb25lJyk7CmFzc2VydC5vayhzcmMuaW5jbHVkZXMoJ1QoIkFkZGVkIHtufSB2aWRlb3MgZnJvbSB0aGUgc2hhcmVkIGxpbmsuIikucmVwbGFjZSgie259IiwgbiknKSwgJ3RoZSBjYWxsIHNpdGUgYnVpbGRzIGl0cyBzZW50ZW5jZSBmcm9tIHRoZSBwbGFjZWhvbGRlciBrZXknKTsKYXNzZXJ0Lm9rKHNyYy5pbmNsdWRlcygnVCgiQWRkZWQgb25lIHZpZGVvIGZyb20gdGhlIHNoYXJlZCBsaW5rLiIpJyksICd0aGUgc2luZ3VsYXIgbGluZSBoYXMgaXRzIG93biB3aG9sZSBzZW50ZW5jZScpOwoKY29uc29sZS5sb2coJ3JvdW5kMTM5NjM6IHRoZSBzaGFyZS1hZGRlZCBzZW50ZW5jZSBjYXJyaWVzIGl0cyBjb3VudCBpbnNpZGUgdGhlIHRyYW5zbGF0ZWQga2V5Jyk7Cg==''').decode('utf-8')
os.makedirs(os.path.dirname('tests/round13963-shareadded-translates.test.cjs') or '.', exist_ok=True)
io.open('tests/round13963-shareadded-translates.test.cjs', 'w', encoding='utf-8', newline='\n').write(F7)
REMOVED = r"""
      try { sessionStorage.setItem("vp-favshare-added", (n === 0 ? T("Nothing new to add: those videos are already in your favourites.") : T("Added") + " " + n + " " + (n === 1 ? T("video") : T("videos")) + " " + T("from the shared link."))); } catch (e2) {}
      try { sessionStorage.setItem("vp-qshare-added", (n === 0 ? T("Nothing new to add: those videos are already in your queue.") : T("Added") + " " + n + " " + (n === 1 ? T("video") : T("videos")) + " " + T("from the shared link.")) + (full7398 ? " " + T("{n} not added: the queue is full at " + QUEUE_CAP + " videos.").replace("{n}", full7398) : "")); } catch (e2) {}
      try { sessionStorage.setItem("vp-wlshare-added", (n === 0 ? T("Nothing new to add: those videos are already in your Watch later.") : T("Added") + " " + n + " " + (n === 1 ? T("video") : T("videos")) + " " + T("from the shared link.")) + (full ? " " + T("{n} not added: Watch later is full at " + LATER_CAP + " videos.").replace("{n}", full) : "")); } catch (e2) {}
<script src="app-1.d9fa188ed2.js"></script>
app-1.d9fa188ed2.js d9fa188ed2
| [w11.md](lane-notes/w11.md) | 188 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
"""
BASEFILE_9 = "rounds/NUMBERS.md 81f0c26e174bad1f549f9de346479ef75bbcbf7c77a3609adc804f41099af6fd"

BASEFILE_10 = "package.json 2b377193d83579bfe9e8cafd696f9388057739ed15cdda74a65430ecc6c54228"
WHOLEFILE_10 = "package.json 2b377193d83579bfe9e8cafd696f9388057739ed15cdda74a65430ecc6c54228 111926f28c5be8beaffa5ceb821bf5607b3238742a84f77f7b3f978e1027be2c"

REMOVED_BY_LANDING = r"""
  "version": "72.0.0",
"""
