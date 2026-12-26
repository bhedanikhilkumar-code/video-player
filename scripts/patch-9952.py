# Round 9952 (worker 14): the picture store's cap measured in both trims - 400 keys, oldest dropped - and what a full
# one costs: 4.0 MB against a 10.8 GB quota, with a restore point and the app's own library write untouched at the cap.
# Test: tests/round9952-the-picture-cache-cap-and-what-it-costs.browser.cjs (green; red with the card's trim raised to
# 500, and red with the worker's THUMB_MAX raised to 500).
#
# No bundle and no index.html in this round: the test and the lane note are the whole change. The only file that moved
# is the lane note, so it is the only file that needs a base hash.
BASEFILE_0 = "docs/lane-notes/w14.md 2dd08e9d211f011f3b08bca2da3d312409b7a25f605cf924499782a65b05f66b"
# Appended to docs/lane-notes/w14.md: the round 9952 section - the cap in both places with the identity of the keys
# dropped, the estimate before and after, the restore point and library write at the cap, and the correction to my own
# earlier reading of the worker's comment.
