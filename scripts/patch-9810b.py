# Round 9810 (timers lane): the 9810 block landed inside a bundle index.html does not name, so the fix was in the
# repo and on nobody's screen - two forked app-1 bundles, the page pointing at the one without the block. This
# landing puts the block into the live bundle, relinks the name to its own content with scripts/vp-relink.cjs,
# drops the stale copy, and points the page at the new name in the same commit. check-bundles.sh is clean for all
# five bundles. No file body here: the WHOLEFILE pair is the stronger claim for files this size.
# Test: tests/round9810-the-sleep-chips-leave-with-the-timer.browser.cjs
# Removed line, verbatim:
# <script src="app-1.148a233875.js"></script>
BASEFILE_0 = "index.html 4c0f91650c69af374390300fc36e9f923b88063b4b4a5df25107f07ccf11526f"
WHOLEFILE_0 = "index.html 4c0f91650c69af374390300fc36e9f923b88063b4b4a5df25107f07ccf11526f ae1b6924fc46f15ffb877cf923058e42724f5292db86f0770675648a17ba8189"
BASEFILE_1 = "app-1.148a233875.js 21b31727cbc1eb46cb2283c4c35890b69de3f9289457a55727e0257cf1e52d97"
WHOLEFILE_1 = "app-1.148a233875.js 21b31727cbc1eb46cb2283c4c35890b69de3f9289457a55727e0257cf1e52d97 absent"
BASEFILE_2 = "app-1.2a57cacb78.js bda9cc2fa011b7df639ff9c877dee2ba7e49a2e41dbd3a589faab189808ac75e"
WHOLEFILE_2 = "app-1.2a57cacb78.js bda9cc2fa011b7df639ff9c877dee2ba7e49a2e41dbd3a589faab189808ac75e absent"
WHOLEFILE_3 = "app-1.a81d4feb27.js absent 5f3c24e07e93066488a0cf7f0725710d617eb56ff37f5cc73ad6cdbe71b7c927"
