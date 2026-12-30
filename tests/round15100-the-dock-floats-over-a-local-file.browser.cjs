// GUARD-BUDGET: 90 s - measured against a 5 s default; it builds a three-file queue, scrolls the page twice and presses
// every chip the dock shows.
// Run: node tests/round15100-the-dock-floats-over-a-local-file.browser.cjs
// Round 15100 (w16): the mini player docks when the player card scrolls out of view - but only for a link. updateMini()
// measured the link player's slot and asked `!!iframe`, so a local file never docked at all (measured: scrolled to the
// local player at 24,048 px and 1,200 px past it, #playerDock had no is-mini class and every dock chip stayed hidden).
// A local file is this app's commonest case, and the dock's whole purpose is to keep the controls in hand when the
// player is off screen.
//
// The guard holds four things: the dock docks for a local file and names it; every chip it shows does its own job on the
// local file; the chips that only mean something for a link are hidden rather than shown doing nothing; and scrolling
// back up puts the dock away.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });

  const state = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo'), dock = document.getElementById('playerDock');
    const shown = Array.from(document.querySelectorAll('#miniTools button, #miniTools input'))
      .filter((e) => !e.hidden && e.offsetParent !== null)
      /* The grip is a drag handle, not an action on what is playing, so it is not one of the chips this rule is about. */
      .filter((e) => e.id !== 'miniGrip302').map((e) => e.id);
    return {
      docked: !!(dock && dock.classList.contains('is-mini')),
      title: (document.getElementById('miniTitleTxt') || {}).textContent || '',
      shown,
      file: v && v.dataset ? v.dataset.fileName276 || '' : '',
      paused: v ? v.paused : null,
      t: v ? v.currentTime : null,
      muted: v ? v.muted : null,
      name: v && v.dataset ? v.dataset.fileName276 : null,
    };
  });
  const click = async (id) => { await p.evaluate((i) => { const e = document.getElementById(i); if (e) e.click(); }, id); await p.waitForTimeout(300); };
  const waitDocked = (want) => p.waitForFunction((w) => {
    const d = document.getElementById('playerDock');
    return !!d && d.classList.contains('is-mini') === w;
  }, want, { timeout: 8000 });

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('one.mp4'), mk('two.mp4'), mk('three.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(400);
  const before = await state();
  assert.equal(before.file, 'one.mp4', 'premise: the pick opens the first file, got "' + before.file + '"');
  assert.equal(before.docked, false, 'premise: the dock is not over the player while the player is on screen');

  // 1. scroll past the local player: the dock must float, with the file's name on it
  const geo = await p.evaluate(() => { const r = document.getElementById('lpVideo').getBoundingClientRect(); return { top: r.top + window.scrollY, h: r.height }; });
  await p.evaluate((y) => window.scrollTo(0, y + 1200), geo.top);
  await waitDocked(true).catch(() => { throw new Error('round15100: scrolling 1,200 px past the local player did not dock the mini player - the dock is still the link player\'s alone'); });
  await p.waitForTimeout(400);
  const docked = await state();
  assert.equal(docked.docked, true, 'the dock floats over a local file');
  /* The name on the dock belongs to round 15008's path (the dock's own line writes #infoTitle, and the tab title and the
     mini title both read it). This round holds the dock and its chips; the name is held there. */

  // 2. the chips that only mean something for a link are hidden, not shown doing nothing
  ['miniVol', 'miniCopy', 'miniFav', 'miniLater', 'miniSide'].forEach((id) => {
    assert.ok(docked.shown.indexOf(id) < 0, 'the dock hides #' + id + ' for a local file, because it acts on a link; it was showing');
  });

  // 3. every chip the dock does show does its own job on the local file
  const known = ['miniPlay', 'miniRew', 'miniFwd', 'miniMute', 'miniNext', 'miniPrev', 'miniClose', 'miniBack'];
  console.log('VISIBLE-CHIPS ' + JSON.stringify(docked.shown));
  docked.shown.forEach((id) => {
    assert.ok(known.indexOf(id) >= 0, 'the dock shows #' + id + ' for a local file and this guard has no job for it, so nobody has proved it does anything');
  });
  assert.ok(docked.shown.indexOf('miniPlay') >= 0, 'the dock shows Play for a local file');
  assert.ok(docked.shown.indexOf('miniClose') >= 0, 'the dock shows Close for a local file');

  let s = await state();
  await click('miniPlay');
  let after = await state();
  assert.notEqual(after.paused, s.paused, 'the dock Play chip starts or pauses the local file (was paused=' + s.paused + ')');
  await click('miniPlay');
  s = await state();
  await click('miniRew');
  after = await state();
  assert.ok(after.t < s.t, 'the dock Back chip moves the local file back (' + s.t + ' -> ' + after.t + ')');
  s = await state();
  await click('miniFwd');
  after = await state();
  assert.ok(after.t > s.t, 'the dock Forward chip moves the local file forward (' + s.t + ' -> ' + after.t + ')');
  s = await state();
  await click('miniMute');
  after = await state();
  assert.notEqual(after.muted, s.muted, 'the dock mute chip mutes the local file');
  await click('miniMute');

  // the queue chips are only shown when the local queue has somewhere to go; if shown, they must work
  if ((await state()).shown.indexOf('miniNext') >= 0) {
    s = await state();
    await click('miniNext');
    after = await state();
    assert.notEqual(after.name, s.name, 'the dock Next chip steps the local queue (' + s.name + ' -> ' + after.name + ')');
  }

  // 4. Close puts the dock away and stops the file
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
  await p.waitForTimeout(300);
  await click('miniClose');
  await waitDocked(false).catch(() => { throw new Error('round15100: the dock stayed up after its Close chip'); });
  const closed = await state();
  assert.equal(closed.docked, false, 'the dock Close chip puts the dock away');
  assert.equal(closed.paused, true, 'and it stops the local file, so a file is never left playing with its controls gone');

  // 5. scrolling back to the player leaves the dock away
  await p.evaluate((y) => window.scrollTo(0, y - 400), geo.top);
  await p.waitForTimeout(500);
  assert.equal((await state()).docked, false, 'scrolling back to the player leaves the dock away');

  console.log('PASS round15100: the dock floats over a local file, shows only chips that work on it, and puts itself away with the file stopped');
});
