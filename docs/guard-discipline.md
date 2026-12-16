# Guard discipline: what a guard has to pass before it counts

Six rules, each paid for by a round that got it wrong first. The round is named beside the rule so the sentence can be
checked instead of trusted. Read this before writing a guard, and before believing a green one.

## 1. Read the name the browser computes, not the attribute the page sets

`aria-label` is not the accessible name. Round 9882's label-in-name sweep compared visible text against
`getAttribute('aria-label')` and reported two real misses; read through CDP `Accessibility.getPartialAXTree`, both
chips were named "Highlight - Jump to the video's most-liked moment, as marked by viewers" and "Loop highlight - Loop
the video's most-liked moment, twenty seconds each way". The app's convention is visible text, then `" - "`, then the
description, so the attribute misses by construction. Re-measured in round 9885 over 1937 controls: 29 flagged by the
attribute, 0 real.

## 2. Read the script the page names, not the file the code used to live in

A test that fetches `/index.html` and asserts on the source shape measures where the code used to be. Round 9353 moved
those rules into `app-*.js`, and round 9881 found two guards still reading the old file: one reported "got 0" for two
filters that were both present, the other 0 mentions of a rule defined at `app-3:277`. They read the scripts
`index.html` names now and take the one carrying the symbol, which survives the next relink because it asks the page
rather than a filename.

## 3. Scroll the element into view before asking about it

`content-visibility: auto` (round 9650) keeps an off-screen card out of layout, and out of the accessibility tree with
it. Round 9885 found `#lpRotBtn`, `#lpSubMinus5` and `#rpExportAll484` coming back `role: none, ignored: true` from
`getPartialAXTree` while their computed style read `display: block; visibility: visible` and no ancestor carried
`aria-hidden` or `hidden`. Scrolled into view they are ordinary named buttons. A sweep that does not scroll each
element in first reports a card it never looked at as unreachable.

## 4. Plant into a state that actually hides the thing, and prove the plant landed

A mutation has to be present in the file, on the path the test drives, and in a state that hides what the guard claims
to watch. Round 9883's first plant went into `#battStatus`, which is rendered once the controls panel is mounted, so
the guard correctly said nothing; the plant into `#installHelp`, hidden in that state, failed it at once with one write
recorded. A PASS under a mutation that did not land is not evidence either way.

## 5. A guard that passes on unpatched main is the proof the premise was false

Round 9882's label-in-name test passed on unpatched main. That is not a green to land: it says the thing the guard
claims to catch is not there. The test was deleted rather than landed as a green that proves nothing, and the figure it
produced was withdrawn.

## 6. An empty verdict is the instrument's ignorance, not the app's health

Round 9296's mutation, run during worker 8's guard audit: the first run printed no assertion at all, and it was nearly
read as a pass. The re-run produced the failure cleanly. A guard that prints nothing has said nothing. Re-run it before
recording anything, and treat silence the way a red is treated.
