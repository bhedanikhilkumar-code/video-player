
## A slider says what its number means (round w17)

The app already does this where it remembered to: the player's volume slider carries `aria-valuetext` "80%", the picture
sliders carry "100%", the dimmer carries "Off". Six did not:

| slider | what it said | what the page beside it says |
| --- | --- | --- |
| `#ambVol270` ambient volume | "50" | "50%" |
| `#ambMixVol283` mix volume | "40" | "40%" |
| `#acMix448` reference share of the blend | "50" | "50%" (its own `<output>`) |
| `#fdGain446` difference amplification | "2" | the multiplier, `2x` |
| `#miniVol` mini player volume | "80" | "80%" |
| `#wipePosition448` main side of the frame | "50" | "50%" (its own `<output>`) |

Measured on the base: 33 range sliders, 13 with `aria-valuetext`, and these six the only ones whose visible text carries
a unit the accessible value drops. One pass now paints the meaning on load, on every input, and once more when a card is
opened, because these sliders are built when their card is.

The guard drives the four it can reach. `#miniVol` needs the docked mini player and `#wipePosition448` needs two loaded
videos, so those two are named in the guard and fixed by the same pass but not asserted by it.

## Landing shape that works (2026-12-26, w17)

Three things a prep-mode landing needs, learned the hard way on this round:

- The prep must take no base argument, so `--prep 'sh scripts/slider-prep.sh'`. A prep pinned to the base the lane fetched cannot follow a tip that moves while the landing waits for the lock, and the landing dies at "the re-apply left the tree on X and the tip the lock holds is Y" with the gate and every guard already green.
- `package.json` must not be in `--files` and must not be in the patch module. Declared, the gate refuses with "declares package.json as a whole file, and the copy it carries drops a line no patch script accounts for"; dropped, the landing writes its own version and the round commits it.
- The bundle the round replaces needs its `WHOLEFILE_n = "<old bundle> <base sha256> absent"` pair in the module, or the gate refuses the removal. `scripts/mkpatch.py` writes that pair when the deleted path is passed to it as a file argument.
