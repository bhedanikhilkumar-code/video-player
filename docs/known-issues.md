# Known issues

Defects that are measured, real, and not yet fixed. Each entry carries the measurement so nobody has to take it again, and
the routes that were tried, so the next attempt starts past them.

## The daily limit card takes no taps inside full screen

`tests/round8823-fullscreen-wrapper.browser.cjs` asserts that the three surfaces the app opens during playback - the touch
lock veil, the eye break and the daily-limit card - take taps inside full screen, in both orders (the surface opened after
full screen, and the surface already open when full screen starts). The lock and the break pass in both orders since round
17300. The daily-limit card is a printed SKIP in that guard and lives here.

Measured on the tip 2026-01-01 02:47-03:00 IST, fine pointer, with the card open and then full screen started:

- the card is open, its parent is `#lpFullWrap`, and its "15 more minutes" chip has a real rect;
- `document.elementFromPoint` at that chip's centre returns the WRAPPER (`lpFullWrap`), not the chip;
- removing the card's `popover` attribute and giving it the break's `z-index` (99990) changed nothing, so this is not a
  stacking problem: the card is not laid out inside the full-screen element at all.

The fix that made the other two surfaces work (round 17300): a surface that has to take taps inside a full-screen element
leaves the browser's top layer and stays a plain fixed box inside the element. `index.html`'s `fullscreenchange` handler
hides any popover that is open and inside the full-screen element, and the app's three `showPopover` call sites (`lockVeil`,
`eyeOverlay268`, `dlimCard`) skip the top layer while `document.fullscreenElement` exists.

For the card that is not enough, and the next route is: the card is created with `popover="manual"`, and a `[popover]`
element that is never shown is `display: none` by the UA rule, so dropping the `showPopover` call leaves it unlaid out. The
card needs the ATTRIBUTE dropped while full screen is up (and put back on exit), plus whatever lays a plain fixed box out
inside the wrapper - the break does that with `position: fixed` and `z-index: 99990` and the card, in the same wrapper, does
not.

Routes that were tried and did not work, so nobody repeats them:

1. Closing and re-showing the popover in the `fullscreenchange` handler. The break stayed untappable in the second order.
2. Looking for a duplicate id (`#vpToast` had two elements under one id in round 9385). `querySelectorAll('#eyeOverlay268')`
   is 1 in the second order; the rect and the popover state read there belong to the element whose chip is on screen.
3. Dropping the card's `popover` attribute and setting `z-index: 99990` while full screen is up. The hit still lands on the
   wrapper.
