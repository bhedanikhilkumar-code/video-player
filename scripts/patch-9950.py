# Round 9950b (worker 14): a real download end to end - a fake backend speaking the downloader's own contract, and
# the ready, progress and finished lines read in English, Hindi and Gujarati, plus the saved file's bytes.
# Test: tests/round9950-a-real-download-end-to-end.browser.cjs (green; red with the download task answered "error",
# and red with the app's own ready sentence changed).
#
# No bundle and no index.html in this round: the test and the lane note are the whole change. The only file that moved
# is the lane note, so it is the only file that needs a base hash.
BASEFILE_0 = "docs/lane-notes/w14.md 1321ffe9d96803e5ce9489d73f0d6cc5ae3338778ca0b24844311679517f6fbb"
# Appended to docs/lane-notes/w14.md: the round 9950 section (contract pinned from source, the three lines per
# language, the two test faults, the saved bytes, the two mutations).
