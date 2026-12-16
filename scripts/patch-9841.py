# Round 9841 (timers lane): a snoozed Watch later row's chip said "Snoozed - tap to wake it sooner" in every
# snoozed state, while the tap cycles a day -> three days -> a week -> awake. What one tap will do is one
# function now (snoozeStep9841), read by both the cycle and the accessible name, and each name is a sentence the
# app already says out loud. The bundle is relinked to its own content hash with scripts/vp-relink.cjs, and the
# page points at the new name in the same commit. check-bundles.sh is clean for all five bundles.
# Test: tests/round9841-the-snooze-chip-names-the-tap-it-makes.browser.cjs
# Removed line, verbatim (index.html):
# <script src="app-1.3d671f564c.js"></script>
# Removed lines, verbatim (the old name in the bundle):
# aria: function (item) { return laterSnoozed(item) ? T("Snoozed - tap to wake it sooner") : T("Snooze this video for later"); }, cls: "snooze-chip"
#     var step = 1;
#     if (cur) { var left = (cur - now) / 864e5; step = left <= 1.5 ? 3 : (left <= 4.5 ? 7 : 0); }
BASEFILE_0 = "index.html 8337c2aa73baccea6168cbfc9dc5d861555c1a3f9a9ae1815e52867847e25065"
WHOLEFILE_0 = "index.html 8337c2aa73baccea6168cbfc9dc5d861555c1a3f9a9ae1815e52867847e25065 6d9cef08e2e229fdafde3d8661fb73fa84eac114dc0697544ddc16739415fa46"
BASEFILE_1 = "app-1.3d671f564c.js 1a07733efafbd0e73fb2d5b73a1a976b99cf488e1626128020de3398b90cad80"
WHOLEFILE_1 = "app-1.3d671f564c.js 1a07733efafbd0e73fb2d5b73a1a976b99cf488e1626128020de3398b90cad80 absent"
WHOLEFILE_2 = "app-1.ca696f4f49.js absent 135fb04d63a0bba64756cad85db6fb2f14d24c8ba70cb5004397ecb7541b9fba"
BASEFILE_3 = "docs/lane-notes/timers.md 77cc8a754e6d38f2030729023b416715843132cd5bbfc4ba935c81407c07c784"
WHOLEFILE_3 = "docs/lane-notes/timers.md 77cc8a754e6d38f2030729023b416715843132cd5bbfc4ba935c81407c07c784 1b28b072f3fde2199b18269bb2b5ff62ee2c0c89e33d9f9f4ef9d339ad55dd11"
