# Guards whose pinned sentence carries a number or advice

Built 2027-01-01 by lane w2 from the suite as it stood on origin/main. 275 test files pin a whole
sentence that carries a count, a refusal or a piece of advice. Those are the pins that break when
the app rewords a sentence - tonight 8974, 8978, 9003 and 9002 all broke exactly this way, and each
was fixed on failure by pinning the shape instead.

Do not convert them blind. Fix on failure. This list is so the next lane looks here first.

## round10054-an-empty-playlist-is-not-a-missing-one.browser.cjs
- (count) `No playlist has any videos yet.`

## round10101-the-reload-swaps-the-bundle-and-drops-the-old-cache.browser.cjs
- (advice) `A new version is ready - reload the page to use it.`

## round10102-a-saved-offline-copy-plays-without-the-network.browser.cjs
- (advice) `Opened offline copy. Press Play if playback does not start.`

## round10490-a-device-file-gets-the-cards.browser.cjs
- (count) `Load a video first, then write a note.`
- (count) `Write a note for this video...`

## round10507-the-update-chip-says-what-the-check-found.browser.cjs
- (advice) `A new version is ready - reload the page to use it.`

## round10705-the-still-watching-count-restarts-after-keep-watching.browser.cjs
- (count) `Keep watching plays the third video`

## round10714-the-countdown-and-the-sleep-timer-in-order.browser.cjs
- (advice) `Sleep timer finished - paused. Press Play to continue.`

## round10734-the-rest-card-and-a-pause-made-during-the-break.browser.cjs
- (count) `Rest a little - the video waits paused.`

## round10735-im-back-starts-nothing-when-the-break-paused-nothing.browser.cjs
- (count) `Rest a little - the video waits paused.`

## round10757-the-break-keeps-its-clock-across-a-reload.browser.cjs
- (count) `Rest a little - the video waits paused.`

## round11200-the-lock-and-favourite-notes-name-the-video.browser.cjs
- (count) `Lock in the queue: Video E`
- (count) `Add to favourites: Video E`

## round11240-the-keep-next-ten-undo-keeps-a-row-another-tab-queued.browser.cjs
- (count) `Keep next 10 leaves the playing row and the next ten (note: "`

## round11246-three-passport-refusals-say-which.browser.cjs
- (count) `That file is too big to be a video passport. Pick the passport file, not the video.`
- (count) `That file is not a video passport - pick the file the passport was saved as.`
- (count) `That file is not a video passport from this app - pick the file the passport was saved as.`

## round11247-subscriptions-empty-is-not-unreadable.browser.cjs
- (refusal) `Could not read that file - pick it again.`
- (advice) `That file was read but has no channels in it - pick subscriptions.csv from a Google Takeout export.`

## round11248-bookmarks-empty-is-not-unreadable.browser.cjs
- (refusal) `Could not read that file - pick it again.`
- (advice) `That file was read but has no links in it - pick the bookmarks file you exported.`
- (refusal) `Could not read that file - pick it again.`

## round11269-too-big-says-what-to-do.browser.cjs
- (advice) `That file is too big (100 KB at most) - pick a smaller text file.`

## round11322-the-undo-restores-in-the-three-press-guard.browser.cjs
- (advice) `PROBE the Undo clicks in the three-press file: `

## round11362-a-chip-tap-paints-one-list.browser.cjs
- (count) `Recently watched lost rows: `

## round11363-removing-a-row-paints-one-list.browser.cjs
- (count) `Recently watched lost rows: `

## round11372-saving-a-history-row-paints-two-lists.browser.cjs
- (count) `Recently watched lost rows: `

## round11809-the-search-box-finds-what-it-says-it-searches.browser.cjs
- (refusal) `Nothing matches. Include notes is off, so your notes were not searched.`
- (refusal) `Nothing matches. Try another word.`
- (count) `Nothing saved yet to search. Save a video link to your library - local files stay on this device.`

## round12471-removing-a-queue-row-paints-the-queue.browser.cjs
- (count) `Recently watched lost rows: `

## round12473-the-second-tap-says-what-it-costs.browser.cjs
- (advice) `Tap again to clear for good`

## round12481-marking-watched-paints-two-lists.browser.cjs
- (count) `Recently watched lost rows: `

## round12487-the-restore-points-clear-says-what-goes.browser.cjs
- (advice) `Tap again to clear for good`

## round12547-the-file-player-keys-are-in-the-sheet.browser.cjs
- (count) `O still lights its link row (sc27)`

## round12560-the-continue-card-brings-a-library-video-back.browser.cjs
- (count) `Continue must open the video again: `

## round12565-lane13-search-finds-rows-across-the-lists-and-clears-back.browser.cjs
- (count) `Showing 4 of 8 videos · Queue 1 · Watch later 1 · Favourites 1 · History 1`
- (refusal) `Nothing matches. Try another word.`
- (count) `Showing 3 of 8 videos · Watch later 1 · Favourites 1 · History 1`

## round12566-lane13-a-scoped-search-offers-the-way.browser.cjs
- (refusal) `Nothing in this list. Use Search all lists to find the matches.`
- (count) `Showing 1 of 8 videos · History 1`
- (refusal) `Nothing matches. Try another word.`

