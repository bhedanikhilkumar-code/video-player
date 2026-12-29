## Round N (core lane): the Remembered videos list holds the speed memory, and forgets it

The card says "Every video the app remembers something for - its speed, volume, rotation, picture look, A-B loop, intro or
outro skips - in one list. Play one again, or forget it here." The "Remember this speed" chip (round 278) keeps a per-video
store of its own, `vp-speedmem.v1`, and that store was in neither the card's `KEYS` nor its clear.

Measured on the tip, with `vp-speedmem.v1 = {"dQw4w9WgXcQ": 1.75}` and nothing else on the device: the video opened at 1.75x
(`setPlaybackRate [1.75]` reached the player), the chip read "Remember this speed: on", the list held 0 rows, "Nothing
remembered yet" was on screen, and "Forget everything" was hidden - so there was no control anywhere that forgot that memory.

`vp-speedmem.v1` is in `KEYS` and its row says "speed" once even when `vp-vmem.v1` also holds one. The card forgets through
the module that owns the memory (`__vpSpeedMemForget278`, the shape the lyric times use), so the running page forgets with the
store: without it the closure keeps its copy, the chip goes on saying "on", and the next speed change writes the memory back.
An Undo restores it into the page as well as into the store.

This is the same disease round 12504 found for the zoom memory and round 12506 for the lyric times; the speed store was the
one left. The card's own sentence needed no change - it already names speed.

## Round 13241 (core lane): an .m3u8 link is answered as an HLS stream, not blamed on the site

The local card's "Play a direct link" row hands any http address to the video element. An `.m3u8` address is an HLS playlist,
not a media file: Safari and iOS play it natively, Chrome and Firefox have no HLS engine, the element errors, and the row then
said "This link would not play here - the site may not allow playing on other pages" - blaming the host for a gap in the
browser.

Measured on the tip in Chrome: `https://example.test/stream.m3u8` + Play link left that site-blaming sentence on the row and
the URL on the element as its source.

The row recognises the address now. Where `vid.canPlayType("application/vnd.apple.mpegurl")` answers anything, the stream is
handed to the element and the row says it is playing natively; where it answers nothing, nothing is handed over and the row
names the real reason and the browsers that can play HLS. Two new sentences, both with Hindi and Gujarati rows.

No HLS engine is shipped: this app is static and free, and a JS HLS library is a large dependency for a case Safari already
covers. The honest answer is the feature; a later round can add the engine if it is wanted.
