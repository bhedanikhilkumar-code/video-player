# Round 8789 (w6): the welcome tour waits for the language picker, so the two first-run modals never stack.
# The tour (#tourOverlay, z-index 9999) opened first and the picker (#lp360, z-index 10010) painted over it about a second
# later, so a real mouse click on the tour's Next landed on the picker and did nothing - a new person's first interaction
# was a button that ignored them. The picker is the first screen now (it is the language choice) and the tour opens after
# it closes, in the language just chosen.
# Test: tests/round8789-the-language-picker-and-the-tour-do-not-stack.browser.cjs
BASEFILE_0 = "index.html 35b8bfe99b5265fc2b88b2475ffe27ae6ec1db2e94fe015276fe425cfc2543a5"
# Removed lines, verbatim:
#       if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", function () { setTimeout(open, 700); });
#       else setTimeout(open, 700);
