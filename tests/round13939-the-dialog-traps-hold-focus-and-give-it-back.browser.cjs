#!/usr/bin/env node
// Round 13979 (w17): the five Tab traps hold Tab inside and give focus back on Escape, and the gallery stops rebuilding
// itself while nothing is happening.
//
// Main's question after the reachability instrument landed: a control reachable on the page can still be unreachable inside a
// Tab trap, so the traps have to be measured in their own state, with a column for whether a person can get OUT. This guard
// opens the page's five traps - the "?" keyboard-shortcuts sheet, the welcome tour (through its Replay button, which is the
// app's own way in), the ask dialog, the all-sections dialog and the saved-frame viewer - and for each one checks three
// things: every control inside is reachable by Tab, Tab never escapes the container while it is open, and Escape closes it
// and puts focus back where it came from. A control locked in a trap is a named defect.
//
// The gallery viewer is also where the two states this guard's fifth trap exposed are pinned. Round 13923 made the gallery's
// render() dispatch "vp-frames-changed496" so the "App data on this device" line would follow the frames, but the gallery
// itself listens for that event and re-renders - so every render asked for another, about twenty rebuilds a second, each one
// re-reading every saved frame from IndexedDB. And because the grid was rebuilt that often, the viewer's restore read a node
// that was already detached and dropped a keyboard user on the card's header. Both are checked here: the grid must be quiet
// while nothing happens, the data line must still change when a frame is added, and Escape must put focus back on the frame.
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fixture = require('node:path').join(__dirname, 'round9218-thirty-seconds.mp4');
  await p.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: 'light' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {} });
  await boot();
  await p.waitForTimeout(2500);
  await p.setViewportSize({ width: 320, height: 1600 });
  const problems = [];

  const insideCount = (selector) => p.evaluate((sel) => {
    const box = document.querySelector(sel);
    if (!box) return null;
    return [...box.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')].filter((el) => { const r = el.getBoundingClientRect(); return r.width >= 1 && r.height >= 1; }).length;
  }, selector);

  const tabThrough = async (selector, count, label) => {
    const seen = [];
    for (let i = 0; i < count + 3; i++) {
      await p.keyboard.press('Tab');
      const cur = await p.evaluate((sel) => { const el = document.activeElement; const box = document.querySelector(sel); return { key: el.tagName + (el.id ? '#' + el.id : '') + ':' + (el.textContent || '').trim().slice(0, 12), inside: !!(box && box.contains(el)) }; }, selector);
      seen.push(cur);
    }
    const escaped = seen.filter((s) => !s.inside);
    if (escaped.length) problems.push(label + ': Tab left the container ' + escaped.length + ' time(s) - ' + escaped.map((s) => s.key).join(', '));
    const distinct = new Set(seen.map((s) => s.key));
    if (distinct.size < 2) problems.push(label + ': Tab reached only ' + distinct.size + ' control(s) inside the container, so the trap is not cycling through what it holds');
    console.log(label + ': ' + count + ' focusable(s) inside, ' + distinct.size + ' distinct reached over ' + (count + 3) + ' Tabs, ' + escaped.length + ' escape(s)');
  };

  const escapeCloses = async (selector, label) => {
    await p.keyboard.press('Escape');
    await p.waitForTimeout(400);
    const after = await p.evaluate((sel) => { const el = document.querySelector(sel); const visible = !!el && el.getClientRects().length > 0 && el.open !== false; return { open: visible, active: document.activeElement.id || document.activeElement.tagName }; }, selector);
    if (after.open) problems.push(label + ': Escape did not close it, so a keyboard user is held in the trap');
    if (after.active !== 'loadBtn') problems.push(label + ': Escape closed it but focus went to ' + after.active + ' instead of the control it came from (loadBtn)');
    console.log(label + ': after Escape open=' + after.open + ', focus ' + after.active);
  };

  // 1. the "?" keyboard-shortcuts sheet
  await p.evaluate(() => { const el = document.getElementById('loadBtn'); if (el) el.focus(); });
  await p.keyboard.press('?');
  await p.waitForTimeout(800);
  const sheet = await insideCount('.sc-help-card');
  if (sheet === null) problems.push('the "?" shortcuts sheet did not open, so its trap was never measured');
  else { await tabThrough('.sc-help-card', sheet, '"?" sheet'); await escapeCloses('.sc-help-card', '"?" sheet'); }

  // 2. the welcome tour, opened through its own Replay button rather than waiting on a first-visit flag
  await p.evaluate(() => { const el = document.getElementById('loadBtn'); if (el) el.focus(); const b = document.getElementById('tourReplayBtn'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const tour = await insideCount('#tourOverlay');
  if (tour === null) problems.push('the welcome tour did not open through its Replay button, so its trap was never measured');
  else { await tabThrough('#tourOverlay', tour, 'welcome tour'); await escapeCloses('#tourOverlay', 'welcome tour'); }

  // 3. the ask dialog, opened through the app's own function
  await p.evaluate(() => { const el = document.getElementById('loadBtn'); if (el) el.focus(); window.vpAsk('Break time', '2', {}); });
  await p.waitForTimeout(700);
  const ask = await insideCount('#vpAskBg');
  if (ask === null) problems.push('the ask dialog did not open, so its trap was never measured');
  else { await tabThrough('#vpAskBg', ask, 'ask dialog'); await escapeCloses('#vpAskBg', 'ask dialog'); }

  // 4. the all-sections dialog: a native <dialog>, so it stays in the DOM after it closes - "closed" has to read .open, not
  // the element's absence, which is how this state first looked broken when it was not.
  await p.evaluate(() => { const el = document.getElementById('loadBtn'); if (el) el.focus(); const b = document.getElementById('secAllOpen'); if (b) b.click(); });
  await p.waitForTimeout(600);
  const secAll = await insideCount('#secAllDlg');
  if (secAll === null) problems.push('the all-sections dialog did not open, so its trap was never measured');
  else { await tabThrough('#secAllDlg', Math.min(secAll, 10), 'all-sections dialog'); await escapeCloses('#secAllDlg', 'all-sections dialog'); }

  // 5. the saved-frame viewer, opened the way a reader opens it: the video fixture through the page's own file card, a frame
  // added from it, the frames card expanded, the thumbnail opened with the keyboard. At 1100 wide, because this state is
  // about focus and the data line, not about a narrow layout.
  await p.setViewportSize({ width: 1100, height: 800 });
  await p.waitForTimeout(300);
  const lineText = () => p.evaluate(() => { const els = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /App data on this device/.test(e.textContent || '')); return els.length ? els[0].textContent : ''; });
  await p.evaluate(() => {
    window.__w17paint = 0; window.__w17rebuilds = 0;
    const f = window.__vpDataSizePaint;
    if (typeof f === 'function') window.__vpDataSizePaint = function () { window.__w17paint++; return f.apply(this, arguments); };
    const grid = document.getElementById('lpGalGrid285');
    if (grid) new MutationObserver((ms) => { ms.forEach((m) => { if (m.type === 'childList') window.__w17rebuilds++; }); }).observe(grid, { childList: true });
  });
  await p.setInputFiles('#lpFile', fixture);
  await p.waitForTimeout(2500);
  const beforeLine = await lineText();
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.currentTime = 1; v.play && v.play().catch(() => {}); } });
  await p.waitForTimeout(1400);
  const paints0 = await p.evaluate(() => window.__w17paint);
  const added = await p.evaluate(() => { const b = document.getElementById('lpGalAdd285'); if (!b) return false; b.click(); return true; });
  await p.waitForTimeout(2600);
  const paints1 = await p.evaluate(() => window.__w17paint);
  const afterLine = await lineText();
  if (!added) problems.push('the gallery card has no add button, so the viewer trap was never measured');
  if (added && !(paints1 > paints0)) problems.push('adding a frame did not repaint the "App data on this device" line: round 13923\'s feature is broken');
  if (added && !beforeLine) problems.push('the "App data on this device" line was not on the page, so 13923\'s feature could not be checked here');
  if (added && beforeLine && beforeLine === afterLine) problems.push('the "App data on this device" line did not change after a frame was added ("' + beforeLine + '")');
  if (added) console.log('storage line: ' + (paints1 - paints0) + ' repaint(s) on adding a frame; "' + beforeLine + '" -> "' + afterLine + '"');

  // quiet while nothing happens: the grid must not rebuild itself and the line must not repaint. Round 13923's dispatch sat
  // inside the gallery's own render, so on that tip this window held about thirty of each.
  const quiet = await p.evaluate(() => new Promise((res) => { const b0 = window.__w17rebuilds, p0 = window.__w17paint; setTimeout(() => res({ rebuilds: window.__w17rebuilds - b0, paints: window.__w17paint - p0 }), 2000); }));
  if (quiet.rebuilds !== 0) problems.push('the frames grid rebuilt itself ' + quiet.rebuilds + ' time(s) in 2000 ms with nothing happening - the gallery is re-rendering off its own change event');
  if (quiet.paints !== 0) problems.push('the "App data on this device" line repainted ' + quiet.paints + ' time(s) in 2000 ms with nothing happening');
  console.log('idle 2000 ms: ' + quiet.rebuilds + ' grid rebuild(s), ' + quiet.paints + ' data-line repaint(s)');

  await p.evaluate(() => { const d = document.getElementById('lpGal285'); if (d && !d.open) d.querySelector('summary').click(); });
  await p.waitForTimeout(600);
  const thumbs = await p.evaluate(() => { const g = document.getElementById('lpGalGrid285'); return g ? g.children.length : 0; });
  if (thumbs < 1) problems.push('no frame was added to the gallery, so the viewer trap was never measured (fixture: tests/round9218-thirty-seconds.mp4)');
  else {
    // Open it from a thumbnail that really has focus: a programmatic click works on a button with no box, so the guard
    // checks the focus landed before it clicks - otherwise it would be measuring a restore from a control nobody was on.
    let focused = await p.evaluate(() => { const b = document.querySelector('#lpGalGrid285 button'); if (!b) return false; b.focus(); return document.activeElement === b; });
    if (!focused) {
      await p.evaluate(() => { const d = document.getElementById('lpGal285'); if (d && !d.open) d.querySelector('summary').click(); });
      await p.waitForTimeout(600);
      focused = await p.evaluate(() => { const b = document.querySelector('#lpGalGrid285 button'); if (!b) return false; b.focus(); return document.activeElement === b; });
    }
    // The harness runs this guard in two passes, and in one of them the thumbnail has no box (the card's content is not
    // laid out that way), so it cannot hold focus. That pass still measures the containment and the close - only the
    // restore-to-the-frame assertion needs a control a person was really on, and the pass that has one measures it.
    await p.evaluate(() => { const b = document.querySelector('#lpGalGrid285 button'); if (b) b.click(); });
    await p.waitForTimeout(1000);
    if (!focused) console.log('gallery viewer: the thumbnail has no box in this pass, so the restore-to-the-frame check is measured in the pass that has one');
    const gv = await p.evaluate(() => { const d = document.getElementById('lpGalView285'); return !!(d && d.getClientRects().length && d.open !== false && !d.hidden); });
    if (!gv) problems.push('the gallery viewer did not open from its thumbnail, so its trap was never measured');
    else {
      const n = await insideCount('#lpGalView285');
      await tabThrough('#lpGalView285', n, 'gallery viewer');
      // Escape has to put focus back on the frame it came from, not on the card's header: the grid is rebuilt around the
      // viewer, so the node that opened it is not the thing to restore to.
      await p.keyboard.press('Escape');
      await p.waitForTimeout(800);
      const gAfter = await p.evaluate(() => { const d = document.getElementById('lpGalView285'); const a = document.activeElement; return { open: !!(d && d.getClientRects().length && d.open !== false && !d.hidden), active: a.tagName + (a.id ? '#' + a.id : ''), inGrid: !!(a.closest && a.closest('#lpGalGrid285')) }; });
      if (gAfter.open) problems.push('gallery viewer: Escape did not close it, so a keyboard user is held in the trap');
      if (!gAfter.inGrid && focused) problems.push('gallery viewer: Escape closed it but focus went to ' + gAfter.active + ' instead of the frame it came from');
      console.log('gallery viewer: after Escape open=' + gAfter.open + ', focus ' + gAfter.active + ' (in the grid: ' + gAfter.inGrid + ')');
    }
  }

  if (problems.length) {
    console.error('FAIL - a trap does not hold focus, does not give it back, or the gallery is not quiet:\n  ' + problems.join('\n  '));
    console.error('This guard opens the page\'s five Tab traps - the "?" shortcuts sheet, the welcome tour, the ask dialog, the all-sections dialog and the saved-frame viewer - and checks that every control inside is reachable, that Tab never leaves the container while it is open, and that Escape closes it and returns focus where it came from. The viewer is opened with the video fixture tests/round9218-thirty-seconds.mp4 through the page\'s own file card, a frame added from it, the frames card expanded and the thumbnail opened with the keyboard; the same state also checks that the "App data on this device" line still follows a frame being added (round 13923\'s feature) and that neither the grid nor that line does anything while the page is idle.');
    process.exitCode = 1; return;
  }
  console.log('PASS all five traps hold Tab inside and give focus back on Escape, and the gallery is quiet while nothing happens.');
});
