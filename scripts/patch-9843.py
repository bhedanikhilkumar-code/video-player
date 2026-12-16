# Round 9843 (timers lane): the auto sleep timer's gate read the YouTube player's own flags, so a night of
# device files never armed the timer the setting promises to arm, although the timer it arms pauses a device
# file. The arm tick is a named function now so the hour it waits for can be driven, and a playing device file
# counts. The bundle is relinked with scripts/vp-relink.cjs; check-bundles.sh is clean for all five bundles.
# Test: tests/round9843-the-auto-sleep-timer-arms-for-a-device-file.browser.cjs
# Removed line, verbatim (index.html):
# <script src="app-1.78a7746ee8.js"></script>
# Removed lines, verbatim (the bundle):
#     setInterval(function () {
#       if (!playing || !curId) return;
#     }, 30000);
BASEFILE_0 = "index.html b2cbb4bd84d6a854317d0890d7ae882fd12a7e1298cbf17846a8ebd7ecd9d63e"
WHOLEFILE_0 = "index.html b2cbb4bd84d6a854317d0890d7ae882fd12a7e1298cbf17846a8ebd7ecd9d63e 82b30995b4fb7c6e29b9db34218ad7430f117db0a415e13e874cb7ed12ed25b0"
BASEFILE_1 = "app-1.78a7746ee8.js 3e4ddca4225e012b82cffe08241e8446711ffbd379e90216a208a9bc6b3caaaa"
WHOLEFILE_1 = "app-1.78a7746ee8.js 3e4ddca4225e012b82cffe08241e8446711ffbd379e90216a208a9bc6b3caaaa absent"
WHOLEFILE_2 = "app-1.ae74aab20b.js absent c2ce0e94c881306b4211c5857bc6d6ab08f4f340d62171b91f4313293b2675eb"
BASEFILE_3 = "docs/lane-notes/timers.md 810d90fb0fab77354be6f192797bc139a7fe13802410c80cb03692ac45ff3e85"
WHOLEFILE_3 = "docs/lane-notes/timers.md 810d90fb0fab77354be6f192797bc139a7fe13802410c80cb03692ac45ff3e85 8a96150b6262c5fb428dd03f701ddcf4a97a42993f1cb07431b1279067df1068"
