
## The away card hands focus back (round w30, twelfth round)

The away card appears unbidden after a sleep timer or an alarm fired while the tab was hidden, and it takes focus onto its
one button - which is right, a card nobody asked for has to be reachable. Its close path then removed the card and stopped.
The button that had focus went with the card, so the browser dropped focus to the page body: measured on main, Escape and the
button both left `document.activeElement` as the body, and the next Tab started again at the top of the page.

The card already remembers the element that had focus when it opened - it uses it to stay quiet while someone is typing. It
hands focus back there now, and to the link box when there was nothing real to go back to (a card that appears before the
person has touched anything).

The guard (`tests/w30-the-away-card-hands-focus-back.browser.cjs`) seeds the app's own away store (`vp-away.v1`, one sleep
line written while hidden, `vp-away-seen.v1` cleared), waits for the card, and requires focus to be on its button; then Escape
must close it with focus in the link box, and on a second card the button must do the same. Measured ~13 s on this box, budget
90 s. Red on the base (focus on the body), green with the repair.

Not covered: the card's own line about what it dropped, and the other unbidden cards (the install banner, the low-end-mode
toast) were not measured; the tour was fixed in its own round and is not touched here.
