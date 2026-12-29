# Round 9841 (timers lane): a snoozed Watch later row's chip said "Snoozed - tap to wake it sooner" in every
# snoozed state, while the tap cycles a day -> three days -> a week -> awake. What one tap will do is one
# function now (snoozeStep9841), read by both the cycle and the accessible name, and each name is a sentence the
# app already says out loud. The bundle is relinked to its own content hash with scripts/vp-relink.cjs, and the
# page points at the new name in the same commit. check-bundles.sh is clean for all five bundles.
# Test: tests/round9841-the-snooze-chip-names-the-tap-it-makes.browser.cjs
# Removed line, verbatim (index.html):
# <script src="app-1.30ddcdcf29.js"></script>
# Removed lines, verbatim (the old name in the bundle):
# aria: function (item) { return laterSnoozed(item) ? T("Snoozed - tap to wake it sooner") : T("Snooze this video for later"); }, cls: "snooze-chip"
#     var step = 1;
#     if (cur) { var left = (cur - now) / 864e5; step = left <= 1.5 ? 3 : (left <= 4.5 ? 7 : 0); }
BASEFILE_0 = "index.html 3c60a5994ae762eb7761419e089ae061dbfd9eff82de7230970ae35592117950"
WHOLEFILE_0 = "index.html 3c60a5994ae762eb7761419e089ae061dbfd9eff82de7230970ae35592117950 653915c2a7eca48d9e04f459bedc032cbad8fba128f395d6d3e12f7c478f5eaf"
BASEFILE_1 = "app-1.30ddcdcf29.js 006844fd7a914563210cb19a61afac61b4bedcadf32b0d170af1f37143eec92d"
WHOLEFILE_1 = "app-1.30ddcdcf29.js 006844fd7a914563210cb19a61afac61b4bedcadf32b0d170af1f37143eec92d absent"
WHOLEFILE_2 = "app-1.4fc6dc3931.js absent 2a0078e391851d78e59509dfa709fb2fef724a62f9a819a32098374c14e24451"
BASEFILE_3 = "docs/lane-notes/timers.md 77cc8a754e6d38f2030729023b416715843132cd5bbfc4ba935c81407c07c784"
WHOLEFILE_3 = "docs/lane-notes/timers.md 77cc8a754e6d38f2030729023b416715843132cd5bbfc4ba935c81407c07c784 1b28b072f3fde2199b18269bb2b5ff62ee2c0c89e33d9f9f4ef9d339ad55dd11"
