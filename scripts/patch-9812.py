# Round 9812 (worker 14): the update check claimed the latest version with the network down.
#
# Measured on the base 2ba3bf9 over a real https origin with the app's own registration: with navigator.onLine
# false, Settings > "Check for updates" answered "You have the latest version." The browser's own update check
# resolves without fetching anything when the network is down, so `found` stayed false, the four-second fallback
# fired, and the chip claimed a comparison that never happened. Nothing was checked and the person was told they
# were up to date.
#
# The fix is one guard before the check starts, using the sentence the app already says for this fact (round
# 9064's "You are offline - the check needs internet.", which carries its own Hindi and Gujarati). Measured after,
# same page and same order of clicks: online "You have the latest version.", offline "You are offline - the check
# needs internet." with the chip usable again, back online "You have the latest version."; in Hindi and Gujarati
# the app's own translations of that sentence, no new phrase.
#
# Test: tests/round9812-the-update-check-does-not-claim-the-latest-version-offline.browser.cjs
# Red before the guard with exactly the sentence above; red again with the guard deleted from the file the page
# names; green with it in place.
#
# index.html and the bundle are authorised by their hash pairs, not line by line: the bundle is 11 MB and a
# rename, and the only line of index.html this round changes is the script tag below.
import base64, io, os
BASEFILE_0 = "index.html 71f30deff348ead7722adcd8e0506bb1f5978c4151135bd9e0316a6f132b8a49"
WHOLEFILE_0 = "index.html 71f30deff348ead7722adcd8e0506bb1f5978c4151135bd9e0316a6f132b8a49 01641979efeb7276f9bcabd947d2a7a226b51c801bc069600c359a395ccbe08e"
BASEFILE_1 = "app-1.36c1bb3e96.js 08a1470b043e6c3d0c4b31aa3cf326badb338fcbd45a46ff1c2a58f5b4e0ee8a"
WHOLEFILE_1 = "app-1.36c1bb3e96.js 08a1470b043e6c3d0c4b31aa3cf326badb338fcbd45a46ff1c2a58f5b4e0ee8a absent"
# Removed lines, verbatim - the one line of index.html this round changes (the relink of the bundle it edits):
# <script src="app-1.36c1bb3e96.js"></script>
#
# The bundle itself is the worktree's app-1.2a57cacb78.js, whose name is the sha1 of its content: the file it
# replaces carried a name that no longer matched its bytes after round 9811 edited it without relinking, so
# the worker's cache-first rule kept serving the older bytes for that name to anyone who had it cached. This
# landing's rename clears that as well.
