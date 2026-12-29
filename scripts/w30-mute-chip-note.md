
## The mute chip follows the keyboard (round w30, ninth round)

A local file playing, sound on, the mute chip reading "🔊 Mute". Pressing **m** muted the file - and the chip kept reading
"🔊 Mute", with no pressed state on it at all. Measured on main: `#muteBtn` had no `aria-pressed` attribute until something
set one, and after the shortcut the file's own `muted` flag was `true` while the chip said "Mute". A screen reader user is
told the sound is on when it is off, and the press the label promises ("Mute") would actually turn the sound back on.

The chip's click handler was already fixed for a local file by an earlier round - it asks `#lpVideo`, flips that element and
paints its own label. The keyboard path never went through it: the local player's key handler did
`lpv319.muted = !lpv319.muted;` and nothing else. The volume keys have the mirror of the same hole: ArrowUp, ArrowDown, plus
and minus set `muted = false` directly, so a chip left saying "Unmute" stayed saying it after the sound came back.

One helper paints the chip from the element (label, `aria-pressed`, and the same `__ccMuteOn` notice the click path sends),
and the five key branches that change `muted` call it. The mini player's mute button follows the chip through the observer it
already has, so it comes along without a second change.

The guard (`tests/w30-the-mute-chip-follows-the-keyboard.browser.cjs`) loads the repo's two-second fixture, plays it, and
requires: "m" mutes the element and the chip is pressed and says Unmute; the second "m" brings the sound back and the chip
says Mute; muting with the chip and then pressing ArrowUp leaves the chip unpressed and saying Mute. Every step is checked
against the element's own `muted` flag, not against a label. Measured ~16 s on this box, budget 120 s. Red on the base (the
file muted, the chip still "Mute", no pressed state), green with the repair.

Not covered: the YouTube-player path already clicks the chip, so its state was right before this round and is untouched. The
system mute (the phone's own volume) and the separate volume slider labels were not measured.
