
## The search finds the name the list shows (round w30, eighth round)

Two links queued, neither title fetched, so both rows print the name the app builds for them: "Video aaaaaaaaaaa" and
"Video zzzzzzzzzzz". Typing "Video", "video", "VIDEO", "Vide" or "Video a" into the search box hid both rows, and the
status line - a role="status" region, so a screen reader reads it out - said **"Nothing matches. Try another word."**
about rows the list was showing at that moment. Typing the id alone (`aaaaaaaaaaa`) found them.

That is what made the cause plain: the search's match text was built in `libHay10014For` from the stored title, the
video id and the custom name. A row with no title and no custom name is named at render time instead, by `buildItem`:
`customName480(id) || item.title || (T("Video ") + id)`. The last part - the only name such a row has, and the one the
person is looking at - was never in the match text. So the fallback the row builds now joins the match text too, in the
row's own language, read outside the haystack cache because a language change swaps the word under it.

The guard (`tests/w30-search-finds-the-name-the-list-shows.browser.cjs`) takes the first word of a queued row's own
visible name, searches it, and requires both rows to stay with the line counting them ("Showing 2 of 2"); then it
searches a word no list holds and requires the line to say "Nothing matches" still, so the sentence keeps its meaning
rather than being softened. Measured ~25 s on this box, budget 120 s. Red on the base (0 rows shown, "Nothing matches"),
green after the repair.

Not covered: a title that arrives later (a fetched YouTube title, or a rename) was already in the match text, and the
same fallback is used by favourites, Watch later, history, playlists and the archive - the fix sits in the one shared
match text, so they follow, but only the queue was measured.
