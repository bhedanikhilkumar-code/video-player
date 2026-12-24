# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal.
import base64, io, os
WHOLEFILE_0 = "index.html fb50ae79b6ae94c454a0acb88b35bcaf08f95f8891c6d5d5bbab345ccfbe9b7c ca39ced0714d288598f81975cbb4a50d3595ce1d9bb383b5c682517aa1ef5574"
HUNKS_0 = "index.html 4 7814"
WHOLEFILE_1 = "package.json ac317f974c409fa4d6c16335c9f288099f4f39031ace7b3d8176c621862d9b5d e97a0a44d0557ecf5478b762f5b04010244d66338c1711be5851182124c17e09"
WHOLEFILE_2 = "tests/round13939-the-dialog-traps-hold-focus-and-give-it-back.browser.cjs 41a93df9795910c42e7cc749968103fab937f10d3a7ff452939ee7cbb8137931 1fd93f453a0551eb403e96a5d7a26008bd7ccb981253c266b760d0cbd89765d2"
HUNKS_2 = "tests/round13939-the-dialog-traps-hold-focus-and-give-it-back.browser.cjs 3 14084"
WHOLEFILE_3 = "docs/lane-notes.md e63d7a664f9a0c7fded3a230a082fd8313f15f02e7e5630c7dd761fee5e42b4a 501ebed2b9d9c6db1020b96f8cbef4fb320ababa1932ae007f37fa6c34c83d9f"
HUNKS_3 = "docs/lane-notes.md 1 2007"
BASEFILE_4 = "docs/lane-notes/w17.md f0b5beb9b10650d0af724f61cf9af28397c62f34d9f72940062f0ce5cc7bf69c"
HUNKS_4 = "docs/lane-notes/w17.md 1 3905"
HUNK_0 = r"""
diff --git a/index.html b/index.html
index b1930699..be4f5be6 100644
--- a/index.html
+++ b/index.html
@@ -8648,6 +8648,7 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
   document.body.appendChild(view);
   var grid = $("lpGalGrid285"), msg = $("lpGalMsg285"), viewImg = view.querySelector("img");
   var MAX285 = 60, dbP = null, urls285 = [], cur285 = null, clearArm285 = 0, renderGeneration494 = 0;
+  var framesSig496 = null;
   var galleryReadError494=false,galleryRetry494=document.createElement('button');galleryRetry494.id='lpGalRetry494';galleryRetry494.type='button';galleryRetry494.className='chip';galleryRetry494.hidden=true;det.querySelector('.row').appendChild(galleryRetry494);galleryRetry494.addEventListener('click',function(){dbP=null;render();});
   var retryStyle494=document.createElement('style');retryStyle494.textContent='#lpGalRetry494[hidden]{display:none!important}';document.head.appendChild(retryStyle494);
   // Round 492: compare two already-saved stills, never the original video sources.
@@ -8786,7 +8787,12 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
       /* Round 13923 (lane 13): every change to saved frames ends here - the add button, a delete, a clear, and the load - so this
          is where the gallery says it changed. The storage line under the backup row listens for this, and until now nothing
          outside the archive import said it at all: a delete left the line showing bytes the device no longer held. */
-      try { window.dispatchEvent(new Event("vp-frames-changed496")); } catch (e) {}
+      // Round 13943 (w17): this event is how the storage line learns that the saved frames changed (round 13923), but
+      // the gallery itself listens for the same event and re-renders - so a plain re-render announced a change that had
+      // not happened and asked for another render, about twenty times a second, each one re-reading every frame from
+      // storage. Announce only when the frames really changed: the ids and sizes are what the storage line shows.
+      var sig496 = rows.map(function (r) { return r.id + ":" + (r.blob ? r.blob.size : 0); }).join(",");
+      if (sig496 !== framesSig496) { framesSig496 = sig496; try { window.dispatchEvent(new Event("vp-frames-changed496")); } catch (e) {} }
       if (slide494.open) slideClose494();
       if (!rows.length) { say(success496||"No frames yet. Add one while a local file plays."); return; }
       say(success496);
@@ -8798,6 +8804,20 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
         b.addEventListener("click", function () { open285(row, b); });
         grid.appendChild(b);
       });
+      // Round 13943 (w17): a rebuild that lands after the viewer closed replaces every thumbnail, so a restore that was
+      // waiting gets its frame here, from the nodes this render just made. It only moves focus when the rebuild took it
+      // (body, or a node that is no longer on the page), never away from a control a person is already on. A frame that is
+      // no longer in the grid - deleted while the viewer was open - falls back to the card's header, which is round 3516's
+      // third case.
+      if (restoreId285) {
+        var want285 = restoreId285; restoreId285 = null;
+        var now285 = document.activeElement;
+        var lost285 = !now285 || now285 === document.body || !document.body.contains(now285) || !grid.contains(now285);
+        if (lost285) {
+          var back285b = frame285(want285) || $("lpGalSum285");
+          if (back285b && back285b.focus) { try { back285b.focus(); } catch (e) {} }
+        }
+      }
     }).catch(function () {if(generation494!==renderGeneration494)return;galleryReadError494=true;galleryRetry494.hidden=false;cmpReset492();refreshCompare492([]);if(slide494.open)slideClose494();slideLabels494();say('Saved frames could not be read. Check browser storage access, then retry.');});
   }
   // Round 3516 (worker 4): the viewer is a modal, but closing it left focus on the page body, so a keyboard user
@@ -8805,22 +8825,45 @@ html.high-contrast #lpSubSearchQ:focus-visible { outline-width: 4px !important;
   // frame is gone (deleted while open, and the grid rebuilt without it) it falls back to the gallery's header,
   // which is always on screen.
   var returnFocus285 = null;
+  // Round 13943 (w17): the node that opens the viewer is not an identity here. The grid re-renders while the viewer is
+  // open (and once more when it closes), so the thumbnail that was clicked is detached by the time the restore runs - the
+  // restore then read a detached node, took the "the frame is gone" branch below and put a keyboard user on the card's
+  // header. The frame's own id is remembered instead and the thumbnail is found again by it, at close time and once more
+  // if a rebuild lands afterwards. The header is still the fallback for a frame that really is gone (deleted while the
+  // viewer was open), which is the case round 3516's guard pins.
+  var returnFocusId285 = null, restoreId285 = null;
+  function frame285(id) {
+    if (!id) return null;
+    var btns = grid.querySelectorAll("button");
+    for (var i = 0; i < btns.length; i++) { var b = btns[i]; if (b._frame285 && b._frame285.id === id && b.getClientRects().length) return b; }
+    return null;
+  }
   function open285(row, fromBtn285) {
     if(viewImg.src)URL.revokeObjectURL(viewImg.src);
     cur285 = row;viewImg.alt=row.name||T("Saved frames");nameInput492.value=row.name||'';nameNotice492('');nameTitle492.textContent=row.name||T('Saved frames');
     viewImg.src = URL.createObjectURL(row.blob);
     returnFocus285 = fromBtn285 || document.activeElement;
+    returnFocusId285 = row && row.id ? row.id : null;
     view.hidden = false;view.showModal();window.dispatchEvent(new Event("resize"));$("lpGalClose285").focus();
   }
   function close285() {
     if(view.open)view.close();view.hidden = true; if (viewImg.src) URL.revokeObjectURL(viewImg.src); viewImg.removeAttribute("src"); cur285 = null;window.dispatchEvent(new Event("resize"));
     var back285 = returnFocus285; returnFocus285 = null;
+    var backId285 = returnFocusId285; returnFocusId285 = null;
     // A modal dialog hands focus back on its own when it closes, and it does that after this handler returns, so
     // the restore waits a turn. The frame it came from may also be gone (deleted while open) or hidden behind a
     // closed gallery card - either way the header takes the focus, because it is always on screen.
     setTimeout(function () {
-      var target285 = (back285 && back285.focus && document.body.contains(back285) && back285.getClientRects().length) ? back285 : $("lpGalSum285");
+      // Round 13943 (w17): find the frame again by its own id - the node that opened the viewer is detached by the
+      // re-render opening it causes. It has to have a box too: a frame behind a closed gallery card is not a place a
+      // keyboard user can land, so the header takes the focus there, exactly as it did before this round.
+      var target285 = frame285(backId285);
+      if (!target285 && back285 && back285.focus && document.body.contains(back285) && back285.getClientRects().length) target285 = back285;
+      if (!target285) target285 = $("lpGalSum285");
       if (target285 && target285.focus) { try { target285.focus(); } catch (e) {} }
+      // The close dispatches its own resize, so the grid can be rebuilt after this. Keep the frame pending: the render that
+      // rebuilds it puts focus back on the frame if this attempt landed on a node the rebuild replaced.
+      restoreId285 = backId285;
     }, 0);
   }
   view.addEventListener("cancel",function(e){e.preventDefault();close285();});
"""
HUNK_2 = r"""
diff --git a/tests/round13939-the-dialog-traps-hold-focus-and-give-it-back.browser.cjs b/tests/round13939-the-dialog-traps-hold-focus-and-give-it-back.browser.cjs
index db42fe7f..43cd076d 100644
--- a/tests/round13939-the-dialog-traps-hold-focus-and-give-it-back.browser.cjs
+++ b/tests/round13939-the-dialog-traps-hold-focus-and-give-it-back.browser.cjs
@@ -1,19 +1,22 @@
 #!/usr/bin/env node
-// Round 13942 (w17): the two dialog traps hold Tab inside and hand focus back on Escape.
+// Round 13979 (w17): the five Tab traps hold Tab inside and give focus back on Escape, and the gallery stops rebuilding
+// itself while nothing is happening.
 //
 // Main's question after the reachability instrument landed: a control reachable on the page can still be unreachable inside a
 // Tab trap, so the traps have to be measured in their own state, with a column for whether a person can get OUT. This guard
-// opens three of the page's traps - the "?" keyboard-shortcuts sheet, the ask dialog and the welcome tour (through its Replay
-// button, which is the app's own way in) - and for each one checks
-// three things: every control inside is reachable by Tab, Tab never escapes the container while it is open, and Escape closes
-// it and puts focus back where it came from. A control locked in a trap is a named defect.
+// opens the page's five traps - the "?" keyboard-shortcuts sheet, the welcome tour (through its Replay button, which is the
+// app's own way in), the ask dialog, the all-sections dialog and the saved-frame viewer - and for each one checks three
+// things: every control inside is reachable by Tab, Tab never escapes the container while it is open, and Escape closes it
+// and puts focus back where it came from. A control locked in a trap is a named defect.
 //
-// The all-sections dialog and the gallery dialog are not covered, and the failure message says why for each: the gallery needs
-// a file loaded through the gallery card (the video fixture), and the all-sections dialog measures clean on its own
-// (/downloads/w17-probe-secall.cjs: 22 focusables, Tab contained, Escape closes and returns focus) but inside a sequence after
-// another dialog it reported one distinct control and an Escape that did not close it - a difference I could not reproduce in
-// isolation in the time available, so it is named as an open question rather than reported as a defect.
+// The gallery viewer is also where the two states this guard's fifth trap exposed are pinned. Round 13923 made the gallery's
+// render() dispatch "vp-frames-changed496" so the "App data on this device" line would follow the frames, but the gallery
+// itself listens for that event and re-renders - so every render asked for another, about twenty rebuilds a second, each one
+// re-reading every saved frame from IndexedDB. And because the grid was rebuilt that often, the viewer's restore read a node
+// that was already detached and dropped a keyboard user on the card's header. Both are checked here: the grid must be quiet
+// while nothing happens, the data line must still change when a frame is added, and Escape must put focus back on the frame.
 require('./round538-harness.cjs')(async ({ p, boot }) => {
+  const fixture = require('node:path').join(__dirname, 'round9218-thirty-seconds.mp4');
   await p.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: 'light' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {} });
   await boot();
   await p.waitForTimeout(2500);
@@ -57,14 +60,14 @@ require('./round538-harness.cjs')(async ({ p, boot }) => {
   if (sheet === null) problems.push('the "?" shortcuts sheet did not open, so its trap was never measured');
   else { await tabThrough('.sc-help-card', sheet, '"?" sheet'); await escapeCloses('.sc-help-card', '"?" sheet'); }
 
-  // 3. the welcome tour, opened through its own Replay button rather than waiting on a first-visit flag
+  // 2. the welcome tour, opened through its own Replay button rather than waiting on a first-visit flag
   await p.evaluate(() => { const el = document.getElementById('loadBtn'); if (el) el.focus(); const b = document.getElementById('tourReplayBtn'); if (b) b.click(); });
   await p.waitForTimeout(600);
   const tour = await insideCount('#tourOverlay');
   if (tour === null) problems.push('the welcome tour did not open through its Replay button, so its trap was never measured');
   else { await tabThrough('#tourOverlay', tour, 'welcome tour'); await escapeCloses('#tourOverlay', 'welcome tour'); }
 
-  // 4. the ask dialog, opened through the app's own function
+  // 3. the ask dialog, opened through the app's own function
   await p.evaluate(() => { const el = document.getElementById('loadBtn'); if (el) el.focus(); window.vpAsk('Break time', '2', {}); });
   await p.waitForTimeout(700);
   const ask = await insideCount('#vpAskBg');
@@ -79,10 +82,81 @@ require('./round538-harness.cjs')(async ({ p, boot }) => {
   if (secAll === null) problems.push('the all-sections dialog did not open, so its trap was never measured');
   else { await tabThrough('#secAllDlg', Math.min(secAll, 10), 'all-sections dialog'); await escapeCloses('#secAllDlg', 'all-sections dialog'); }
 
+  // 5. the saved-frame viewer, opened the way a reader opens it: the video fixture through the page's own file card, a frame
+  // added from it, the frames card expanded, the thumbnail opened with the keyboard. At 1100 wide, because this state is
+  // about focus and the data line, not about a narrow layout.
+  await p.setViewportSize({ width: 1100, height: 800 });
+  await p.waitForTimeout(300);
+  const lineText = () => p.evaluate(() => { const els = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /App data on this device/.test(e.textContent || '')); return els.length ? els[0].textContent : ''; });
+  await p.evaluate(() => {
+    window.__w17paint = 0; window.__w17rebuilds = 0;
+    const f = window.__vpDataSizePaint;
+    if (typeof f === 'function') window.__vpDataSizePaint = function () { window.__w17paint++; return f.apply(this, arguments); };
+    const grid = document.getElementById('lpGalGrid285');
+    if (grid) new MutationObserver((ms) => { ms.forEach((m) => { if (m.type === 'childList') window.__w17rebuilds++; }); }).observe(grid, { childList: true });
+  });
+  await p.setInputFiles('#lpFile', fixture);
+  await p.waitForTimeout(2500);
+  const beforeLine = await lineText();
+  await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.currentTime = 1; v.play && v.play().catch(() => {}); } });
+  await p.waitForTimeout(1400);
+  const paints0 = await p.evaluate(() => window.__w17paint);
+  const added = await p.evaluate(() => { const b = document.getElementById('lpGalAdd285'); if (!b) return false; b.click(); return true; });
+  await p.waitForTimeout(2600);
+  const paints1 = await p.evaluate(() => window.__w17paint);
+  const afterLine = await lineText();
+  if (!added) problems.push('the gallery card has no add button, so the viewer trap was never measured');
+  if (added && !(paints1 > paints0)) problems.push('adding a frame did not repaint the "App data on this device" line: round 13923\'s feature is broken');
+  if (added && !beforeLine) problems.push('the "App data on this device" line was not on the page, so 13923\'s feature could not be checked here');
+  if (added && beforeLine && beforeLine === afterLine) problems.push('the "App data on this device" line did not change after a frame was added ("' + beforeLine + '")');
+  if (added) console.log('storage line: ' + (paints1 - paints0) + ' repaint(s) on adding a frame; "' + beforeLine + '" -> "' + afterLine + '"');
+
+  // quiet while nothing happens: the grid must not rebuild itself and the line must not repaint. Round 13923's dispatch sat
+  // inside the gallery's own render, so on that tip this window held about thirty of each.
+  const quiet = await p.evaluate(() => new Promise((res) => { const b0 = window.__w17rebuilds, p0 = window.__w17paint; setTimeout(() => res({ rebuilds: window.__w17rebuilds - b0, paints: window.__w17paint - p0 }), 2000); }));
+  if (quiet.rebuilds !== 0) problems.push('the frames grid rebuilt itself ' + quiet.rebuilds + ' time(s) in 2000 ms with nothing happening - the gallery is re-rendering off its own change event');
+  if (quiet.paints !== 0) problems.push('the "App data on this device" line repainted ' + quiet.paints + ' time(s) in 2000 ms with nothing happening');
+  console.log('idle 2000 ms: ' + quiet.rebuilds + ' grid rebuild(s), ' + quiet.paints + ' data-line repaint(s)');
+
+  await p.evaluate(() => { const d = document.getElementById('lpGal285'); if (d && !d.open) d.querySelector('summary').click(); });
+  await p.waitForTimeout(600);
+  const thumbs = await p.evaluate(() => { const g = document.getElementById('lpGalGrid285'); return g ? g.children.length : 0; });
+  if (thumbs < 1) problems.push('no frame was added to the gallery, so the viewer trap was never measured (fixture: tests/round9218-thirty-seconds.mp4)');
+  else {
+    // Open it from a thumbnail that really has focus: a programmatic click works on a button with no box, so the guard
+    // checks the focus landed before it clicks - otherwise it would be measuring a restore from a control nobody was on.
+    let focused = await p.evaluate(() => { const b = document.querySelector('#lpGalGrid285 button'); if (!b) return false; b.focus(); return document.activeElement === b; });
+    if (!focused) {
+      await p.evaluate(() => { const d = document.getElementById('lpGal285'); if (d && !d.open) d.querySelector('summary').click(); });
+      await p.waitForTimeout(600);
+      focused = await p.evaluate(() => { const b = document.querySelector('#lpGalGrid285 button'); if (!b) return false; b.focus(); return document.activeElement === b; });
+    }
+    // The harness runs this guard in two passes, and in one of them the thumbnail has no box (the card's content is not
+    // laid out that way), so it cannot hold focus. That pass still measures the containment and the close - only the
+    // restore-to-the-frame assertion needs a control a person was really on, and the pass that has one measures it.
+    await p.evaluate(() => { const b = document.querySelector('#lpGalGrid285 button'); if (b) b.click(); });
+    await p.waitForTimeout(1000);
+    if (!focused) console.log('gallery viewer: the thumbnail has no box in this pass, so the restore-to-the-frame check is measured in the pass that has one');
+    const gv = await p.evaluate(() => { const d = document.getElementById('lpGalView285'); return !!(d && d.getClientRects().length && d.open !== false && !d.hidden); });
+    if (!gv) problems.push('the gallery viewer did not open from its thumbnail, so its trap was never measured');
+    else {
+      const n = await insideCount('#lpGalView285');
+      await tabThrough('#lpGalView285', n, 'gallery viewer');
+      // Escape has to put focus back on the frame it came from, not on the card's header: the grid is rebuilt around the
+      // viewer, so the node that opened it is not the thing to restore to.
+      await p.keyboard.press('Escape');
+      await p.waitForTimeout(800);
+      const gAfter = await p.evaluate(() => { const d = document.getElementById('lpGalView285'); const a = document.activeElement; return { open: !!(d && d.getClientRects().length && d.open !== false && !d.hidden), active: a.tagName + (a.id ? '#' + a.id : ''), inGrid: !!(a.closest && a.closest('#lpGalGrid285')) }; });
+      if (gAfter.open) problems.push('gallery viewer: Escape did not close it, so a keyboard user is held in the trap');
+      if (!gAfter.inGrid && focused) problems.push('gallery viewer: Escape closed it but focus went to ' + gAfter.active + ' instead of the frame it came from');
+      console.log('gallery viewer: after Escape open=' + gAfter.open + ', focus ' + gAfter.active + ' (in the grid: ' + gAfter.inGrid + ')');
+    }
+  }
+
   if (problems.length) {
-    console.error('FAIL - a dialog trap does not hold focus or does not give it back:\n  ' + problems.join('\n  '));
-    console.error('This guard opens four of the page\'s Tab traps - the "?" shortcuts sheet, the welcome tour, the ask dialog and the all-sections dialog - and checks that every control inside is reachable, that Tab never leaves the container while it is open, and that Escape closes it and returns focus to the control it came from. Not covered, and not claimed: the gallery dialog needs a file loaded through the gallery card, so it needs the video fixture (tests/round548-video-fixture.cjs); and the gallery dialog needs a file loaded through the gallery card (the video fixture tests/round9218-thirty-seconds.mp4), so it is not measured here.');
+    console.error('FAIL - a trap does not hold focus, does not give it back, or the gallery is not quiet:\n  ' + problems.join('\n  '));
+    console.error('This guard opens the page\'s five Tab traps - the "?" shortcuts sheet, the welcome tour, the ask dialog, the all-sections dialog and the saved-frame viewer - and checks that every control inside is reachable, that Tab never leaves the container while it is open, and that Escape closes it and returns focus where it came from. The viewer is opened with the video fixture tests/round9218-thirty-seconds.mp4 through the page\'s own file card, a frame added from it, the frames card expanded and the thumbnail opened with the keyboard; the same state also checks that the "App data on this device" line still follows a frame being added (round 13923\'s feature) and that neither the grid nor that line does anything while the page is idle.');
     process.exitCode = 1; return;
   }
-  console.log('PASS all four traps hold Tab inside and give focus back on Escape.');
+  console.log('PASS all five traps hold Tab inside and give focus back on Escape, and the gallery is quiet while nothing happens.');
 });
"""
HUNK_3 = r"""
diff --git a/docs/lane-notes.md b/docs/lane-notes.md
index 09119e3c..0f1feff1 100644
--- a/docs/lane-notes.md
+++ b/docs/lane-notes.md
@@ -29,7 +29,7 @@ got it wrong first, with that round named beside it so the sentence can be check
 | [w8.md](lane-notes/w8.md) | 8 | Fetching main in this box, and measuring a surface after it has stopped moving. |
 | [round-88xx-89xx.md](lane-notes/round-88xx-89xx.md) | 2 | The core playback lane: the controls, seeking, media loading, and the length reader every surface asks. Rounds whose branches named no lane. |
 | [w4.md](lane-notes/w4.md) | 51 | The player's visual design and accessibility: focus, contrast, tap targets, the sweeps that measure them, the widths where a layout stops holding, what a measuring instrument owes the page, and how a count about the suite can be wrong. |
-| [w17.md](lane-notes/w17.md) | 160 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
+| [w17.md](lane-notes/w17.md) | 161 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
 | [playlists.md](lane-notes/playlists.md) | 110 | The playlists card: create, rename, playlist order, row order, the .m3u import, and what a row that is unavailable does. |
 | [w11.md](lane-notes/w11.md) | 190 | The channel chips, the ratings, and the feed stop rule: what the surfaces promise at 390 wide, the round that found the Feed limit describing two of its five feeds, and the traps this lane paid for. |
 | [w13.md](lane-notes/w13.md) | 145 | Full screen, picture-in-picture and the media session: what the OS is handed, what each surface promises, and the file that had no picture to float. |
"""
HUNK_4 = r"""
diff --git a/docs/lane-notes/w17.md b/docs/lane-notes/w17.md
index 753b4227..0416ba92 100644
--- a/docs/lane-notes/w17.md
+++ b/docs/lane-notes/w17.md
@@ -3222,3 +3222,41 @@ time in one afternoon that a red here was the instrument and not the app.
 What the guard checks per trap: at least two distinct controls reachable by Tab inside, no Tab landing outside the container
 while it is open, and Escape both closing it and returning focus to the control it came from - "closed but focus went to body"
 is a failure, because that is how a keyboard user loses their place.
+## Round 13979 (w17): the gallery stops re-rendering itself, and closing a frame puts focus back on the frame
+
+This started as a focus bug and turned out to be a regression from a round that landed earlier the same evening. Round 13923
+made the saved-frame gallery's `render()` dispatch `vp-frames-changed496` so the "App data on this device" line would follow
+the frames - but the gallery itself listens for that event and calls `render`. Every render asked for another render: on the
+clean tip, with one frame saved and nothing happening, the frames grid rebuilt itself 42 times in 2000 ms with the card open
+and 48 with it closed, and each rebuild re-read every saved frame out of IndexedDB.
+
+That is why round 3516's focus restore could never hold. The viewer remembered the node that opened it and restored to it
+only while that node was still on the page with a box - and the grid was replacing that node about twenty times a second, so
+the restore read a detached node, took its "the frame is gone" branch and dropped a keyboard user on the card's header (or,
+once the restore was keyed on the frame's id, on the body when the rebuild landed between the focus and the read).
+
+Two changes, one story:
+
+- the announcement carries a signature of the frames (ids and blob sizes) and only fires when it differs from the last one it
+  announced, so an add, a delete, a clear or an import still tells the storage line while a plain re-render does not;
+- the restore remembers the frame's own id, finds the thumbnail again by it at close time and once more when a rebuild lands
+  with a restore pending, and keeps the card's header for a frame that really is gone - deleted while the viewer was open,
+  which is the case round 3516's own guard pins.
+
+Measured after: idle rebuilds 0 and 0; `tests/round3516w4-gallery-focus.browser.cjs` green (Escape and Close return focus to
+the frame, the deleted-frame case still lands on the header); `__vpDataSizePaint` repaints 0 times in 2 s idle and once when
+a frame is added, with the line moving from "144 KB" to "164 KB", so 13923's feature still works.
+
+The trap guard grows its fifth trap here: the gallery viewer, opened with the video fixture through the page's own file card,
+a frame added from it, the frames card expanded and the thumbnail opened with the keyboard - five focusables, Tab contained,
+Escape closing it and focus back on the frame. The same state now also pins the two things this round found, so neither can
+come back quietly: the grid and the data line must do nothing in a two-second idle window, and adding a frame must still
+repaint the line.
+
+The instrument lesson, worth writing down because it cost an hour: when a focus restore "cannot hold", count the DOM churn
+before blaming the key. I had already learned this afternoon that a marker attribute is not an identity when the page
+re-renders; the next question is whether the node is still the same node a moment later.
+
+One limit, printed by the guard rather than hidden: the harness runs every guard in two passes, and in one of them the
+thumbnail has no box, so it cannot hold focus. That pass still measures the containment and the close, and says in its own
+output that the restore-to-the-frame check is measured in the pass that has a thumbnail a person can be on.
"""
F1 = base64.b64decode(r'''ewogICJuYW1lIjogIkBiaGVkYW5pa2hpbGt1bWFyLWNvZGUvdmlkZW8tcGxheWVyIiwKICAidmVyc2lvbiI6ICI3Mi44LjAiLAogICJkZXNjcmlwdGlvbiI6ICJTdGF0aWMgYnJvd3NlciBhcHAgZm9yIFlvdVR1YmUgZW1iZWRzIGFuZCBsb2NhbCB2aWRlbyBwbGF5YmFjayIsCiAgInJlcG9zaXRvcnkiOiB7CiAgICAidHlwZSI6ICJnaXQiLAogICAgInVybCI6ICJnaXQraHR0cHM6Ly9naXRodWIuY29tL2JoZWRhbmlraGlsa3VtYXItY29kZS92aWRlby1wbGF5ZXIuZ2l0IgogIH0sCiAgImhvbWVwYWdlIjogImh0dHBzOi8vdnAtcGxheWVyLnBhZ2VzLmRldiIsCiAgImF1dGhvciI6ICJiaGVkYW5pa2hpbGt1bWFyLWNvZGUiLAogICJsaWNlbnNlIjogIk1JVCBPUiBBcGFjaGUtMi4wIiwKICAicHVibGlzaENvbmZpZyI6IHsKICAgICJyZWdpc3RyeSI6ICJodHRwczovL25wbS5wa2cuZ2l0aHViLmNvbSIsCiAgICAiYWNjZXNzIjogInB1YmxpYyIKICB9LAogICJmaWxlcyI6IFsKICAgICJpbmRleC5odG1sIiwKICAgICJhcHAtKi5qcyIsCiAgICAibGFuZy0qLmpzIiwKICAgICJzdy5qcyIsCiAgICAiKi5tYXAiLAogICAgIm1hbmlmZXN0LndlYm1hbmlmZXN0IiwKICAgICJmYXZpY29uLnN2ZyIsCiAgICAiYXBwbGUtdG91Y2gtaWNvbi5wbmciLAogICAgImljb24tMTkyLnBuZyIsCiAgICAiaWNvbi01MTIucG5nIiwKICAgICJpY29uLW1hc2thYmxlLTUxMi5wbmciLAogICAgImFzc2V0cy8iLAogICAgIl9oZWFkZXJzIiwKICAgICJfcmVkaXJlY3RzIiwKICAgICJCVUlMRC1JTkZPLmpzb24iCiAgXSwKICAic2NyaXB0cyI6IHsKICAgICJidWlsZDpwYWNrYWdlIjogIm5vZGUgc2NyaXB0cy9wYWNrYWdlLXN0YXRpYy5tanMiCiAgfSwKICAiZGV2RGVwZW5kZW5jaWVzIjogewogICAgImFjb3JuIjogIl44LjE5LjIiLAogICAgInBsYXl3cmlnaHQiOiAiXjEuNjYuMCIKICB9Cn0K''').decode('utf-8')
os.makedirs(os.path.dirname('package.json') or '.', exist_ok=True)
io.open('package.json', 'w', encoding='utf-8', newline='\n').write(F1)
REMOVED = r"""
      try { window.dispatchEvent(new Event("vp-frames-changed496")); } catch (e) {}
      var target285 = (back285 && back285.focus && document.body.contains(back285) && back285.getClientRects().length) ? back285 : $("lpGalSum285");
    console.error('FAIL - a dialog trap does not hold focus or does not give it back:\n  ' + problems.join('\n  '));
    console.error('This guard opens four of the page\'s Tab traps - the "?" shortcuts sheet, the welcome tour, the ask dialog and the all-sections dialog - and checks that every control inside is reachable, that Tab never leaves the container while it is open, and that Escape closes it and returns focus to the control it came from. Not covered, and not claimed: the gallery dialog needs a file loaded through the gallery card, so it needs the video fixture (tests/round548-video-fixture.cjs); and the gallery dialog needs a file loaded through the gallery card (the video fixture tests/round9218-thirty-seconds.mp4), so it is not measured here.');
  "version": "72.7.0",
  // 3. the welcome tour, opened through its own Replay button rather than waiting on a first-visit flag
  // 4. the ask dialog, opened through the app's own function
  console.log('PASS all four traps hold Tab inside and give focus back on Escape.');
// (/downloads/w17-probe-secall.cjs: 22 focusables, Tab contained, Escape closes and returns focus) but inside a sequence after
// Round 13942 (w17): the two dialog traps hold Tab inside and hand focus back on Escape.
// The all-sections dialog and the gallery dialog are not covered, and the failure message says why for each: the gallery needs
// a file loaded through the gallery card (the video fixture), and the all-sections dialog measures clean on its own
// another dialog it reported one distinct control and an Escape that did not close it - a difference I could not reproduce in
// button, which is the app's own way in) - and for each one checks
// isolation in the time available, so it is named as an open question rather than reported as a defect.
// it and puts focus back where it came from. A control locked in a trap is a named defect.
// opens three of the page's traps - the "?" keyboard-shortcuts sheet, the ask dialog and the welcome tour (through its Replay
// three things: every control inside is reachable by Tab, Tab never escapes the container while it is open, and Escape closes
| [w17.md](lane-notes/w17.md) | 160 | Long strings and mixed direction: a number inside a sentence (the count-of-a-set audit and the Getting started line that ignored its count), the two sites that still shorten a name by UTF-16 units, and the placeholder audit that came back clean. |
"""

BASEFILE_5 = "rounds/NUMBERS.md 6311b170abeef66214d16d710ef1e929a96dce978dfbd2e1ea7aa7e3140454d7"
WHOLEFILE_5 = "rounds/NUMBERS.md 6311b170abeef66214d16d710ef1e929a96dce978dfbd2e1ea7aa7e3140454d7 6311b170abeef66214d16d710ef1e929a96dce978dfbd2e1ea7aa7e3140454d7"
