
## A second skip link, for the lists (round w30, tenth round)

The page carries 790 tabbable stops, and the one skip link it has lands on the player. Everything the app is for below that
- the search over the queue, favourites, Watch later, history, the archive - is reachable only by tabbing through the page;
measured on main, the library search box sits 6325 px down with nothing before it that jumps there.

A second skip link sits beside the first and points at the library search box. Its words are in the app's own three
languages, so it says what it does in the language the person is reading; it appears only while focused, exactly like the
first one, so nothing changes on screen for a pointer user.

The guard (`tests/w30-a-second-skip-link-reaches-the-lists.browser.cjs`) takes the first two Tab stops: the first is still
"Skip to the player", the second is the new link, its words are "Skip to your videos", its href is #libSearch, its box is
visible while focused, and Enter lands focus in the library search box. Measured ~12 s on this box, budget 90 s. Red on the
base (the second Tab went to the search button), green with the link.

Not covered: the tour's own jump list and the player's controls were not measured for their own skip targets; the page is
still long after this, one link does not make it short.
