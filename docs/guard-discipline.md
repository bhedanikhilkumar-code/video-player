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

## 7. The proof a click worked is the state, not the click

Round 8800 (w6) lost three probes to a click that reported success. The probe measured `getBoundingClientRect` after
`scrollIntoView`, called `mouse.click` on the centre it had just computed, and printed `hit: null` from an
`elementFromPoint` taken at the same moment. The rect had gone stale between the measurement and the click, so the press
landed on the page next to the button, the switch never toggled, and the card was then read as saying "off" while the app
had been asked nothing at all. The same probe, using the driver's own `page.click`, toggled both switches first time: it
scrolls, waits for actionability and hit-tests at the moment of the click.

The rule: the proof a click worked is the state it was supposed to change, read after the click. On a tall page, use the
driver's own click rather than a hand-computed centre. Print the before and after state of the thing the click should
have changed (round 8800 read `aria-pressed` on both chips), so a click that missed shows up as "nothing changed" and
not as the app refusing.

## 8. A surface that opens on a key is invisible to a sweep that only opens buttons

Round 9924 (w17): four sweeps of a Hindi page looked for elements that hold a video's name and carry no dir, and all four
reported their list complete. The shortcut sheet's own find box was not in the document during any of them, because the
sheet opens on pressing `?` - and a sweep that opens every `details` element and clicks nothing else never presses a
key. The field turned up only when a round set out to open the sheet on purpose.

The rule: before a sweep is called complete, list the ways the surfaces it covers come into the document - a `details`
toggle, a click, a key, a hash, a stored flag - and open one of each. A sweep reports the ground it covered, so a surface
it never opened is not a clean result; it is ground the instrument never stood on.
