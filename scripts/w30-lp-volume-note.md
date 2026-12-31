### Round 15472 (w4, w30 kit): a picked file plays at the volume the control says

Measured on the tip before the fix, local boot, one picked file (`tests/fixtures/w17-two-seconds.mp4`):
the control (#vol) said 80% - its accessible name read "Volume: 80%" - and the picked file played at
volume 1.0. Slider moves did reach the file (ArrowDown: 79% / 0.79), so only the opening value was
missing; a reload lost it again.

Fix, in the page's own inline script (index.html, before `</body>`): on `loadedmetadata` and `play` of
#lpVideo, and on `input` of #vol, set the file's volume to the control's value. Nothing else changes:
the slider, its label, the night cap and the YouTube path are untouched.

Guard: `tests/round15472-a-picked-file-plays-at-the-volume-the-control-says.browser.cjs` - (1) opening a
file leaves the file at the volume the control says, (2) moving the slider moves the file's volume,
(3) a reload applies it again, (4) the control keeps its accessible name. Base: RED, slider 80 /
volume 1. Fixed: 80 / 0.80, 79 / 0.79, reload 80 / 0.80. ~17 s.

Shape: index.html only, no bundle rename, so it touches nothing a bundle round touches.