## round12569-lane13-a-filter-dead-end.browser.cjs
- (refusal) `Nothing matches while these filters are on.`
- (count) `Showing 1 of 2 videos · Favourites 1`

## round12660-clearing-a-recovered-copy-says-what-it-is.browser.cjs
- (advice) `Tap again to clear for good`

## round12746-the-remembered-videos-list-holds-the-speed-memory.browser.cjs
- (count) `Forget everything is offered once the card has a row`

## round12747-the-countdown-survives-removing-the-playing-row.browser.cjs
- (count) `Video B, the middle row, is playing (`

## round12775-lane13-the-gone-video-panel-says-what-happened.browser.cjs
- (count) `Retry is withheld, because retrying a deleted video cannot help`

## round12857-the-check-ends-its-own-request.browser.cjs
- (refusal) `Could not check. Try again.`

## round12924-the-chapters-paste-counts-the-times-it-already-had.browser.cjs
- (refusal) `No new moments were added. 3 skipped: already in the list.`
- (refusal) `No new times found - write lines like 1:23 Chorus.`

## round12955-the-own-subtitle-row-says-the-previous-file-is-kept.browser.cjs
- (refusal) `No subtitle lines found in that file.`

## round12964-the-folder-card-stops-matching-a-file-that-is-not-in-front.browser.cjs
- (count) `Choose a video to match subtitles.`

## round13018-the-history-clear-names-the-pin.browser.cjs
- (count) `Every finished row is pinned - unpin one first.`
- (count) `No finished videos in history.`

## round13020-the-queue-clear-watched-names-the-lock.browser.cjs
- (count) `No watched videos before the current one.`

## round13029-the-queue-dedupe-names-the-pinned-copy.browser.cjs
- (refusal) `No duplicates in the queue.`

## round13147-a-build-that-renamed-only-app-4-is-an-update.browser.cjs
- (refusal) `Could not reach the server.`

## round13217-the-sleep-sentence-waits-for-the-player.browser.cjs
- (advice) `Sleep timer finished - paused. Press Play to continue.`

## round13232-hide-shorts-leaves-the-clip-out-of-watch-later.browser.cjs
- (count) `Watch later does not show both videos with the chip off`

## round13251-hide-shorts-leaves-the-clip-out-of-favourites.browser.cjs
- (count) `Favourites does not show both videos with the chip off`

## round13251-hide-shorts-leaves-the-clip-out-of-history.browser.cjs
- (count) `History does not show both videos with the chip off`

## round13254-pick-many-on-continue-watching-marks-rows.browser.cjs
- (count) `Continue watching does not hold the two seeded rows`

## round13254-watch-later-fold-shows-every-saved-row.browser.cjs
- (count) `Watch later shows the first thirty rows with the fold closed`

## round13267-pick-many-on-favourites-marks-rows.browser.cjs
- (count) `Favourites does not hold the 3 seeded rows`

## round13267-pick-many-on-watch-later-marks-rows.browser.cjs
- (count) `Watch later does not hold the 3 seeded rows`

## round13303-the-banner-names-the-bundle-and-repairs.browser.cjs
- (refusal) `Could not download a valid app copy. Your previous saved page was kept. Check the connection and try again.`

## round13319-pick-many-on-a-playlist-marks-rows.browser.cjs
- (count) `The playlist does not hold the 3 seeded rows`

## round13319-pick-many-on-history-marks-rows.browser.cjs
- (count) `Recently watched does not hold the 3 seeded rows`

## round13586-one-sleep-timer-at-a-time.browser.cjs
- (count) `Will stop after 1 more video`
- (count) `Will stop after 2 more videos`

## round13603-stop-at-end-is-the-timer-its-sentence-names.browser.cjs
- (count) `Stops at the end of this video.`

## round13664-the-drift-off-sound-starts-whichever-way-the-timer-pauses.browser.cjs
- (count) `Stopped at the end of the video (sleep timer).`

## round13713-a-hidden-overlap-chip-carries-no-zero-count-action.browser.cjs
- (count) `Remove 1 queued video from Watch later`

## round13731-queue-left-follows-the-queue-it-promises.browser.cjs
- (count) `Will stop after 3 more videos`
- (count) `Will stop after 2 more videos`
- (count) `Will stop after 1 more video`

## round13735-the-app-player-starts-the-drift-off-sound.browser.cjs
- (count) `Stopped at the end of the video (sleep timer).`

## round13738-resuming-playback-stops-the-drift-off-sound.browser.cjs
- (count) `Stopped at the end of the video (sleep timer).`

## round13831-restore-names-rows-it-could-not-read.browser.cjs
- (count) `Lists restored. Left out saved rows it could not read: 4.`

## round14183-open-does-not-repaint-the-library.browser.cjs
- (count) `Favourites shows the same videos but not the same nodes, so it was rebuilt`
- (count) `Watch later shows the same videos but not the same nodes, so it was rebuilt`

## round14220-the-notes-bar-runs-and-a-late-undo-says-so.browser.cjs
- (count) `Alt+Z on a live note still puts the row back: `

## round14290-the-list-numbers-step-aside.browser.cjs
- (count) `Only unwatched leaves the two unfinished Watch later rows: `

## round14322-history-row-focus.browser.cjs
- (count) `Recently watched painted 20 rows: `
- (count) `Recently watched still shows 20 rows`

