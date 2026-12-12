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

## A new store rides four lists

This app keeps four hand-written lists for a saved store: the backup's export
keys, the restore's accept list, the storage panel's names, and the Reset all
settings list. A store in three of them and not the fourth is a defect that
looks like a feature.

The reset list is the one that goes stale most quietly, because the dialog
promises the whole class out loud. Round 8156 found a subtitle-timing store
missing from all four; round 8212 found the seven sort memories from rounds
5645-5655 missing from the reset list only, so "Reset all settings" left every
list sorted the way it had been left while the dialog named "list sort orders".

When you add a store, add it to all four in the same commit, and pin the reset
by driving it: seed the store, click the chip, confirm the dialog, wait for the
reload, read the store back. A pin that reads the list instead of driving the
chip agrees with itself.

The standing check for that direction is `tests/round8269-every-reset-setting-rides-the-backup.test.cjs`:
it reads the reset list and the export arrays out of `index.html`, exempts the stores exported under
another name with a reason each, and fails on a store the reset clears that no export names. Add your
store's exemption there with its reason, or it will be reported as lost.

## The language sweep

`tests/round9155-visible-english-leaves.test.cjs` loads the page in Hindi and in Gujarati and reports
any element **on screen** whose visible text still holds two or more Latin words. Requiring a rendered
rect is what turns it from a list of suspicions into a list of defects: the first version of this sweep
flagged 22 elements and all but one were invisible.

Legitimate English lives in `tests/visible-english-allow.cjs`, one entry per word with its reason - a
value a person types or reads literally (a URL, a file's column names, a key name, a unit) or a brand.
Add an entry only when the reason fits one of those; if the word is a sentence, translate it instead.

The guard runs a negative control first, so a detector that stopped seeing English cannot pass by
finding nothing, and it was checked against the commit before round 9154, where it reports the storage
hint - the defect that round fixed.

## Before you build a control, grep the words it would say

A string with a translation row is a fact that already has a home. Round 9157 nearly shipped a second
size control for the own subtitle line: the row was written, the store was added to the four lists, and
the translation gate failed because "Own subtitle size" already had a row with different words - the
control has existed since round 329 and works. One `grep '"The words it would say"' index.html` costs a
minute and answers "does this already exist" before a branch exists to throw away.

## The merge API's two tells, both seen in one evening

A merge call is not a merge. Twice in one evening a `PUT .../pulls/N/merge` returned no error body and
left the pull request open: once with an empty response, once with "Base branch was modified" because
another lane merged while the pull request was being opened. Both times the retry merged cleanly.

The tell is always the same pair: the call's own message, then `merge^2` against your head. A merge
commit on `origin/main` whose second parent is not your head is somebody else's merge, and reading
`origin/main` alone cannot tell the difference. Retry the call, then prove it with the four checks.
