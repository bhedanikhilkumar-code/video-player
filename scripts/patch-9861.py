# Round 9861 (worker 14): the offline-readiness card named the browser as the cause of a broken deploy.
#
# Measured on the base 23910a2 with /sw.js answering 500: on a secure https page whose Cache API answers, the card
# said "Offline saving is not available here (private window or a page that is not secure)." offlineRequest342
# rejects with "unsupported" whenever there is no active worker, and the card read that name as a cause. The cause
# now comes from the page, and each state keeps the sentence the app already had for it.
#
# Test: tests/round9861-the-readiness-card-names-the-real-cause.browser.cjs - both halves driven, because a
# sentence moved out of a state has to be shown still present in the state it was written for.
#
# index.html and the bundle are authorised by hash pairs; the only index.html line this round changes is the script
# tag below.
import base64, io, os
BASEFILE_0 = "index.html c1cb3d55552ba38803776d11be7752491f8f11e95fc94a9e8ea656428ae45290"
WHOLEFILE_0 = "index.html c1cb3d55552ba38803776d11be7752491f8f11e95fc94a9e8ea656428ae45290 131d4ddd12766d61937bf2a03e95a1972cfbd86c22a4355d91ed9988d9382d00"
BASEFILE_1 = "app-1.a5c5e433ae.js 832363b9cbc41a8512ecdab2b5239e8bf4f1e0fb731c3e6199555dd3c718b900"
WHOLEFILE_1 = "app-1.a5c5e433ae.js 832363b9cbc41a8512ecdab2b5239e8bf4f1e0fb731c3e6199555dd3c718b900 absent"
BASEFILE_2 = "docs/lane-notes/w14.md 561ee8dac0f33effcf62115ba57b0a62d3cc59b54ac77a7e35ab5bd18ea702ff"
# Removed lines, verbatim:
# <script src="app-1.a5c5e433ae.js"></script>
#         last = function () { oMsg.textContent = T(err.message === "unsupported" ? "Offline saving is not available here (private window or a page that is not secure)." : "Reload the app to activate the updated offline tools, then try again."); }; last();
