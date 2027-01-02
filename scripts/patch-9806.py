# Round 9806 (w15): a `textContent = ""` clear was skipped as a no-op on any element whose children are elements,
# so the link box's suggestion list never cleared: 20 saved videos were offered as 40 options at boot, and every
# library repaint added another copy of all 20 (measured with 300 saved videos: 240 options, 220 repeats, after ten
# repaints). The guard now skips only when there is nothing but text to replace.
# Test: tests/round9806-a-clear-is-not-a-no-op.browser.cjs
BASEFILE_0 = "index.html 12ae3c00b7f782c66a132783ec95d76b82e6d4171d6ea35cf58a705e29151229"
WHOLEFILE_0 = "index.html 12ae3c00b7f782c66a132783ec95d76b82e6d4171d6ea35cf58a705e29151229 25b39727cdb67202326cfd1966afc43a01d46c9f4a7673e8208c743bbb7a6573"
WHOLEFILE_1 = "docs/lane-notes/w15.md absent 7a5fbcee084ed96b3712fd96dfdb085c6dffa89a4dd381550ac47bd179311f27"
WHOLEFILE_2 = "tests/round9806-a-clear-is-not-a-no-op.browser.cjs absent 9b5ea667842633870aa0aea02e0d7bb76b3b33728ae2d2862f81af026e41ad3f"
# Removed lines, verbatim:
#           else if (now === v) return;
