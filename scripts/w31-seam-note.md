
## The big-data seam, measured: a 500-item playlist, a large import, a full store and a long session (w31, 2026-12-25)

Four questions were put to the app at 390x844 on base d76a20a2, each measured on screen rather than read from the code.
Three answers were honest; the fourth was round 14137, which is now on main.

**A 500-item playlist.** 500 files picked through `#lpFile` read "500 files chosen" and the list heads "Selected files
(500)"; the local playlist exchange saves them as a recipe of 280,039 bytes (500 names of 470 characters), says "Recipe
saved. Media files are not included.", and on reopening the same recipe with the same 500 files says "Matched: 500 / 500"
and then "Recipe restored. Press Play when ready." with 500 rows back. A recipe of 501 files is refused by name: "Invalid
playlist recipe. Use a recipe saved by this app (maximum 1 MB, 500 files)." Twelve recipe restores in a row moved the
document from 12,669 to 12,668 nodes and the heap from 28.9 MB to 30.8 MB, which is noise, not a row leak.

**A large import and export.** The app's own backup shape (`app: "hd-video-player"`, `version: 2`, 11-character ids) with
5,300 rows at 434 KB imports as "Imported 50 queued, 300 favourites and 0 playlists. Not added because the queue is full
at 50: 4950." - the rows it did not take are counted and the cap is named. With `history` rows as well: "Not added because
history is full at 20: 180. Watch later restored: 50. History restored: 20." A backup whose rows the reader cannot accept
says so with the count: "Nothing new was added to your lists - the rows it carried could not be read. Left out saved rows
it could not read: 5300." A file over 10 MB is refused with its own sentence, not the generic "could not be read" one.

**A full store.** With `vp-prefs.v1`'s write throwing `QuotaExceededError`, the Theme chip keeps the state the store
holds - it stays on "Theme: Auto" rather than repainting to a state the store never took - and the line says "Could not
save: browser storage is full or blocked. Your latest changes may be lost - export a backup." That sentence covers both
causes; the card's own storage check separates them into "full" and "blocked". A refusal forced this way is the app's
answer to a full store; a genuinely filled disk was not reached here, because 4.6 MB of chunks met `QuotaExceededError`
and a small note write still landed afterwards.

**The app-data line at big data.** "App data on this device" counted 4,194 characters on a fresh device and read "4.1 KB";
after 50 queue, 300 favourites, 50 Watch later and 200 history rows it counted 40,746 characters and read "40 KB". The
line and the store agree. 120 queue-change cycles afterwards added no characters and no keys.

**The caps the app states are the caps it keeps.** `QUEUE_CAP = 50` with 171 uses, Watch later 50, a named playlist 50,
history 20 by default (20/50/100/200 in prefs), the archive 200, a video's moments 30, loops 200 videos, the offline shelf
by its own limit. Every refusal measured above names the cap it hit rather than a generic "full".

What is left for the next lane: the recipe at exactly 1 MiB (the message says "1 MB", the check is 1,048,576 bytes - the
same unit the app prints elsewhere), and a long real playback session, where this pass measured restores rather than
playback.

**The one answer that was not honest.** A save that could not start answered with the clipboard sentence instead of the
save one; round 14137 gave those twelve catches "Could not save the file. Try again.", the sentence the app already
translates, and this record quotes it so the next lane can tell the two apart.
