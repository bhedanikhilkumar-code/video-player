
## The PIN fields show their whole label (round w30, thirteenth round)

Both PIN boxes state the rule in their placeholder and had no room to show it. Measured on main at 360, 390 and 430 wide
(rendered placeholder width against the box's text area):

| field | placeholder | needs | had |
| --- | --- | --- | --- |
| `#lockIn1` | New PIN (4-6 digits) | 143px | 64px |
| `#lockIn2` | Repeat the PIN | 109px | 64px |

On screen that reads "New PIN (4-6" and "Repeat the PI", so the 4-6 digit rule the app enforces (`/^\d{4,6}$/`) was never
visible, and the two boxes looked the same. Both are 130px wide and the app's input padding takes about 33px off each side,
which is most of the text area on a field that size.

The repair is one style rule: the two fields take the panel's width with a 10px horizontal padding. Nothing else changes.

The guard (`tests/w30-the-pin-fields-show-their-whole-label.browser.cjs`) opens the Help fold and the PIN panel so both fields
are drawn, then at 360, 390 and 430 wide measures each field's rendered placeholder against its text area and requires the two
placeholders to still state the rule and differ. Red on the base (both cut), green with the repair, ~30 s against a 90 s
budget.

Not covered, measured in the same sweep and left for their own rounds: the playlist name box (needs 176px, had 132px), the tag
box (128/64), the where box (77/53), the direct-link box (225/161 at 360) and the circuits search (278/210 at 360) also cut
their placeholder. They do not share one fix: they sit in rows of their own, and adding them to this rule collapsed the where
box to zero width in a trial, so each needs its own measurement and its own layout check.
