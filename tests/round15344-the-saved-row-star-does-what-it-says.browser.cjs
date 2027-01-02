// GUARD-BUDGET: 170 s - two seeds, Enter and Space at 320 px, a bin Restore, and one mouse press at 390 px
/* Round 15344 (lane w17): the saved history row's star does what its label says. */
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
const LONG = 'वीडियो-नोट्स Video notes 2026 🎬 example.com∕a∕very∕long∕path∕file-name-here';
const VID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, check }) => {
  const seed = async () => {
    const now = Date.now();
    await p.evaluate(({ long, vid, now }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [], favs: [{ id: vid, title: long }], later: [], qcur: null,
        hist: [{ id: vid, title: long, t: 30, dur: 600, ts: now - 60000 }]
      }));
    }, { long: LONG, vid: VID, now });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelectorAll('details').forEach(d => { d.open = true; }); });
    await p.waitForTimeout(600);
  };

  const state = () => p.evaluate((vid) => {
    let lib = {}; try { lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); } catch (e) {}
    const li = document.querySelector('#histList li.lib-item[data-vid="' + vid + '"]');
    const chip = li ? li.querySelector('button.chip.lib-act') : null;
    const t = document.getElementById('vpToast');
    const bin = document.getElementById('binBtn');
    return {
      favs: (lib.favs || []).map(x => x.id),
      aria: chip ? (chip.getAttribute('aria-label') || '') : null,
      chipInView: chip ? (r => r.top >= -1 && r.bottom <= innerHeight + 1)(chip.getBoundingClientRect()) : null,
      note: t ? (t.innerText || '').trim() : '',
      bin: bin ? (bin.innerText || '').trim() : ''
    };
  }, VID);

  const chipIntoView = () => p.evaluate((vid) => {
    const li = document.querySelector('#histList li.lib-item[data-vid="' + vid + '"]');
    const chip = li ? li.querySelector('button.chip.lib-act') : null;
    if (!chip) return false;
    chip.scrollIntoView({ block: 'center' });
    chip.focus();
    return true;
  }, VID);

  const pressKey = async (key) => { await p.keyboard.press(key); await p.waitForTimeout(900); };

  const waitFor = async (label, pred, ms = 4000) => {
    const t0 = Date.now();
    let last = null;
    while (Date.now() - t0 < ms) {
      last = await state();
      if (pred(last)) return last;
      await p.waitForTimeout(150);
    }
    throw new Error(label + ' did not happen; last state ' + JSON.stringify(last));
  };

  // 320 px: keyboard removal, then bin restore, then keyboard save
  await p.setViewportSize({ width: 320, height: 900 });
  await seed();
  assert.ok(await chipIntoView(), 'the row chip is reachable at 320 px');
  const before = await state();
  assert.ok(before.favs.includes(VID), 'the video starts saved');
  assert.ok(/★ Saved/.test(before.aria || ''), 'the saved row says so: ' + before.aria);
  assert.ok(before.chipInView === true, 'the chip can be seen before it is pressed');

  await pressKey('Enter');
  const afterEnter = await waitFor('Enter removing the favourite',
    s => !s.favs.includes(VID) && /☆ Save/.test(s.aria || ''));
  assert.ok(/Removed from favourites/.test(afterEnter.note), 'the note says it was removed: ' + afterEnter.note.slice(0, 80));
  assert.ok(afterEnter.note.includes('वीडियो-नोट्स'), 'the note names the video');
  assert.ok(/\(\d+\)/.test(afterEnter.bin), 'the bin counts the removal: ' + afterEnter.bin);

  const restored = await p.evaluate(async (vid) => {
    const b = document.getElementById('binBtn'); if (b) b.click();
    await new Promise(r => setTimeout(r, 400));
    const list = document.getElementById('binList');
    const btn = list ? Array.from(list.querySelectorAll('button')).find(x => /^Restore/.test(x.getAttribute('aria-label') || '')) : null;
    if (!btn) return 'no Restore button';
    btn.click();
    return 'restored';
  }, VID);
  assert.ok(restored === 'restored', 'the bin offers Restore: ' + restored);
  const afterRestore = await waitFor('Restore bringing the favourite back',
    s => s.favs.includes(VID) && !/\(\d+\)/.test(s.bin));
  assert.ok(afterRestore.favs.includes(VID), 'the video is a favourite again after Restore');
  assert.ok(!/\(\d+\)/.test(afterRestore.bin), 'the bin is empty again after Restore: ' + afterRestore.bin);

  await p.evaluate(() => { const b = document.getElementById('binClose'); if (b) b.click(); });
  await p.waitForTimeout(300);
  assert.ok(await chipIntoView(), 'the row chip is still reachable');
  await pressKey('Space');
  const afterSpace = await waitFor('Space removing the favourite',
    s => !s.favs.includes(VID));
  assert.ok(/Removed from favourites/.test(afterSpace.note), 'Space removes too: ' + afterSpace.note.slice(0, 60));

  // 390 px: a real press with the mouse
  await p.setViewportSize({ width: 390, height: 900 });
  await seed();
  assert.ok(await chipIntoView(), 'the row chip is reachable at 390 px');
  const box = await p.evaluate((vid) => {
    const li = document.querySelector('#histList li.lib-item[data-vid="' + vid + '"]');
    const chip = li ? li.querySelector('button.chip.lib-act') : null;
    if (!chip) return null;
    const r = chip.getBoundingClientRect();
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const hit = document.elementFromPoint(cx, cy);
    return { x: cx, y: cy, lands: !!(hit && (hit === chip || chip.contains(hit))) };
  }, VID);
  assert.ok(box && box.lands, 'a press at the chip centre lands on the chip');
  // Round 17675 (w27): the box above is measured BEFORE the press, and on a ~48,000 px page the history list re-renders
  // under the pointer in between (a reminder toast is enough to redraw the rows), so the press lands on whatever moved
  // into that spot and the star is never pressed. Measured on this box: the same guard passed twice on a quiet box and
  // failed under load with the state unchanged. Settle, re-measure at the moment of the press, and press only where the
  // chip really is.
  let press = box;
  for (let i = 0; i < 6; i++) {
    await p.waitForTimeout(150);
    press = await p.evaluate((vid) => {
      const li = document.querySelector('#histList li.lib-item[data-vid="' + vid + '"]');
      const chip = li ? li.querySelector('button.chip.lib-act') : null;
      if (!chip) return null;
      const r = chip.getBoundingClientRect();
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
      const hit = document.elementFromPoint(cx, cy);
      const lands = !!(hit && (hit === chip || chip.contains(hit)));
      if (!lands) chip.scrollIntoView({ block: 'center' });
      return { x: cx, y: cy, lands };
    }, VID);
    if (press && press.lands) break;
  }
  assert.ok(press && press.lands, 'the chip is under the pointer at the moment of the press: ' + JSON.stringify(press));
  await p.mouse.click(press.x, press.y);
  // Round 17675 (w27): the note is part of the same wait. Reading it from the first state whose favs changed raced the
  // toast: the removal lands at once and the line under it can be a poll behind, so the guard called a working press
  // silent. Both facts are asserted in the one predicate now.
  const afterClick = await waitFor('a mouse press removing the favourite',
    s => !s.favs.includes(VID) && /Removed from favourites/.test(s.note || ''));
  assert.ok(!afterClick.favs.includes(VID), 'the mouse press removes the favourite');
  assert.ok(/Removed from favourites/.test(afterClick.note), 'the mouse press removes and says so: ' + afterClick.note.slice(0, 60));
});
