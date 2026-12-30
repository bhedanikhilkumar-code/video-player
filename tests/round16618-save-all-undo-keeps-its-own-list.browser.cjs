// GUARD-BUDGET: 160 s - it boots the page, saves the queue to favourites, presses Undo, saves the same videos to Watch
// later on the same page, and boots once more to read both lists after the reload.
// Run: node tests/round16618-save-all-undo-keeps-its-own-list.browser.cjs
// Round 16618 (w2): the Undo under "Save all to favourites" put the old list back in memory and said "Favourites
// restored", but the save under it merged the videos it had just added straight back in. Measured at 390x844 on the base:
// after Undo favourites still held [vid00, vid02, vid01] and a reload showed the same three. And the mark a removal writes
// is keyed by the video id alone, so the same Undo took those videos out of every list for fifteen seconds - a Save all to
// Watch later straight after it said "2 videos saved to Watch later" and the store kept none of them.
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
          later: [],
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
  assert.deepEqual(start.favs, one, 'the guard starts with one favourite, got ' + JSON.stringify(start.favs));
  assert.deepEqual(start.later, [], 'the guard starts with an empty Watch later, got ' + JSON.stringify(start.later));

  await p.evaluate(() => { const b = document.getElementById('queueToFavBtn'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const faved = await read();
  assert.deepEqual(faved.favs, three, 'Save all adds the two queue videos that were not favourites, got ' + JSON.stringify(faved.favs));
  assert.match(faved.toast, /2 videos saved to favourites/, 'the note counts the two it saved, got ' + JSON.stringify(faved.toast));

  assert.equal(await pressUndo(), 'undo', 'the favourites note offers Undo');
  await p.waitForTimeout(1200);
  const undone = await read();
  assert.match(undone.toast, /Favourites restored/, 'the Undo says the list is back, got ' + JSON.stringify(undone.toast));
  assert.deepEqual(undone.favs, one, 'Undo leaves favourites with the row it had before the save, got ' + JSON.stringify(undone.favs));

  await p.evaluate(() => { const b = document.getElementById('queueToLaterBtn'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const parked = await read();
  assert.deepEqual(parked.later, three, 'the Undo of favourites leaves Watch later free to take the same videos, got ' + JSON.stringify(parked.later));
  assert.match(parked.toast, /3 videos saved to Watch later/, 'and its note counts the three it saved, got ' + JSON.stringify(parked.toast));

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(1400);
  const after = await read();
  assert.deepEqual(after.favs, one, 'favourites stay as the Undo left them after a reload, got ' + JSON.stringify(after.favs));
  assert.deepEqual(after.later, three, 'and the videos saved to Watch later are still there after a reload, got ' + JSON.stringify(after.later));
  console.log('PASS the Save all Undo takes its own list back without taking the same videos out of the other list');
});
