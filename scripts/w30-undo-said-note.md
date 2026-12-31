
## An undo note names the key that undoes it (round w30, fifteenth round)

Removing a queue row paints "Removed from queue" and an "Undo (Alt+Z)" chip. Measured on main:

- The note's words are the live region (`role=status`, `aria-live=polite`, `aria-atomic=true` - round 14030 put the region on
  the words, not the whole toast), so a screen reader hears the sentence and nothing else.
- The chip is a real button (tabIndex 0, enabled) but Tab does not reach it: from the Remove button, 40 presses did not land
  on it. It is the last element in the body; round 3494 records the same and named the key in the chip's label.
- Alt+Z is the working path: measured, the removed row came back (1 -> 2 rows).

So a keyboard or screen-reader user was told the row was removed and never learned that an undo existed or that Alt+Z reaches
it. The app already names the key in its own sentences elsewhere ("...press Alt+Z to bring it back"), so the undo note's
sentence does the same now: "Removed from queue - press Alt+Z to undo." It is one write into the live region, so there is no
second announcement; the chip keeps its label and its click, and a sighted reader learns the shortcut too.

The guard (`tests/w30-an-undo-note-names-its-key.browser.cjs`) holds: a queue removal says the key in the same sentence the
live region announces, with the region's role and the chip still intact; Alt+Z still undoes it; a history removal says it too;
the offer that survives a reload still appears after the reload and names the key; and a record older than ten minutes still
makes no offer. Red on the base ("Removed from queue" alone), green with the repair, ~41 s against a 120 s budget.

Not covered: the click path that finishes a reload undo (the app's own; this round only changes the note's words), and the
favourites removal - its list had no rows to remove on this boot, so it is unmeasured rather than assumed.
