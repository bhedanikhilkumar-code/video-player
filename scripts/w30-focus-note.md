### Round <N> (w30): dismissing a note or a card leaves the keyboard where it was

Measured on the tip, 390x844, local boot, tour suppressed. The closable things were driven from
the keyboard:

- The dialog (#secAllDlg, opened by #secAllOpen) is fine: focus moves into it (#secAllClose) and
  both its own Close button and Escape hand it back to the opener.
- A toggle chip (simpleModeBtn) and a list chip (#contSortBtn "Sort: Newest" -> "Sort: Almost
  done") are fine: focus stays on the chip and its accessible name follows the new state.
- The note (#vpToastClose, a real <button>) and the tips card (#tipHideBtn, "Hide tips for today")
  were not. A keyboard user on a control activates them and focus falls to <body>, because the
  control that had focus is removed with the thing it dismissed - the next Tab starts at the top
  of the page.

Fix, in the page's own inline script (index.html, before `</body>`): keep a short stack of the
elements focused outside a note, and after a button is used, if focus has landed nowhere, put it
back on the most recent element that is still visible. The check runs over a few beats because the
container is repainted and a queued note may take the dismissed one's place; it acts only when
focus is actually unusable, so a dialog that hands focus back itself, and an ordinary repaint, are
left alone. The button that hid its own card is no longer visible, so it is skipped.

Guard: `tests/round<N>-dismissing-a-note-leaves-the-keyboard-where-it-was.browser.cjs` - two
cases, each standing on a stable control first: (1) raise a note, focus its close button, press
Enter; (2) focus the tips card's hide button, press Enter. After each, focus must be back on the
control the user was on, visible, and not on the page body. Base: RED (focus on body, first case).
Fixed: both cases back on the control. ~23 s.

Shape: index.html only, no bundle rename, so it touches nothing a bundle round touches.
