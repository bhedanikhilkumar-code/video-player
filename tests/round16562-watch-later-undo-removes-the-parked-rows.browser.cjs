// GUARD-BUDGET: 200 s - it boots the page, parks a playlist in Watch later, presses Undo, and boots once more to read the reload.
// Run: node tests/round16562-watch-later-undo-removes-the-parked-rows.browser.cjs
// Round 16562 (w2): the Undo under "To Watch later" put the old list back in memory and said "Watch later list restored", but the
// save under it merged the parked rows back in - they were written by this tab a moment ago, so the merge read them as another
// tab's rows. Measured at 390x844 on the base: after Undo Watch later still held [vid09, vid00, vid01] and a reload showed the
// same three. The Undo marks the parked ids as dropped before it saves, so the merge lets them go.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-guard-seeded')) {
        Object.keys(localStorage).forEach((k) => { if (k.indexOf('vp-') === 0) localStorage.removeItem(k); });
        localStorage.setItem('vp-guard-seeded', '1');
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'WLMix', items: [
          { id: 'vid00abcdef', title: 'V0' }, { id: 'vid01abcdef', title: 'V1' }
        ] }]));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], later: [{ id: 'vid09abcdef', title: 'Old', ts: 1 }], favs: [] }));
      }
    } catch (e) {}
  });
  const later = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const t = document.getElementById('vpToast');
    return { ids: (lib.later || []).map((x) => x.id), toast: t ? t.textContent.trim().slice(0, 120) : '' };
  });
  await boot();
  await p.waitForTimeout(1600);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(700);
  const start = await later();
  assert.deepEqual(start.ids, ['vid09abcdef'], 'the guard starts with one Watch later row, got ' + JSON.stringify(start.ids));

  await p.evaluate(() => {
    const rows = [...document.querySelectorAll('#plList > *')].filter((e) => (e.textContent || '').includes('WLMix'));
    const row = rows[rows.length - 1];
    const b = row && [...row.querySelectorAll('button')].find((e) => /^More/.test((e.textContent || '').trim()));
    if (b) b.click();
  });
  await p.waitForTimeout(600);
  const parked = await p.evaluate(() => {
    const b = [...document.querySelectorAll('.pl-more-menu button')].find((e) => (e.textContent || '').trim() === 'To Watch later' && e.offsetParent);
    if (!b) return 'no item';
    b.click();
    return 'ok';
  });
  assert.equal(parked, 'ok', 'the More menu offers To Watch later');
  await p.waitForTimeout(900);
  const afterPark = await later();
  assert.deepEqual(afterPark.ids, ['vid09abcdef', 'vid00abcdef', 'vid01abcdef'], 'the two videos are parked, got ' + JSON.stringify(afterPark.ids));

  const undone = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const b = t && [...t.querySelectorAll('button, [role="button"]')].find((e) => /undo/i.test((e.textContent || '') + (e.getAttribute('aria-label') || '')));
    if (!b) return 'no chip';
    b.click();
    return 'undo';
  });
  assert.equal(undone, 'undo', 'the parked toast offers Undo');
  await p.waitForTimeout(1200);
  const afterUndo = await later();
  assert.deepEqual(afterUndo.ids, ['vid09abcdef'], 'Undo leaves Watch later with the row it had, got ' + JSON.stringify(afterUndo.ids));

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(1400);
  const afterReload = await later();
  assert.deepEqual(afterReload.ids, ['vid09abcdef'], 'and the parked rows stay gone after a reload, got ' + JSON.stringify(afterReload.ids));
  console.log('PASS the Undo under To Watch later removes the parked rows from the store, not only from the card');
});
