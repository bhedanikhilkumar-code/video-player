# Round 9843 (timers lane): the auto sleep timer's gate read the YouTube player's own flags, so a night of
# device files never armed the timer the setting promises to arm, although the timer it arms pauses a device
# file. The arm tick is a named function now so the hour it waits for can be driven, and a playing device file
# counts. The bundle is relinked with scripts/vp-relink.cjs; check-bundles.sh is clean for all five bundles.
# Test: tests/round9843-the-auto-sleep-timer-arms-for-a-device-file.browser.cjs
# Removed line, verbatim (index.html):
# <script src="app-1.a8e6fdb752.js"></script>
# Removed lines, verbatim (the bundle):
#     setInterval(function () {
#       if (!playing || !curId) return;
#     }, 30000);
BASEFILE_0 = "index.html 5929b43c9487b94c1b89df6c5428bf344c89b548f4618c5918a689e3222c54fa"
WHOLEFILE_0 = "index.html 5929b43c9487b94c1b89df6c5428bf344c89b548f4618c5918a689e3222c54fa 2053543a9dd7260bc06e64023f2e202e1c64275bea9a524bd0ddf609956c1fca"
BASEFILE_1 = "app-1.a8e6fdb752.js 830b44e27bcfa0cd1e83a50a3fadaea29f2df25e45fd4f8b50875529cd1863c5"
WHOLEFILE_1 = "app-1.a8e6fdb752.js 830b44e27bcfa0cd1e83a50a3fadaea29f2df25e45fd4f8b50875529cd1863c5 absent"
WHOLEFILE_2 = "app-1.7490c6390b.js absent 09645d31b69a46ae343da85b5de0ac36e9f228e911eaca227dd05cae8a25111d"
BASEFILE_3 = "docs/lane-notes/timers.md 810d90fb0fab77354be6f192797bc139a7fe13802410c80cb03692ac45ff3e85"
WHOLEFILE_3 = "docs/lane-notes/timers.md 810d90fb0fab77354be6f192797bc139a7fe13802410c80cb03692ac45ff3e85 8a96150b6262c5fb428dd03f701ddcf4a97a42993f1cb07431b1279067df1068"