## round14423-a-search-and-a-filter-together-print-the-numbers-on-the-screen.browser.cjs
- (count) `Showing 6 of 6 videos · Watch later 3 · History 3`
- (count) `Showing 3 of 3 videos · Watch later 3`

## round14423-a-zero-result-says-which-kind-of-empty-it-is.browser.cjs
- (refusal) `Nothing matches. Try another word.`
- (refusal) `Nothing in this list yet. Clear the search to see how to fill it.`
- (refusal) `Nothing matches. Try another word.`

## round14453-untouched-note-cannot-overwrite.browser.cjs
- (advice) `A is still focused but did not type`

## round14496-a-clearing-a-big-list-does-not-build-a-bin-of-thousands.browser.cjs
- (count) `Undo brought a row back twice`

## round14740-the-builder-preview-follows-the-lists.browser.cjs
- (count) `Apply must leave the one row the count promised - it left `

## round14753-the-remembered-line-follows-a-live-change.browser.cjs
- (count) `CC is remembered for this video`

## round14771-auto-lyrics-names-the-missing-title.browser.cjs
- (count) `B: with a video open the Auto chip is usable`
- (count) `A: with no video the Auto chip is disabled, so no tap can say the wrong thing`
- (count) `A: with no video loaded the old sentence is the one said, got: `

## round14868-the-finder-summary-puts-its-counts-where-each-language-puts-them.browser.cjs
- (count) `English says Showing 1 of 51 (`

## round14907-every-export-that-saves-the-card-names-the-filter.browser.cjs
- (count) `History saved as a text file 1 of 2 videos - your search and filters narrow the file.`

## round14912-lines-follow-every-filter.browser.cjs
- (count) `Only unwatched leaves one Watch later row: `

## round14958-finished-line-follows-every-filter.browser.cjs
- (count) `Only unwatched leaves two rows: `

## round15003-the-continue-watching-playlist-follows-the-card.browser.cjs
- (count) `The filters hide every video - nothing to save.`
- (count) `No unfinished videos with a saved position yet.`

## round15009-the-continue-copy-follows-the-search.browser.cjs
- (count) `The filters hide every video - nothing to save.`

## round15042-the-queue-unfinished-chip-follows-the-card.browser.cjs
- (count) `The filters hide every video - nothing to save.`
- (count) `No unfinished videos to add to the queue.`

## round15043-search-summary-follows-a-queue-undo.browser.cjs
- (count) `Undo puts the row back in the store: `

## round15049-add-all-follows-the-search.browser.cjs
- (count) `Add all adds no hidden history video, got: `
- (count) `Play all puts no hidden history video in the queue, got: `
- (count) `Add all adds no hidden Watch later row, got: `

## round15058-undo-puts-the-counts-back.browser.cjs
- (count) `Undo puts the row back in the store: `

## round15066-the-day-chips-follow-the-search.browser.cjs
- (count) `The filters hide every video - nothing to save.`

## round15082-a-search-that-hides-every-playlist-says-so.browser.cjs
- (refusal) `No playlist matches this search.`

## round15093-the-favourites-text-file-says-what-it-left-out.browser.cjs
- (count) `Favourites saved as a text file 1 of 3 videos - your search and filters narrow the file.`

## round15124-the-history-cap-line-says-where-the-older-rows-are.browser.cjs
- (count) `History holds the last 20 videos - older ones are dropped.`
- (count) `History holds the last 20 videos - 380 older entries stay on this device and are not shown.`
- (count) `History holds the last 20 videos - 380 older entries stay on this device and are not shown.`

## round15201-dock-queue-chips-say-which-video.browser.cjs
- (count) `That was the last video in the queue.`

## round15292-the-watch-later-chips-name-the-search-that-hides-them.browser.cjs
- (count) `The filters hide every video - nothing to save.`
- (count) `The filters hide every video - nothing to save.`

## round15540-the-history-copy-carries-the-whole-history.browser.cjs
- (count) `Copy list hands over the whole history the card says it keeps, not the rows it draws: `

## round15559-the-empty-bin-does-not-deny-the-removal.browser.cjs
- (count) `Undo puts both rows back: `

## round16090-the-card-names-a-shared-download.browser.cjs
- (count) `Same download as another row`

## round16121-the-import-advice-follows-its-reason.browser.cjs
- (count) `Watch later takes one row and stops at its cap: `

## round16168-a-finished-video-is-watched-wherever-it-sits.browser.cjs
- (count) `A: the two finished rows leave the queue: `
- (count) `B: the two rows above the playing one leave: `

## round16278-clear-today-keeps-the-rows-the-size-set-aside.browser.cjs
- (count) `Clear everything empties the store even when it holds a row this tab never drew: `

## round16326-the-bulk-snooze-and-wake-say-what-they-did.browser.cjs
- (count) `Snooze all is offered while rows are due`
- (count) `Wake all is clickable once rows are snoozed`

## round16345-escape-leaves-pick-mode-and-says-so.browser.cjs
- (advice) `Escape leaves pick mode: the chip really turned off, got `

## round16361-the-media-shelf-says-what-it-needs.browser.cjs
- (count) `Save with an empty field added a row: `

## round16424-a-removed-waiting-row-still-says-what-waits.browser.cjs
- (count) `A: one row is left on screen`
- (count) `A: one row is left in the store`
- (count) `B: no row is left on screen`

