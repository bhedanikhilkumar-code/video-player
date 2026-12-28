# Every store the page writes, and where it goes

The app writes 94 vp- stores. Round 9487 asked whether each one is carried by the backup or deliberately
left on the device, and answered it with two lists inside the test - which is how it went stale: 94 stores
against two hand-kept lists, with no reason written down and nothing to make the next author add a line.
This file is that list, in one place, read by `tests/round9487-stores-classified.test.cjs` instead.

Two rules, and the guard enforces both:

1. **The round that adds a store to the app adds its line here.** A store the page writes with no line fails
   the guard by name, and so does a line whose store the page no longer writes.
2. **No line goes in without its reason.** "Where it rides" says how it reaches another device - the backup's
   settings list, one `settings["..."]` line, the raw-key table, a field of the file - or says `device only`
   with the reason it must not travel.

The first four kinds are checked against the page every run: the guard re-derives them from the source and
fails if a store this file calls carried is no longer carried anywhere. Only the `device only` lines are
hand-written, and each one carries the round that decided it.

| store | where it rides | why, and the round that decided it |
| --- | --- | --- |
| `vp-archive388.v1` | the backup's settings list | the list the export and the restore share |
| `vp-away.v1` | device only | the times this device was left and came back, at most six, measured against this device's clock - round 13525 |
| `vp-backup-last.v1` | device only | when this device last made a backup |
| `vp-bin.v1` | the file's bin | a field of its own in the file |
| `vp-break301.v1` | device only | the end time of a break running right now, measured against this device's clock |
| `vp-breakwatch.v1` | device only | the watching counted since the last break in this sitting - the app itself drops it after ten minutes away, and it means nothing on another device |
| `vp-chans.v1` | the file's channels and per-channel maps | a field of its own in the file |
| `vp-chapters-embedded.v1` | settings["vp-chapters-embedded.v1"] | written and read back by that one line |
| `vp-chapters.v1` | the backup's settings list | the list the export and the restore share |
| `vp-circuit-presets421.v1` | the backup's settings list | the list the export and the restore share |
| `vp-clear-restore.v1` | device only | the restore point for the last bulk clear - a transient undo, not data to carry to another device |
| `vp-corrupt-` | device only | a copy of a store that could not be read (written as vp-corrupt-<store>) - it is the bytes that broke, kept so a person can recover rows by hand, and restoring one would put the damaged value back over good data |
| `vp-dl-bulkkind` | the raw-key table | copied whole by the raw-key table |
| `vp-dl-caps` | device only | whether the next download embeds the subtitles, and in which language - a choice about this device, round 14352 |
| `vp-dl-codec` | the raw-key table | copied whole by the raw-key table |
| `vp-dl-done.v1` | device only | which downloads this device finished and when - a record of this device's work, round 14536 |
| `vp-dl-merge` | the raw-key table | copied whole by the raw-key table |
| `vp-dl-mp3q` | the raw-key table | copied whole by the raw-key table |
| `vp-dl-name` | the raw-key table | copied whole by the raw-key table |
| `vp-dl-names` | device only | the filenames already saved on this device, kept so a second download does not overwrite the first - round 13525 |
| `vp-dl-queue.v1` | device only | the download queue this device was still working through, kept so a reload can put the rows back as waiting - the tasks behind them belong to this device's session and expire in fifteen minutes |
| `vp-dl-req.v1` | device only | which server address the last copy of a download request was saved under, so a re-download can start where it was left - the address is the free server's and stops working after fifteen minutes, so it means nothing on another device or after a restore |
| `vp-dl-tags` | the raw-key table | copied whole by the raw-key table |
| `vp-dl-task.v1` | device only | the download running right now on this device, overwritten by the next one - round 14352 |
| `vp-dl-url` | device only | the last download link, offered as a shortcut on this device |
| `vp-dl-vformat` | the raw-key table | copied whole by the raw-key table |
| `vp-dlim-grant.v1` | device only | today's daily-limit grant, which is about this day on this device |
| `vp-dp.v1` | device only | the day and the offset of the video-of-the-day pick this device is showing, measured against this device's clock - round 14491 |
| `vp-errlog.v1` | device only | diagnostics from this device's sessions |
| `vp-eyewatch.v1` | device only | the watching counted since the last eye-rest prompt in this sitting - dropped after ten minutes away, and it means nothing on another device |
| `vp-fadein.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-fadeout.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-favdir5655.v1` | the backup's settings list | the list the export and the restore share |
| `vp-favlen.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-favsort.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-focus.v1` | the backup's settings list | the list the export and the restore share |
| `vp-goal-cheer.v1` | device only | whether this goal's cheer has been shown |
| `vp-greet296.v1` | device only | whether today's greeting has been shown |
| `vp-histlen.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-hsort5654.v1` | the backup's settings list | the list the export and the restore share |
| `vp-import-restore435` | device only | a snapshot of the last import, and it lives in sessionStorage |
| `vp-interval-routines440.v1` | the backup's settings list | the list the export and the restore share |
| `vp-lastrestore.v1` | device only | the record of the last restore on this device, and the sentence a reload after an import shows once - carried to another device it would name a restore that happened elsewhere |
| `vp-later-auto.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-later-nudge.v1` | device only | whether the Watch later nudge has been shown |
| `vp-laterlen.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-ldir5655.v1` | the backup's settings list | the list the export and the restore share |
| `vp-lensort5645.v1` | the backup's settings list | the list the export and the restore share |
| `vp-library.refused.v1` | device only | the rows the library's own validator refused, kept so the next save cannot delete them; a backup means the lists the app can read, so these stay on this device - round 13530 |
| `vp-library.v1` | the file's queue, favourites, later and history | a field of its own in the file |
| `vp-lp-hidden.v1` | device only | the files whose row was hidden on the Recommended shelf, at most forty: a shelf is this device's own list, so it must not travel to another device that has its own - round 13534 |
| `vp-lp-pos.v1` | the backup's settings list | the list the export and the restore share |
| `vp-lp.v1` | the backup's settings list | the list the export and the restore share |
| `vp-lphist.v1` | the backup's settings list | the list the export and the restore share |
| `vp-lploops.v1` | settings["vp-lploops.v1"] | written and read back by that one line |
| `vp-lpview.v1` | the backup's settings list | the list the export and the restore share |
| `vp-marks.v1` | the file's moments | a field of its own in the file |
| `vp-media-shelf346.v1` | the backup's settings list | the list the export and the restore share |
| `vp-mini-corner.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-mini-side.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-music-mode.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-notes.v1` | the file's notes | a field of its own in the file |
| `vp-offline-links.v1` | the backup's settings list | the list the export and the restore share |
| `vp-offline-sessions435.v1` | the backup's settings list | the list the export and the restore share |
| `vp-pal-pins.v1` | the backup's settings list | the list the export and the restore share |
| `vp-pal-recent.v1` | the backup's settings list | the list the export and the restore share |
| `vp-pics-prepared.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-playback-cues.v1` | the backup's settings list | the list the export and the restore share |
| `vp-playlists.v1` | the file's playlists | a field of its own in the file |
| `vp-pllen.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-plsort.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-plwat306.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-prefs.v1` | settings.prefs | a field of its own in the file |
| `vp-qchan5655.v1` | device only | the sort direction (az or za) chosen for the channel list on this device - a view state the reset does not treat as a setting - round 13525 |
| `vp-qdir5655.v1` | the backup's settings list | the list the export and the restore share |
| `vp-qsort5648.v1` | the backup's settings list | the list the export and the restore share |
| `vp-queue-modes.v1` | settings.queueModes | a field of its own in the file |
| `vp-rate.v1` | the file's ratings | a field of its own in the file |
| `vp-recent-hide.v1` | the backup's settings list | the list the export and the restore share |
| `vp-remind-fired517.v1` | device only | which reminder already rang on this device, so a restore does not ring it again - round 14536 |
| `vp-remind517.v1` | the backup's settings list | the list the export and the restore share |
| `vp-remindntf521.v1` | device only | a device choice: this device's notification permission |
| `vp-remindsnd519.v1` | device only | a device choice: this device's chime |
| `vp-resume.v1` | the backup's settings list | the list the export and the restore share |
| `vp-room-probe-` | device only | written and removed again by the storage panel's own free-space probe (round 15001), which asks whether a save would be refused; it exists only while the card is open, so it carries nothing to another device - round 15498 |
| `vp-search-hist.v1` | the backup's settings list | the list the export and the restore share |
| `vp-sections.v1` | the backup's settings list | the list the export and the restore share |
| `vp-sleep-clock.v1` | device only | the clock face of the countdown armed right now |
| `vp-sleep-end.v1` | device only | the countdown armed right now, measured against this device's clock |
| `vp-sleep-fade.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-sleep-fadelen.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-sleep-last.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-sleep-playonly.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-sortaz5646.v1` | the backup's settings list | the list the export and the restore share |
| `vp-srtwritten.v1` | the backup's settings list | the list the export and the restore share |
| `vp-stale-dismissed13266.v1` | device only | the stale-notice the person dismissed on this device, as a hash of the notice - round 13525 |
| `vp-stall295.v1` | the raw-key table | copied whole by the raw-key table |
| `vp-stats.v1` | the file's stats | a field of its own in the file |
| `vp-suboff.v1` | the backup's settings list | the list the export and the restore share |
| `vp-suboff314.v1` | the backup's settings list | the list the export and the restore share |
| `vp-tnotes306.v1` | the backup's settings list | the list the export and the restore share |
| `vp-updated13185.v1` | device only | when this device last updated the app, so the update note is not shown twice - round 13525 |
| `vp-vnotes.v1` | the backup's settings list | the list the export and the restore share |
| `vp-vphotos.v1` | the backup's settings list | the list the export and the restore share |
