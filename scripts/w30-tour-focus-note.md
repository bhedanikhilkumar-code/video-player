
## The tour hands focus to the app (round w30, eleventh round)

The tour is the first thing a new person meets, and its own close path says it puts focus back where it was. On a first
visit there is no "where it was": nothing had focus when the tour opened, so `prevFocus` is the page body. Measured on main
at a first visit: the tour opens with focus on Next, Tab stays inside it, Escape removes it - and focus is the body. The next
Tab starts again at the top of a page that carries 790 stops, so a keyboard user who dismisses the tour has to walk the whole
page to reach the box it just told them to paste a link into.

When there is no real opener, the tour now hands focus to that link box instead of the body. When there is one - the Replay
button in Settings - it still goes back to it, unchanged. The same close path serves Escape, the Skip button and a click on
the card's backdrop, so all three land in the same place.

The guard (`tests/w30-the-tour-hands-focus-to-the-app.browser.cjs`) opens a first visit (no tour marker), requires the tour
to be on screen, presses Escape, and requires the tour gone with focus on the link box; then it clears the marker, reloads,
and requires the tour's own Skip button to leave focus in the same place. Measured ~14 s on this box, budget 90 s. Red on the
base (focus on the body), green with the repair.

Not covered: the other overlay that shares this shape (the keyboard shortcuts sheet) always has an opener, so it was not
touched; the tour's Replay path was read in the code and not measured separately.