## round16484-done-leaves-pick-mode-and-says-so.browser.cjs
- (advice) `Done leaves pick mode: the chip really turned off, got `

## round16514-the-search-line-counts-playlists-as-playlists.browser.cjs
- (count) `Showing 1 of 2 playlists · Playlists 1`
- (count) `Showing 1 of 3 videos · Favourites 1`
- (count) `Showing 1 of 1 video and 1 of 2 playlists`

## round16538-w17-the-armed-clear-keeps-the-keyboard.browser.cjs
- (advice) `Tap again to clear Saved moments (vp-marks.v1)`
- (advice) `Tap again to clear Saved moments (vp-marks.v1)`

## round16765-the-auto-dim-veil-follows-playback.browser.cjs
- (count) `B: it dims while the video plays: `
- (count) `C: the video is still paused for this case: `

## round16820-the-videos-chip-names-its-count.browser.cjs
- (count) `Videos (2): Show the videos in this playlist: Mix`
- (count) `Show the videos in this playlist`
- (count) `Videos (2): Hide the videos in this playlist: Mix`

## round16830-a-count-keeps-its-bracket.browser.cjs
- (count) `Videos (2) - Show the videos in this playlist: Mix`
- (count) `Clear queue - Empty every waiting video`

## round227939-passport-read-failure-says-so.browser.cjs
- (refusal) `Could not read that file - pick it again.`

## round3238-blank-screen-keys.browser.cjs
- (advice) `Space wakes the screen like a tap`

## round3420w4-checkbox-label-targets.browser.cjs
- (advice) `Bigger tap targets is off again`

## round3438w4-dock-shows-local-file.browser.cjs
- (count) `Enter a link above to play a video here`
- (count) `Enter a link above to play a video here`
- (count) `Enter a link above to play a video here`

## round3482-unwatched-video-row-says-so.browser.cjs
- (count) `Hindi ranks the one video, got `
- (count) `Gujarati ranks the one video, got `

## round3485-total-line-no-zeros.browser.cjs
- (count) `Total watched: 10 min \u00b7 1 video`
- (count) `Total watched: 15 min \u00b7 2 plays \u00b7 1 video`

## round445-compare-sleep.browser.cjs
- (count) `Sleep timer must also stop an independent reference video`

## round446-focus-reference.browser.cjs
- (count) `Focus break must pause an independent reference video`

## round446-idle-lock.browser.cjs
- (count) `Watching a reference video must not count as an idle paused session`

## round448-mini-dialog.browser.cjs
- (count) `A pending Save/Cancel must prevent a newer video popover above it`

## round487-builder.browser.cjs
- (count) `No saved video matches these rules. Change one, or reset the builder.`

## round508-switcher-close.browser.cjs
- (count) `Enter on Close started video`

## round5551-search-all-lists-chip.browser.cjs
- (refusal) `Nothing in this list. Use Search all lists to find the matches.`
- (refusal) `Nothing matches. Try another word.`

## round5552-arch-shelf-hides-when-nothing-matches.browser.cjs
- (refusal) `Nothing matches. Try another word.`

## round5554-voice-search-keeps-the-summary.browser.cjs
- (refusal) `Nothing matches. Try another word.`
- (refusal) `Nothing in this list. Use Search all lists to find the matches.`

## round5556-length-filter-dead-end.browser.cjs
- (refusal) `Nothing matches while these filters are on.`

## round5557-chip-only-when-a-match-exists.browser.cjs
- (refusal) `Nothing matches. Try another word.`
- (refusal) `Nothing in this list. Use Search all lists to find the matches.`

## round5576-no-retry-for-an-empty-file.browser.cjs
- (advice) `This file is empty (0 bytes). Choose another file.`

## round5594-circuit-search-separates-fields.browser.cjs
- (refusal) `No circuits match this search.`

## round5602-watch-later-combined-empty.browser.cjs
- (count) `No saved videos match these filters: Only unwatched and Hide shorts. Turn one off to see the full list.`

## round5608-grouped-favourites-filter-empty.browser.cjs
- (count) `No saved videos match these filters: Hide shorts and Only rated. Turn one off to see the full list.`

## round5618-enter-opens-the-top-match.browser.cjs
- (count) `Enter opens the Continue watching row above the history row ("`
- (count) `Enter opens the playlist row above the queue row ("`

## round5631-list-heading-follows-the-search.browser.cjs
- (refusal) `Nothing matches. Try another word.`

## round5633-nothing-saved-yet-to-search.browser.cjs
- (refusal) `Nothing matches. Try another word.`
- (refusal) `Nothing in this list yet. Clear the search to see how to fill it.`

## round5634-queue-filter-hides-the-search-match.browser.cjs
- (refusal) `Nothing matches while these filters are on.`
- (count) `Showing 1 of 3 matching rows. \u00b7 Queue 1`
- (refusal) `Nothing matches while these filters are on.`

## round5635-playlist-card-says-why-it-is-empty.browser.cjs
- (refusal) `No playlist matches this search.`
- (count) `Showing 1 of 2 \u00b7 Queue 1`
- (count) `Showing 1 of 2 \u00b7 Playlists 1`

