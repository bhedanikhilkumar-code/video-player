# Round 9953 (worker 14): the pictures prepared for a trip are evicted by ordinary browsing - 100 of 200 gone after 300
# browses, while the card's review line still says 400 - landed as a witness, not a guard, because the defect is in
# what the app promises rather than in a line that can be corrected without changing the store's design.
# Test: tests/round9953-the-prepared-pictures-are-evicted-by-ordinary-browsing.browser.cjs (green today; it goes red and
# must be inverted the day someone protects the prepared set).
#
# No bundle and no index.html in this round: the test and the lane note are the whole change. The only file that moved
# is the lane note, so it is the only file that needs a base hash.
BASEFILE_0 = "docs/lane-notes/w14.md 8566d1a5890b296374aec5459107d8c61f14519d5a4af39ad3ebfb23876928a9"
# Appended to docs/lane-notes/w14.md: the round 9953 section - what was measured, why it is a witness, what a fix would
# have to decide, and the queue's own cap of 50 that limits a card run over it.
