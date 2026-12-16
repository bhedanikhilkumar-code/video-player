# Round 9806 (worker 14): the update check claimed the latest version with the network down.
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
# Test: tests/round9806-the-update-check-does-not-claim-the-latest-version-offline.browser.cjs
# Red before the guard with exactly the sentence above; red again with the guard deleted from the file the page
# names; green with it in place.
#
# index.html and the bundle are authorised by their hash pairs, not line by line: the bundle is 11 MB and a
# rename, and the only line of index.html this round changes is the script tag below.
import base64, io, os
BASEFILE_0 = "index.html 12ae3c00b7f782c66a132783ec95d76b82e6d4171d6ea35cf58a705e29151229"
WHOLEFILE_0 = "index.html 12ae3c00b7f782c66a132783ec95d76b82e6d4171d6ea35cf58a705e29151229 e51124b6050f8ff78d82830d4f0b94042576bc8da2872abcc9c8f878a0951050"
BASEFILE_1 = "app-1.c6a6457d64.js 5cc652202302a6eef966b2a176c7c9d0872dcf1841b16ce24a7bd187a9d11957"
WHOLEFILE_1 = "app-1.c6a6457d64.js 5cc652202302a6eef966b2a176c7c9d0872dcf1841b16ce24a7bd187a9d11957 absent"
# Removed lines, verbatim - the one line of index.html this round changes (the relink of the bundle it edits):
# <script src="app-1.c6a6457d64.js"></script>
#
# The bundle itself is the worktree's app-1.6745a2fc93.js, whose name is the sha1 of its content: the file it
# replaces carried a name that no longer matched its bytes after round 8786 (w6) edited it without relinking, so
# the worker's cache-first rule kept serving the older bytes for that name to anyone who had it cached. This
# landing's rename clears that as well.