## round5636-no-word-to-try.browser.cjs
- (count) `Showing 2 of 2 matching rows. \u00b7 Queue 1 \u00b7 Favourites 1`
- (count) `Nothing saved yet to search. Play or save a video first.`

## round5637-builder-count-follows-the-filters.browser.cjs
- (count) `Showing 2 of 3 matching rows. \u00b7 Queue 1 \u00b7 Favourites 1`

## round5639-no-match-names-the-notes-setting.browser.cjs
- (count) `Showing 1 of 2 matching rows. \u00b7 Favourites 1`
- (count) `Showing 1 of 2 matching rows. \u00b7 Favourites 1`

## round5640-notes-line-sees-playlists-too.browser.cjs
- (count) `Showing 1 of 2 matching rows. \u00b7 Playlists 1`
- (count) `Showing 1 of 2 matching rows. \u00b7 Favourites 1`

## round5644-recent-searches-keep-the-real-one.browser.cjs
- (count) `Showing 1 of 2 matching rows. \u00b7 Favourites 1`

## round5658-playlist-filters-do-not-hide-each-other.browser.cjs
- (refusal) `No playlist matches both the search and the find box.`

## round5665-filters-say-they-are-what-hid-the-match.browser.cjs
- (refusal) `Nothing matches. Try another word.`
- (count) `Showing 1 of 2 matching rows. \u00b7 Favourites 1`
- (refusal) `Nothing matches while these filters are on.`

## round5669-match-chips-follow-the-shown-rows.browser.cjs
- (count) `Showing 2 of 2 matching rows. \u00b7 Favourites 2`
- (count) `Queue matches queues exactly the rows on screen (`

## round5733-playing-line-follows-pause-and-end.browser.cjs
- (advice) `Source reloaded. Press Play when ready.`

## round5769-queued-failure-card.browser.cjs
- (advice) `This media link could not play. Choose another link or use Media queue recovery.`

## round5844-each-selected-file-can-be-removed.browser.cjs
- (count) `Enter a link above to play a video here`

## round585-stereo.browser.cjs
- (refusal) `No finite stereo pairs to compare.`

## round5902-subtitle-needs-video.browser.cjs
- (count) `Load a video first, then add its subtitles.`

## round5916-stats-time-note-hi.browser.cjs
- (count) `Counts watch time while a video plays. On this device only.`
- (count) `Counts watch time while a video plays. On this device only.`

## round6053-helpfinder-ctrlk-english.browser.cjs
- (count) `English finds the Ctrl+K row, got: `
- (count) `Hindi finds the Ctrl+K row by its English words, got: `
- (count) `Gujarati finds the Ctrl+K row by its English words, got: `

## round6056-keyecho-two-meanings.browser.cjs
- (count) `V lights its cap in the file-player row, got: `

## round6104-link-only-settings-labels-say-so.browser.cjs
- (count) `Back button returns to the previous video (with a link open)`
- (count) `Previous restarts the video first (with a link open)`

## round7359-bin-empty-undo.browser.cjs
- (count) `Undo brings every row back: `

## round7620-week-recap-day-without-videos.browser.cjs
- (count) `Friday, May 14 - 10 min, 2 videos`

## round780-download-lifecycle.browser.cjs
- (refusal) `Could not prepare reference JSON. Existing reference unchanged.`

## round780-download.browser.cjs
- (refusal) `Could not prepare reference JSON. Existing reference unchanged.`

## round781-comparison-i18n.browser.cjs
- (refusal) `Could not prepare comparison CSV. You can still review the comparison text.`

## round781-comparison-lifecycle.browser.cjs
- (refusal) `Could not prepare comparison CSV. You can still review the comparison text.`
- (refusal) `Could not prepare comparison CSV. You can still review the comparison text.`

## round785-i18n.browser.cjs
- (advice) `Stereo-difference export needs a stereo source. Choose left, mono or original channels.`

## round786-i18n.browser.cjs
- (advice) `Swapped-stereo export needs a stereo source. Choose left, mono or original channels.`

## round791-i18n.browser.cjs
- (advice) `Stereo balance needs a two-channel output. Choose source or swapped stereo, or keep stereo balance.`

## round792-i18n.browser.cjs
- (advice) `Single-side polarity needs stereo output. Choose source or swapped stereo, or keep output polarity.`

## round793-i18n.browser.cjs
- (advice) `Stereo balance needs a two-channel output. Choose source or swapped stereo, or keep stereo balance.`

## round808-control.browser.cjs
- (advice) `Choose a valid range to see its duration.`

## round808-lifecycle.browser.cjs
- (advice) `Choose a valid range to see its duration.`
- (advice) `Choose a valid range to see its duration.`
- (advice) `Choose a valid range to see its duration.`

## round813-control.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round813-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round814-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round8141-caption-key-toggles-own-subtitles.browser.cjs
- (count) `C turns the own subtitles off, as the row says`
- (count) `C turns them back on, as the row says - and without waiting for a playhead move`

## round815-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round816-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round817-lifecycle.browser.cjs
- (advice) `Remember a range and choose a valid current range to compare durations.`
- (advice) `Remember a range and choose a valid current range to compare durations.`
- (advice) `Remember a range and choose a valid current range to compare durations.`

## round818-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round819-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round820-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round821-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round8210-download-history-skips-unusable-rows.browser.cjs
- (count) `Copy list writes the two usable rows, got: `

