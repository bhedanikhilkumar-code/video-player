## A panel that opens takes the next Tab (round w30, second half)

The storage check's repair left the same question open for every panel beside it: the chip says "expanded", the panel
is a region named by the chip (round 12454), and then the keyboard goes somewhere else. Measured on the base by opening
each pair and pressing Tab once: **10 of these 11 panels were skipped** - after "Storage check" the next Tab landed on
"Today's recap", after "Recently removed" on "Select videos" - and the one that worked, `plPastePanel`, is the one that
is inserted beside its own button rather than after the whole row. A keyboard user who opens a panel had to walk the
rest of the row before reaching what they had just opened, and a screen-reader user heard "expanded" and stayed put.

The repair focuses the panel when it opens, the way the page's own section links hand focus to the section they name
(round 11106's pattern): the panel takes `tabindex="-1"` if it has none, and focus moves to it - but only when the
person is still on the button, so a click that moved focus elsewhere is not undone. After it, the next Tab lands on
the panel's own first control in all eleven (`storMore7668`, `hxPick`, `recapBox`, `binClose`, `selSrc`, ...).

The guard (`tests/round-<N>-a-panel-that-opens-takes-the-next-tab.browser.cjs`) drives every pair the app declares and
requires the next Tab to land inside the panel that just opened; on the base it lists the ten and fails, and it is the
same list the lane measured by hand before writing it.

One thing the round does not do: it does not move the panels in the DOM. Inserting each panel beside its button would
also fix the order, and it would move markup the CSS positions; the focus hand-off changes no layout.
