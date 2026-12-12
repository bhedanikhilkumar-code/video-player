# Lane notes: captions, settings, shortcut help, i18n

Standing rules this lane has earned the hard way. Read the one that covers
what you are about to add before you add it.

## One sentence, one writer

A sentence a person reads is a value. If more than one place writes it, the
places drift, and the drift shows up as a line that describes a state that
changed under it.

The line under the subtitle search box cost three rounds:

- round 6004: the search pass learned to add "Subtitles off", so a jump into
  hidden captions made sense.
- round 8210: pressing Enter rewrote the line as "1 / 1 match" and dropped
  that note - the second writer. `line8210()` now builds the line for both
  the search pass and the Enter key.
- round 8211: the note was only written when the search ran, so hiding the
  captions with the chip left a stale line over a blank screen. The chip now
  asks the line to rewrite itself.

A fourth writer goes through `line8210()` - not beside it. If a new way to
change what that line says appears, route it through the builder or make the
thing that changed the state call `window.__vpSubSearchRefresh8207`, and pin
the line in a browser test that drives the change rather than setting the
value.

The same test applies to any status line in these panels: one function that
builds it, every path that changes its inputs going through that function, and
a pin that drives each path.