## round822-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round823-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round824-download.browser.cjs
- (refusal) `No excerpt range is remembered.`

## round824-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round824-privacy.browser.cjs
- (refusal) `No excerpt range is remembered.`

## round825-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round826-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round827-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round828-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round829-lifecycle.browser.cjs
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`
- (refusal) `No excerpt range is remembered.`

## round8401-search-line-counts-rows.browser.cjs
- (count) `Showing 6 of 8 \u00b7 Continue watching 3 \u00b7 History 3`

## round8402-palette-one-row-per-name.browser.cjs
- (count) `Per-video volume keeps the row that toggles it (`
- (count) `Fade in keeps its one row, among the finders (`
- (count) `Music mode keeps the row that opens its control (`

## round8409w4-why-notes.browser.cjs
- (count) `Add current time names the video, got "`

## round8414w4-why-lyric-chips.browser.cjs
- (count) `Big line still waits on a video, got "`

## round8415-page-keys-move-a-screenful.browser.cjs
- (count) `End reaches the last row (`
- (count) `ArrowDown past the last Sections row lands on the first row after it (`
- (count) `Home put the highlight on the first row before the walk (`

## round8415w4-why-lyric-sync.browser.cjs
- (count) `Auto lyrics still waits on a video, got "`

## round8430w4-why-circuit-files-loops.browser.cjs
- (count) `Type a search or pick a video first.`

## round8437w4-why-youtube-chips.browser.cjs
- (count) `Load a YouTube video first.`

## round8439-escape-row-names-where-it-works.browser.cjs
- (count) `Esc outside the box leaves the word alone, as the row now says`

## round844-validation.browser.cjs
- (advice) `Choose a device file to check the excerpt range.`

## round8443-empty-scoped-list-is-not-a-wrong-word.browser.cjs
- (refusal) `Nothing in this list. Use Search all lists to find the matches.`
- (refusal) `Nothing matches. Try another word.`

## round850-draft-compare.browser.cjs
- (advice) `Use valid drafts and a valid selection to compare them.`
- (advice) `Use valid drafts and a valid selection to compare them.`

## round8505-badge-row-names-the-count.browser.cjs
- (count) `Badges \u00b7 1 of 13 earned \u00b7 tap one to see how to earn it`

## round852-memory-drafts.browser.cjs
- (advice) `Timestamp drafts filled from remembered range. Choose Apply to change the selection.`

## round853-draft-order.browser.cjs
- (advice) `Timestamp drafts reordered. Choose Apply to change the selection.`

## round863-duration-feedback.test.cjs
- (advice) `Use seconds with up to six decimal places, without a sign or exponent.`

## round864-offset-feedback.test.cjs
- (advice) `Use signed seconds with up to six decimal places, without an exponent.`
- (advice) `Use a nonzero draft offset.`

## round8645-an-empty-selection-describes-nothing-that-is-gone.browser.cjs
- (advice) `Choose a file or open a direct link first.`

## round8671-the-empty-file-line-under-the-picker.browser.cjs
- (advice) `This file is empty (0 bytes). Choose another file.`
- (advice) `This file is empty (0 bytes). Choose another file.`
- (advice) `This file is empty (0 bytes). Choose another file or Next file.`

## round8672-the-not-media-line-under-the-picker.browser.cjs
- (advice) `This file is empty (0 bytes). Choose another file.`

## round8676-an-empty-link-can-be-retried.browser.cjs
- (advice) `This link came back empty (0 bytes). Check the address, then retry this source.`
- (advice) `This link came back empty (0 bytes). Check the address, then retry this source.`

## round8677-the-queue-names-the-retry.browser.cjs
- (advice) `This media link came back empty (0 bytes). Retry this source or try another link.`

## round8678-the-pointer-follows-the-settings.browser.cjs
- (advice) `This queued link could not be played. Choose another link or use Media queue recovery.`
- (advice) `This queued link has not sent any media yet. The host may be slow or blocking it. Choose another link.`

## round8721-long-press-sheet-fits-a-short-screen.browser.cjs
- (count) `Cancel changes nothing in the library - it does not act on the row it was opened from`

## round875-midpoint-duration.browser.cjs
- (advice) `Draft duration changed around its midpoint. Choose Apply to change the selection.`

## round877-midpoint-feedback.test.cjs
- (advice) `Use seconds with up to six decimal places, without a sign or exponent.`

## round878-selected-midpoint.browser.cjs
- (advice) `Draft duration centered on the selected range. Choose Apply to change the selection.`

## round879-remembered-midpoint.browser.cjs
- (advice) `Draft duration centered on the remembered range. Choose Apply to change the selection.`

## round8802-a-file-with-no-known-length.browser.cjs
- (advice) `The length is not known yet - play a moment, then set B.`

## round8902-storage-refusal-names-the-cause.browser.cjs
- (refusal) `Could not save: browser storage is full. Delete a restore point or free some space.`
- (refusal) `Could not save: this browser is blocking site data for this page. Allow site data for this site, or leave private browsing, then try again.`
- (refusal) `Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.`

## round8903-not-a-restore-point-says-what-to-pick.browser.cjs
- (advice) `This file is not a restore point. Choose a file this app saved with Save all points as file, or Save point as file.`

## round8904-an-empty-point-is-not-nothing-new.browser.cjs
- (count) `That file has a restore point with no videos in it, so there is nothing to restore.`
- (count) `That restore point has no videos in it, so there is nothing to restore.`

## round8909-not-media-says-the-playing-file-went.browser.cjs
- (count) `This file is not a video or audio file. Choose a media file. The file that was playing was replaced - press Alt+Z to bring it back.`

## round8911-empty-file-says-the-playing-file-went.browser.cjs
- (advice) `This file is empty (0 bytes). Choose another file. The file that was playing was replaced - press Alt+Z to bring it back.`

## round8962-competing-causes-resolve-in-order.browser.cjs
- (refusal) `Nothing in this list. Use Search all lists to find the matches.`
- (refusal) `Nothing in this list. Use Search all lists to find the matches.`

## round8963-chip-hidden-match-counts-somewhere.browser.cjs
- (refusal) `Nothing matches while these filters are on.`
- (refusal) `Nothing in this list. Use Search all lists to find the matches.`
- (refusal) `Nothing matches while these filters are on.`

## round8971-a-file-that-cannot-be-read-says-pick-it-again.browser.cjs
- (refusal) `Could not read that file - pick it again.`
- (refusal) `Could not read that file - pick it again.`

## round8971-rated-chip-empties-the-list-and-says-why.browser.cjs
- (count) `Watch later shows its twenty rows (`
- (count) `Recently watched shows its twenty rows (`

## round8974-a-tag-only-miss-says-how-to-find-it.browser.cjs
- (count) `Nothing here matches "alpha". 3 rows are tagged alpha - try tag:alpha.`
- (count) `Nothing here matches "alpha". 1 row is tagged alpha - try tag:alpha.`
- (refusal) `Nothing matches. Try another word.`

## round8976-a-word-that-matches-nothing-is-not-the-chips-fault.browser.cjs
- (refusal) `Nothing matches. Try another word.`

## round8978-a-channel-only-miss-says-how-to-find-it.browser.cjs
- (count) `Nothing here matches "alpha". 2 rows are on a channel matching alpha - try channel:alpha.`
- (count) `Nothing here matches "alpha". 1 row is on a channel matching alpha - try channel:alpha.`
- (refusal) `Nothing matches. Try another word.`

## round8979-playlist-name-match-and-item-match-stay-distinct.browser.cjs
- (count) `Showing 2 of 3 matching rows. · Playlists 2`

## round8983-one-sentence-per-screen.browser.cjs
- (refusal) `Nothing matches. Try another word.`
- (refusal) `Nothing matches. Try another word.`

## round8984-unwatched-badge-counts-the-rows-on-screen.browser.cjs
- (count) `Hide shorts: the badge counts the row on screen, not the two it hid (`
- (count) `Watch later Hide shorts: one row left (`
- (count) `Watch later Hide shorts: the badge counts the row on screen (`

## round8993-empty-card-names-the-filters-that-exclude.browser.cjs
- (refusal) `No favourite has a star rating yet. Turn the filter off to see the full list.`

## round8994-line-goes-quiet-when-the-card-says-it.browser.cjs
- (refusal) `Nothing matches. Try another word.`

## round9001-playlists-card-owns-the-empty-answer.browser.cjs
- (refusal) `No playlist matches both the search and the find box.`
- (refusal) `No playlist matches this search.`

## round9002-empty-playlists-are-still-saved.browser.cjs
- (refusal) `Nothing matches. Try another word.`

## round9005-one-guard-for-the-list-cards-empty-answer.browser.cjs
- (refusal) `Nothing matches. Try another word.`

## round9006-continue-empty-line-never-during-a-search.browser.cjs
- (refusal) `Nothing matches. Try another word.`

## round9007-queue-filter-message-answers-alone.browser.cjs
- (refusal) `Nothing matches. Try another word.`
- (refusal) `Nothing matches while these filters are on.`

## round9051-the-last-row-says-what-it-is.browser.cjs
- (advice) `This media link could not play. Choose another link or use Media queue recovery.`

## round9076-copy-matches-refusal-is-current.browser.cjs
- (refusal) `Could not copy. Try again.`

## round908-recovery-center.browser.cjs
- (advice) `Draft duration centered on the last valid range. Choose Apply to change the selection.`

## round909-previous-center.browser.cjs
- (advice) `Draft duration centered on the previous history range. Choose Apply to change the selection.`

## round910-redo-center.browser.cjs
- (advice) `Draft duration centered on the next redo history range. Choose Apply to change the selection.`

## round9118-a-row-whose-control-is-off-says-so.browser.cjs
- (count) `Load a YouTube video first.`

## round9153-every-row-lights-its-own-key.browser.cjs
- (count) `S lights the row that saves a moment`
- (count) `J still lights the row it names`

## round918-normalize-preview.browser.cjs
- (refusal) `No valid timestamp inside this file`
- (refusal) `No valid timestamp inside this file`

## round9192-the-frame-editor-undoes-on-ctrl-z.browser.cjs
- (advice) `Ctrl+Shift+Z redoes it (redo then has nothing left)`

## round9193-the-documented-keys-do-what-they-say.browser.cjs
- (advice) `Ctrl+Y redoes it in the frame editor too (redo then has nothing left)`

## round9199b-the-queue-filter-count-reads-in-every-language.browser.cjs
- (count) `English reads "2 of 5 shown" (saw "`

## round9227-the-queue-rows-pin-order-and-keep-survive-a-reload.browser.cjs
- (count) `Keep next 10 leaves ten rows (`

## round9228-the-queue-pin-protects-a-row-and-does-not-reorder-playback.browser.cjs
- (count) `Next starts at the first row, not the pinned one (`
- (count) `Keep next 10 keeps the ten and the pinned row beyond them (`

## round925-clear-shows-only-when-it-can-clear.browser.cjs
- (count) `Clear takes the finished row`

## round9312b-the-download-box-names-nothing-added.browser.cjs
- (refusal) `Nothing was added. Skipped 2 YouTube link(s) (not downloadable).`
- (refusal) `Nothing was added. Skipped 1 YouTube link (not downloadable).`

## round9317-a-notes-import-that-added-nothing-says-so.browser.cjs
- (refusal) `No notes were imported. (skipped, already have a note: 1)`

## round9319-the-select-panel-says-what-a-move-did.browser.cjs
- (count) `Nothing was moved - those videos were already in the other list, and they are no longer in this one.`

## round935-adjacent-issue.test.cjs
- (advice) `Choose a file before checking adjacent drafts.`

## round9369-tab-walks-the-queue-file-by-file.browser.cjs
- (count) `Delete removes the file whose row has focus`

## round9379-a-restore-replaces-the-list-it-restores.browser.cjs
- (count) `Gamma was favourited from its history row, the list changing between the clear and the restore`

## round9399-the-listening-card-names-the-file-that-is-playing.browser.cjs
- (count) `No video selected yet. Load one above.`

## round9400-unloading-the-file-takes-its-name-off-the-card.browser.cjs
- (count) `No video selected yet. Load one above.`

## round9428-nothing-to-copy-names-the-search.browser.cjs
- (refusal) `No shortcut matches that, so there is nothing to copy.`

## round9434-the-error-log-names-its-cap-and-a-refused-write.browser.cjs
- (advice) `This error could not be saved. Free some browser storage and try again.`

## round9435-the-activity-log-names-the-entries-it-holds-back.browser.cjs
- (count) `Showing the newest 30 - 5 older entries are not shown.`
- (count) `Showing the newest 30 - 1 older entry is not shown.`

## round9534-a-refusal-names-the-one-thing-wrong.browser.cjs
- (advice) `Type the line text before applying.`

## round9540-calibration-names-its-case.browser.cjs
- (count) `The second video time has to be after the first.`
- (count) `The second video time has to be after the first.`

## round9543-the-practice-chips-show-your-keys.browser.cjs
- (advice) `Try again. This shortcut is for: Captions toggle`

## round9546-the-pad-takes-the-volume-keys-the-sheet-names.browser.cjs
- (advice) `Try again. This shortcut is for: Volume down`

## round9608-the-saved-total-counts-what-the-card-counts.browser.cjs
- (count) `Hindi counts the same three videos in the saved file, got "`
- (count) `Gujarati counts the same three videos in the saved file, got "`

## round9649-apply-without-a-change-says-so.browser.cjs
- (refusal) `Nothing changed on this line.`
- (refusal) `Nothing changed on this line.`

## round9759-a-refused-line-edit-says-why-in-the-card.browser.cjs
- (advice) `Type the line text before applying.`

## round9764-two-cards-answer-in-the-card-not-a-toast.browser.cjs
- (advice) `Use an offset from -600 to 600 seconds.`

## round9765-the-smart-card-answers-removal-and-a-failed-save.browser.cjs
- (refusal) `Could not save. Your data is unchanged.`

## round9766-the-transcript-seek-refusal-and-the-seek.browser.cjs
- (count) `Load the matching video first.`

## round9775-the-profiles-card-answers-in-its-line.browser.cjs
- (refusal) `Could not save. Your data is unchanged.`

## round9777-three-cards-answer-in-their-lines.browser.cjs
- (refusal) `No due cards. Add cards or practice all.`
- (count) `Need at least 3 upcoming videos with a known channel.`

## round9813-a-filtered-playlist-row-moves-among-the-rows-it-shows.browser.cjs
- (count) `Move down is offered on the first row the filter shows`
- (count) `Move down is off on the last row the filter shows`

## round9821-an-import-names-the-rows-it-leaves-out-and-counts-one-rightly.browser.cjs
- (count) `Imported playlist "Trip" with 3 videos. 1 row was not a video or was a repeat - skipped.`
- (count) `Imported playlist "One" with 1 video. 1 row was not a video or was a repeat - skipped.`
- (count) `Imported playlist "TripJson" with 3 videos. 1 row was not a video or was a repeat - skipped.`

## round9823-an-empty-playlists-controls-say-why-nothing-happens.browser.cjs
- (count) `Add videos to the queue, give it a name, and save it.`
- (count) `No videos in this playlist yet.`

## round9827-a-refusal-after-a-failed-save-is-heard.browser.cjs
- (count) `A playlist needs at least two videos to sort.`

## round9946-the-queue-cap-and-what-the-copy-holds-at-it.browser.cjs
- (count) `Copy list holds every row at the cap, two lines each (`
