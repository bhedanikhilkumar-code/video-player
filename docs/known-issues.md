# Known issues

Defects that are measured, real, and not yet fixed. Each entry carries the measurement so nobody has to take it again, and
the routes that were tried, so the next attempt starts past them.

## Nothing open

The last entry here - the daily-limit card taking no taps inside a full-screen element - is closed. The card was
display:none there, not mis-stacked: it carries popover="manual", the app stopped calling showPopover inside a
full-screen element (round 17300), and #vpLimit's own rule set position and size but no display, so the user-agent
rule for a popover that is not open won. Round 17439 gives the rule a display, which is one author declaration and
outranks it; the card is only in the DOM while it is open. Its guard is
tests/round17439-the-limit-card-shows-in-full-screen.browser.cjs, and round8823 no longer prints a skip.
