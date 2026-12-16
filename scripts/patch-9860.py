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
BASEFILE_0 = "index.html a0c5a42cbcd903214a58ea2fffa2585173a55f3c547e4b6a4f04d712d0ee3868"
WHOLEFILE_0 = "index.html a0c5a42cbcd903214a58ea2fffa2585173a55f3c547e4b6a4f04d712d0ee3868 ade448275b61d115818f921acb0366baadf25288c39888529339c9fc6d4be658"
BASEFILE_1 = "app-1.5112cd6f3f.js 47ce8e8b22b8c72637ed570b4d2ba6b781fb57d6d8a4b435f4c5b96d8ef5976c"
WHOLEFILE_1 = "app-1.5112cd6f3f.js 47ce8e8b22b8c72637ed570b4d2ba6b781fb57d6d8a4b435f4c5b96d8ef5976c absent"
# Removed lines, verbatim:
# <script src="app-1.5112cd6f3f.js"></script>
#         if (!reg) { uDone(T("You have the latest version.")); return; }
