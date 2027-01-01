// GUARD-BUDGET: 150 s - it boots the page, saves the queue to Watch later, presses Undo on the note, and boots once more to read the reload.
// Run: node tests/round16591-save-all-undo-removes-the-saved-rows.browser.cjs
// Round 16591 (w2): the Undo under "Save all to Watch later" put the old list back in memory and said "Watch later
// restored", but the save under it merged the two videos it had just added straight back in - this tab had written them a
// moment ago, so the merge read them as another tab's rows. Measured at 390x844 on the base: after Undo Watch later still
// held [vid01, vid00, vid02] and a reload showed the same three.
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
        localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
        localStorage.setItem('vp-library.v1', JSON.stringify({
          queue: [
            { id: 'vid00abcdef', title: 'Q0', ts: 1 },
            { id: 'vid01abcdef', title: 'Q1', ts: 2 },
            { id: 'vid02abcdef', title: 'Q2', ts: 3 }
          ],
          hist: [],
          later: [{ id: 'vid01abcdef', title: 'Q1', ts: 4 }],
          favs: [{ id: 'vid01abcdef', title: 'Q1' }]
        }));
      }
    } catch (e) {}
  });
  const read = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const t = document.getElementById('vpToast');
    return {
      later: (lib.later || []).map((x) => x.id).sort(),
      favs: (lib.favs || []).map((x) => x.id).sort(),
      toast: t ? t.textContent.trim().slice(0, 160) : ''
    };
  });
  const pressUndo = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const b = t && [...t.querySelectorAll('button, [role="button"]')]
      .find((e) => /undo/i.test((e.textContent || '') + (e.getAttribute('aria-label') || '')) && !e.disabled);
    if (!b) return 'no chip';
    b.click();
    return 'undo';
  });
  const three = ['vid00abcdef', 'vid01abcdef', 'vid02abcdef'];
  const one = ['vid01abcdef'];

  await boot();
  await p.waitForTimeout(1600);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(700);
  const start = await read();
  assert.deepEqual(start.later, one, 'the guard starts with one Watch later row, got ' + JSON.stringify(start.later));

  await p.evaluate(() => { const b = document.getElementById('queueToLaterBtn'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const saved = await read();
  assert.deepEqual(saved.later, three, 'Save all parks the two queue videos that were not in Watch later, got ' + JSON.stringify(saved.later));
  assert.match(saved.toast, /2 videos saved to Watch later/, 'the note counts the two it saved, got ' + JSON.stringify(saved.toast));

  assert.equal(await pressUndo(), 'undo', 'the saved note offers Undo');
  await p.waitForTimeout(1200);
  const undone = await read();
  assert.match(undone.toast, /Watch later restored/, 'the Undo says the list is back, got ' + JSON.stringify(undone.toast));
  assert.deepEqual(undone.later, one, 'Undo leaves Watch later with the row it had before the save, got ' + JSON.stringify(undone.later));

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(1400);
  const after = await read();
  assert.deepEqual(after.later, one, 'and Watch later stays as the Undo left it after a reload, got ' + JSON.stringify(after.later));
  console.log('PASS the Undo under Save all to Watch later takes the saved rows back out of the store, not only off the card');
});
