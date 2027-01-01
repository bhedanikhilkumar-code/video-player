# Round 9860 (worker 14): the update check claimed the latest version when there was no worker to check with.
#
# Measured on the base 3278884 over a real https origin with /sw.js answering 500: the app's own registration
# rejects (its catch swallows it), getRegistration() resolves null, and the chip answered "You have the latest
# version." Nothing was fetched and nothing was compared - on the page that was not even saved for offline, which
# is the state a broken deploy leaves a person in. The honest answer is the sentence the app already uses for a
# check that could not run.
#
# Test: tests/round9860-the-update-check-does-not-claim-latest-without-a-worker.browser.cjs
# Red before the change with exactly that sentence; red again with the line put back in the file index.html names;
# green with it in place.
#
# index.html and the bundle are authorised by hash pairs: the bundle is a rename and 11 MB, and the only line of
# index.html this round changes is the script tag below.
import base64, io, os
BASEFILE_2 = "docs/lane-notes/w14.md 561ee8dac0f33effcf62115ba57b0a62d3cc59b54ac77a7e35ab5bd18ea702ff"
BASEFILE_0 = "index.html bcd2914f90445c6b5014ce39df5aad3c9b13e8ce6bac900f05158af96c85a7db"
WHOLEFILE_0 = "index.html bcd2914f90445c6b5014ce39df5aad3c9b13e8ce6bac900f05158af96c85a7db 8ef6ebbd44365124f09e1bc0cc4145140c8329edc129b55d66e58c0d8b398c10"
BASEFILE_1 = "app-1.b32b9e6e75.js d75ce3f962d575d83be4244cce24f05ec0474d4ca2ea0d97fcab5f7fa85a012f"
WHOLEFILE_1 = "app-1.b32b9e6e75.js d75ce3f962d575d83be4244cce24f05ec0474d4ca2ea0d97fcab5f7fa85a012f absent"
# Removed lines, verbatim:
# <script src="app-1.b32b9e6e75.js"></script>
#         if (!reg) { uDone(T("You have the latest version.")); return; }
