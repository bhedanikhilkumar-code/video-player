# Lane notes: empty states across the app

Every surface that draws an empty state, what it says, and whether it offers the person a control for the thing it asks
them to do. Read from the tip's bundle on 2026-12-22, after rounds 13290, 13338, 13344 and 13347 repaired the four library
cards. The point of writing it down is the last row: a control that is missing on purpose looks exactly like a control
somebody forgot, and the next lane to audit this will find the same asymmetry and add a button that cannot do anything.

## Empty states, audited 2026-12-22

| surface | what it says | control |
| --- | --- | --- |
| Queue | "Queue is empty. Add links with Add to queue." | Two chips: Paste a link, Import playlist. |
| Recently watched | "Videos you play will show up here." | One chip, Paste a link (round 13290). |
| Favourites | "No favourites yet. Load a video and tap Add to favourites." | One chip, Paste a link (round 13344). |
| Watch later | "Nothing saved for later yet. Load a video and tap Watch later." | One chip, Paste a link (round 13347). |
| Saved playlists | "No saved playlists yet. Fill the queue, type a name above and tap Save." | One chip, Playlist name, which focuses the name box (round 13338). |
| Archive, inside the Watch later card | "Nothing archived yet. Tap 📥 on a Watch later row to park a video here." | None, deliberately: the action lives on a Watch later row and an empty archive has no row to press. The sentence names the control and where it is. Do not add a chip here - it would have nothing to act on. |
| Library search and scope lines | "Nothing saved yet to search. Play or save a video first.", "Nothing in <list> yet.", "Nothing matches. Try another word." | The search box is directly above; round 8443 made the scoped-empty line point at clearing the box. |
| Playlists popover | "No playlists yet - type a name to make one." | The name input and Create button sit directly under the line. |
| Saved loops panel | "No saved loops for this video yet." | The loop-name input and its save chip sit above it. |
| Player, saved-in line | "Not saved in any list yet." | A status line; the save chips are beside it. |
| An opened playlist with nothing in it | "No videos in this playlist yet." | Names the state only; the card's add controls are on screen. |

The four repaired cards shared one defect because they shared one component: fillList draws an empty list as a sentence and,
only when it is handed `emptyActions`, an action row. Four call sites passed no actions; the queue had passed two since it
was written. The archive is the fifth fillList call site and the one where no action belongs.

Two things this audit does not cover, because they are refusals rather than empty states: a press that finds nothing to act
on (toasts, and the playlist card's own status line), and the filter-empty sentences, which name the filter that emptied the
list and are answered by that filter.

## Round 13997 - a control that vanishes says why, and one that cannot work steps aside

Three controls on the local player were lying in two different ways. Measured with a real one-audio-track mp4 loaded
(#lpVideo.currentSrc a blob, readyState 4, zero text tracks):

- The subtitles toggle (#lpSubOff, #subOff314) hid itself because the file has no subtitle tracks, and the row that should
  explain it (#lpSubMsg) was visible and empty. The row now says the file has no subtitles and names the button that loads
  one.
- The quality card (#ctl-quality) stayed on screen for a local file, where none of its choices can do anything. It steps
  aside for a local file and a line takes its place; a YouTube video brings it back.
- The speaker chip (#lpSinkBtn) and its hint both stayed hidden where the browser has no per-tab output API, so the control
  simply vanished. The hint now says why.

Each is asserted in both directions: the line shows when its reason applies and is absent when it does not, and the
quality card is hidden exactly while a local file is loaded.

Guard: `tests/round13997-a-control-that-vanishes-says-why.browser.cjs`.
