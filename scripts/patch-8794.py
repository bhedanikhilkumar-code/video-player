# Round 8794 (w6): the resume card no longer offers to continue a video that is already over.
# The card reads its own store, vp-resume.v1 ({id, title, t, dur}), and dropped a saved point only when the history row was
# marked done or the point was under ten seconds - nothing compared the point with the video's own length. A video watched
# to its last second kept a card reading "Continue where you left off: Title at 10:00", and Continue landed on the final
# frame and ended. A saved point at or past the end is dropped now, the same way a done row already was.
# Test: tests/round8794-the-resume-card-does-not-offer-a-finished-video.browser.cjs
WHOLEFILE_0 = "index.html d297692016de5f34abb473129603d1f9e4e5ceda1f8b8b1ed0bd5fb2b05d1eb6 2e3b847aec8988a72eb211f6901306cbadb77675caba85001a2a96b76830cd7d"
WHOLEFILE_1 = "app-1.1dd207d92f.js 2403a32af1eff66b5becbe22589e5db326fb3a9ace9333f6bb32045dd347e394 absent"
BASEFILE_0 = "index.html d297692016de5f34abb473129603d1f9e4e5ceda1f8b8b1ed0bd5fb2b05d1eb6"
BASEFILE_1 = "app-1.1dd207d92f.js 2403a32af1eff66b5becbe22589e5db326fb3a9ace9333f6bb32045dd347e394"
