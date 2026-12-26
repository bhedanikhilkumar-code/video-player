# Round 9951 (worker 14): the library-pictures card driven end to end - four pictures saved into vp-thumbs-v1, and the
# favourites row still drawing one at 333x77 with the picture host answering 404.
# Test: tests/round9951-the-library-pictures-are-there-when-the-picture-host-is-gone.browser.cjs (green; red with the
# picture served without access-control-allow-origin, and red with the saved copy deleted before the offline half).
#
# No bundle and no index.html in this round: the test and the lane note are the whole change. The only file that moved
# is the lane note, so it is the only file that needs a base hash.
BASEFILE_0 = "docs/lane-notes/w14.md e713fb3afbb65f4a738f0cdd968fe93442ed4cecb15b71a398424f3e73c9eee4"
# Appended to docs/lane-notes/w14.md: the round 9951 section - what the card does, the four pictures measured, the
# row that still draws with the host gone, the two mutations, and the harness fact that context.route() bypasses the
# service worker so a saved copy has to be read back through a mapped host.
# The same round also records a rule about the instrument in docs/guard-discipline.md, as main asked.
BASEFILE_1 = "docs/guard-discipline.md 3e08106dec0f350f79e0973f9877974cfae2ef1015a08f81f90afc65cb026091"
