# w30: dynamic content, and whether the page says what it just did

This lane measured the seam the way it is asked: what the app claims on screen, driven as a person drives it, and
whether the thing that appeared was also said. The four long-running flows the seam names - import, export, restore,
download - came back clean, and that is recorded here so nobody measures them again.

## The four long-running flows already speak, or finish before speech would help (measured 2026-12-25)

Driven on a 390x844 page with a seeded library, watching every write into a live region from the moment of the press:

- **Export backup**: 271 ms for 307 KB. Nothing is said while it runs because nothing on screen changes, and the result
  arrives in `#libBackupMsg` (`role="status"`): "Backup saved (50 queued, 1200 favourites, 0 playlists)...".
- **Import backup**: a 209 KB file carrying 2,500 new favourites applies in about half a second - the only frame gaps
  were 158-166 ms - so there is nothing to report progress about. The preview is the app's own `vpConfirm` dialog
  (`role="dialog"`, `aria-modal`, `aria-labelledby`), and the result arrives in the same status line.
- **Restore points**: saving a point answers in `#rpMsg` (`role="status"`) - "Nothing changed since the last restore
  point." - and the card's rows are rebuilt in place.
- **Downloads**: the single download and the queue write "Making the MP3... N%" and "Downloading i / n" into `#dlStatus`
  (`role="status"`); the 60-second wake lines have their own guard (round 13054).
- Also measured and clean: the dead-video check says "Checking i/n..." into `#deadChkMsg328` (`role="status"`), the clip
  recorder keeps `#clipState277` (`role="status"`), and the automatic backup toasts when it runs.

Two more sweeps came back clean and are not worth repeating: the booted page has one `h1`, 22 visible headings and no
level skip, with header/nav/main/aside/footer landmarks and no duplicate ids; and all 40 `aria-expanded` controls agree
with the visibility of the panel they name.

## The storage check answered in a place nobody hears (round w30)

`#storChkBtn` opens `#storChkPanel` and `paint()` fills it: "Used by this app: 6.8 KB (0%) of about 5 MB", "Plenty of
room.", "Biggest items:" and the five biggest stores. Measured on the base: pressing the chip wrote those sentences into
`<p class="hint">` nodes inside the panel - no live region, no `role="status"`, nothing focused - so a screen-reader user
heard the button say "expanded" and nothing about the answer they had asked for. The panel is a `role="region"` named by
its button (round 12454), which is a place to read, not an answer that is spoken; and a second press with different
numbers changed them in silence.

The repair is a live region of its own beside the chip: `#storChkSay`, `role="status"`, `aria-live="polite"`,
`aria-atomic="true"`, `sr-only`, written with the same summary sentence on every paint and only when the sentence
changes, so a re-paint of the same numbers does not speak twice. The sentence is built from the same `measure()` the
rows use, so it cannot drift from what the panel shows.

The guard (`tests/round-<N>-the-storage-check-says-its-answer.browser.cjs`) drives the chip and requires the sentence to
arrive in a live region; it is red on the base with the panel carrying the answer and an empty `said` list, and it stays
red when the one write is taken out again. Its first build read `childList` records for elements only, and a
`textContent` assignment on an empty element inserts a **text** node - so a green fix read as silence. A guard about
live regions has to accept nodeType 3.
