// Round 11616 (w17): the list-row sentences say what reached the device.
//
// Five sentences in the audit's section 4. Two are reached here through their own panels:
//
//   "Extra copies removed: {n}"   the Repeat titles card painted the count before the guard that follows it
//   "Favourites removed: {n}"     the let-go card painted the count above its own guard
//   "Playlist removed"            the Undo of "Saved as playlist:", where the if after the toast read the OUTER okP37467
//                                 - the variable the successful save above had already set - so the undo's own write was
//                                 never checked. Reached through #favPlBtn, the button that saves the favourites list.
//
// The other two are guarded in this round and NOT covered here, and the lane note says why for each:
//   "Unavailable video(s) removed: {n}" - only appears after the check fetches thumbnails, and this box has no network.
//   "Playlists removed."                - the bookmark-folder import's Undo, which needs a Netscape bookmarks file.
//
// The refusal is forced the way a full device forces it: setItem throws for the key named and nothing else changes.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-library.v1')) {
        localStorage.setItem('vp-library.v1', JSON.stringify({
          // A duration for the mix row, carried in history the way the app carries one; done:true keeps it out of the
          // let-go card's candidates, which only list favourites that were never played.
          hist: [{ id: 'hhhhhhhhhhh', title: 'Mix Row', dur: 600, done: true }],
          // Two duplicate pairs for the Repeat titles card: the same title under two different links.
          favs: [
            { id: 'aaaaaaaaaaa', title: 'Same Title Here' },
            { id: 'ccccccccccc', title: 'Another Title Here' },
            { id: 'eeeeeeeeeee', title: 'Loved Row One' },
            { id: 'fffffffffff', title: 'Loved Row Two' },
            { id: 'ggggggggggg', title: 'Loved Row Three' }
          ],
          queue: [],
          later: [
            { id: 'bbbbbbbbbbb', title: 'Same Title Here' },
            { id: 'ddddddddddd', title: 'Another Title Here' },
            { id: 'hhhhhhhhhhh', title: 'Mix Row' }
          ]
        }));
      }
    } catch (e) {}
  });
  await boot();
  await p.waitForFunction(() => document.getElementById('vpToast') !== null, null, { timeout: 60000 });

  const refuse = (keys) => p.evaluate((ks) => {
    if (!window.__realSetItem) window.__realSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (kk, v) {
      if (window.__refuseKeys && window.__refuseKeys.indexOf(String(kk)) >= 0) throw new Error('QuotaExceededError');
      return window.__realSetItem.call(this, kk, v);
    };
    window.__refuseKeys = ks;
  }, keys);
  const heal = () => p.evaluate(() => { window.__refuseKeys = null; });
  const text = (sel) => p.evaluate((s) => {
    const el = document.querySelector(s);
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }, sel);
  const toastText = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const clearToast = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    if (t) { t.classList.remove('show'); t.textContent = ''; }
  });

  const lies = [];
  const check = (label, fn) => { try { fn(); } catch (e) { lies.push(label + ': ' + (e.message || e)); } };

  // ---- The save-as-playlist Undo. The sentence under test is the Undo's own write, so the save itself is healthy and the
  //      refusal is turned on only for the Undo press. #favPlBtn saves the favourites list, which is the path that offers
  //      this Undo (the mix builder's own Save as playlist paints its card line and offers none).
  await clearToast();
  await p.locator('#favPlBtn').click();
  await p.waitForTimeout(500);
  const savedToast = await toastText();
  assert.match(savedToast, /Saved as playlist/, 'with storage healthy the favourites save offers its Undo; the toast held ' + JSON.stringify(savedToast));

  await refuse(['vp-playlists.v1']);
  await p.locator('#vpToast .vp-undo').first().click();
  await p.waitForTimeout(600);
  const undoRefused = await toastText();
  check('the playlist Undo', () => {
    assert.match(undoRefused, /Could not save/, 'the Undo of a refused playlist write says nothing at all; the toast held ' + JSON.stringify(undoRefused));
  });
  await heal();
  await p.waitForTimeout(800);

  // ---- Repeat titles: one duplicate pair healthy, a second pair refused
  await p.locator('#repeatCard summary').click();
  await p.waitForTimeout(400);
  const keepOne = (title) => p.locator('#rtRows button[aria-label="Keep one: ' + title + '"]').first();
  await keepOne('Same Title Here').click();
  await p.waitForTimeout(400);
  const dupHealthy = await text('#rtMsg');
  assert.match(dupHealthy, /Extra copies removed: 1/, 'with storage healthy the Repeat titles card counts the copy it removed; it said ' + JSON.stringify(dupHealthy));

  await refuse(['vp-library.v1', 'vp-playlists.v1']);
  await keepOne('Another Title Here').click();
  await p.waitForTimeout(400);
  const dupRefused = await text('#rtMsg');
  check('the repeat-titles card', () => {
    assert.doesNotMatch(dupRefused, /Extra copies removed/, 'a refused removal is reported as removed; it said ' + JSON.stringify(dupRefused));
    assert.match(dupRefused, /Could not save/, 'and it does not say the write was refused; it said ' + JSON.stringify(dupRefused));
  });
  await heal();

  // ---- Let go of favourites: one removed healthy, the rest refused
  await p.locator('#favLetGoCard summary').click();
  await p.waitForTimeout(600);
  const boxes = p.locator('#lgList input[type=checkbox]');
  const count = await boxes.count();
  assert.ok(count >= 3, 'the let-go card lists the unplayed favourites, so there are rows to remove; it listed ' + count);
  for (let i = 1; i < count; i++) await boxes.nth(i).uncheck();
  await p.locator('#lgTools button', { hasText: 'Remove selected' }).first().click();
  await p.waitForTimeout(400);
  const favHealthy = await text('#lgMsg');
  assert.match(favHealthy, /Favourites removed: 1/, 'with storage healthy the let-go card counts the favourite it removed; it said ' + JSON.stringify(favHealthy));

  await refuse(['vp-library.v1']);
  await p.locator('#lgTools button', { hasText: 'Remove selected' }).first().click();
  await p.waitForTimeout(400);
  const favRefused = await text('#lgMsg');
  check('the let-go card', () => {
    assert.doesNotMatch(favRefused, /Favourites removed/, 'a refused removal is reported as removed; it said ' + JSON.stringify(favRefused));
    assert.match(favRefused, /Could not save/, 'and it does not say the write was refused; it said ' + JSON.stringify(favRefused));
  });
  await heal();

  assert.deepEqual(lies, [], lies.length + ' list-row sentence(s) claim a write the device refused:\n  ' + lies.join('\n  '));
  console.log('PASS the list-row sentences say what reached the device: healthy controls claim the write, refused ones say it failed');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
