# Lane notes: the playlists card end to end

This lane owns the playlists card: create, rename, the order of the playlists and the order of the rows inside one, the
`.m3u` import, and what a playlist does when a row in it is unavailable. Rounds are numbered 98xx.

## What each surface promises, driven on 2026-12-16 on base 74dee87a, and the guard that pins these readings was re-run green on the base this note landed against

Driven in a browser on a seeded store, reading the card's own status line (`#plMsg`), its toast and the store, not the
code. Every sentence below is the app's, quoted from what it printed.

- **Create** (`#plName` + `Save queue as playlist`). With a queue it says `Saved "Alpha" with 1 video.`; an existing
  name asks `A playlist named "Alpha" already exists. Replace it with the current queue?` before replacing; an empty
  queue says `The queue is empty. Add some videos to the queue first.`; no name says `Type a name first, for example
  Study.` A refused write shows the storage line and the save sentence is suppressed (round 7345/7425), and the name
  box is cleared either way.
- **Rename** (`More ▾` then `Rename`, which opens `#vpAskBg` with `New name for this playlist`). Saving says
  `Renamed.` and the card, the store and the `#plPick` "choose a playlist" select all follow the new name. A name
  another playlist already holds is refused with `You already have a playlist named "Beta".` - case-insensitively,
  because `plFind` lowercases. A locked playlist refuses with `This playlist is locked. Unlock it with the Lock chip on
  the playlist.`
- **Playlist order** (`Sort: Newest` / `Sort: A to Z` / `Sort: Recent`, plus `To top`). `To top` on a playlist that is
  already at the highest place it can reach says `This playlist is already first.`; after moving it says
  `Moved to the top: "X".` and adds `Sort is A to Z, so the new order shows when you switch Sort back to Newest.` when
  that is true. Both are honest as measured.
- **Row order** (`🎬 Videos (N)` opens `div.plv-row`s, each with `▲`, `▼` and `✕`). The arrows say nothing at all; the
  move is the row on screen. This is where round 9804 found a defect, below.
- **`.m3u` import** (`Import playlist`, `#plImportFile`). Measured on a file with a header, `#PLAYLIST:Trip`, four
  `#EXTINF` titles, two watch/youtu.be links, one repeat of the first link, one Windows path and one plain sentence:
  `Imported playlist "Trip" with 3 videos. 2 lines were not YouTube links - skipped.` The repeat was dropped and is not
  counted anywhere. The JSON reader on the same card counts repeats (`rows were not videos or were repeats - skipped.`,
  round 7339), so the two halves of one chip disagree about what a dropped row is. Cap sentences are present and
  correct: `A playlist holds up to 50 videos - the other N were left out.` A file with no link says `That file had no
  YouTube links.`; a JSON backup says `That file is a full backup. Use Import backup above to restore it.`
- **A row that is unavailable**: not measured yet, and it cannot be measured the way the rest was. The test harness
  aborts every request that leaves the page, so every embed fails identically and an unavailable video cannot be told
  apart from a blocked network. The code path that matters is round 293's auto-skip on an embed error and round 541's
  `Play next in queue` chip; both were read, neither was driven. Next candidate for this lane.

## Round 9813: a filtered row moved past a row the filter was hiding

**What was false.** With the playlist's own search box filtering the rows, `▼` moved the row to `i + 1` in
`pl.items` - the storage index - so a row whose next neighbour was hidden swapped places with an invisible row. The
list on screen did not change: the number went `1.` to `2.` and the two visible rows kept their order. Measured on a
playlist of `Red apple`, `Blue sky`, `Green apple` with the search set to `apple` (rows 1 and 3 shown, `Blue sky`
hidden): one `▼` on the first visible row left the visible list as `Red apple, Green apple` while the store became
`Blue sky, Red apple, Green apple`. A second press then swapped the two apples, so the first press was not a no-op
either - it rewrote the saved order behind an unchanged screen.

**What is true now.** The arrow's target is the next row the filters are showing (`__plLenOk304`, `__plTxtOk305`,
`__plWatOk306`), and the arrow is off when there is no such row that way. One press now swaps the two rows the person
can see, the hidden row keeps its place (store `Green apple, Blue sky, Red apple`), `▼` on the last visible row is
disabled, and with no filter on nothing changes because the next row the filters show is the next row.

**Why the target is worked out at press time.** The first attempt computed it when the box was built, and the test
stayed red against the fixed file: the search box hides rows by setting `display:none` without rebuilding the box, so
a target fixed at build time is the hidden one. Worth knowing for anything else added to a `plv-row`.

Test: `tests/round9804-a-filtered-playlist-row-moves-among-the-rows-it-shows.browser.cjs` - red on the base at the
first swap assertion, green now. Witnesses run on the patched tree: round7465, round7360, round7372, round7339 (all
green), and `scripts/ci-static.test.cjs` 125/125.

## Measured, not fixed: a box rebuilt while the search is on cannot be cleared

The search box's own handler only toggles `display` on the rows already built, and `plvPaint` skips a row the filters
hide. So after any re-render with a search on - a row move, a `✕`, a rename, anything that calls `renderPlaylists` -
the box holds only the matching rows, and clearing the search in place cannot bring the others back: measured
`rowCount` 2 after clearing `apple` on the three-row playlist above. The card's own sentence in that state is
`No video in this playlist matches the search - clear the search to see them all.`, which is then false. The way out
is to close and reopen `🎬 Videos`, which rebuilds the box. Candidate for the next round: either build every row and
let the filter toggle display, or repaint the box when the search changes.

## Traps for the next person

- `plv-row` is a `div`, not an `li`, and the numbers are storage positions, not visible positions. Asserting the
  visible order means filtering `.plv-row` by `style.display`.
- The `▲`/`▼` buttons are `arrows[0]` and `arrows[1]` of `.plv-acts`; `✕` is `arrows[2]`.
- `#plImportFile` is a hidden file input: `setInputFiles` drives it as a person does, no clicking the chip needed.
- A clone with `--filter=blob:none` takes about 7 seconds here; the full clone does not return inside the bash limit.
- `scripts/ci-static.test.cjs` needs `acorn` in the worktree (`npm install --no-save acorn@8`), or the package build
  step inside it fails with the stripper's message and reads like a static-rule failure.
- Pre-existing red found while running witnesses, not this lane's: `round5635-playlist-card-says-why-it-is-empty`
  expects `Showing 1 of 2 matching rows. · Queue 1` and the app prints `Showing 1 of 2 · Queue 1`. It is red on the
  base too, so a sentence moved without its pin.
