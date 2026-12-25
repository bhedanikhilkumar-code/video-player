// The Continue point on a saved playlist lives in vp-plresume.v1 under the playlist's name. Round 9450 made the
// Delete chip take its entry away with the list; every other path that removes a playlist still left the entry
// behind, so the same wrong Continue button could come back through any of them. This checks three of them: the
// load (an entry whose playlist is gone is dropped before anything renders), Delete empty playlists (with its
// Undo), and Merge into on the overlap card (with its Undo). A restore point that swaps the lists uses the same
// one rule; the node test beside this one holds that call site.
// Round 9451.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const mk = (id, title) => ({ id, title, dur: 600, ts: Date.now() - 20 });
  const seed = () => p.evaluate((s) => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify(s.pls));
    localStorage.setItem('vp-plresume.v1', JSON.stringify(s.resume));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, {
    pls: [
      { name: 'Course', items: [mk('cccccccccc1', 'One'), mk('cccccccccc2', 'Two'), mk('cccccccccc3', 'Three')] },
      { name: 'Big', items: [mk('cccccccccc1', 'One'), mk('cccccccccc2', 'Two'), mk('cccccccccc3', 'Three'), mk('bbbbbbbbbb4', 'Big four')] },
      { name: 'Empty', items: [] }
    ],
    resume: { Course: { id: 'cccccccccc2' }, Empty: { id: 'eeeeeeeeee1' }, Ghost: { id: 'gggggggggg1' } }
  });
  const store = () => p.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-plresume.v1') || 'null'); } catch (e) { return 'unreadable'; }
  });
  const names = (r) => (r && typeof r === 'object' ? Object.keys(r).sort().join(',') : String(r));
  const openLibrary = () => p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  const clickUndo = () => p.locator('#vpToast .vp-undo:not(.vp-offer)').click();

  await seed();
  await boot();
  await openLibrary();
  await p.waitForFunction(() => document.querySelectorAll('#plList > li.pl-item').length >= 2, null, { timeout: 30000 });

  // 1. The load: the entry for a playlist that is not here goes, the other two stay.
  let r = await store();
  assert.equal(names(r), 'Course,Empty', 'the load dropped the entry whose playlist is gone (' + names(r) + ')');
  assert.equal(r.Course.id, 'cccccccccc2', 'and kept the one whose playlist is here');

  // 2. Delete empty playlists: the empty list goes, so its point goes; the Undo brings both back.
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#lcRows button')].find((x) => (x.textContent || '').trim() === 'Delete empty playlists');
    if (!b) throw new Error('no Delete empty playlists button in the library check');
    b.click();
  });
  await p.waitForFunction(() => document.querySelectorAll('#plList > li.pl-item').length === 2, null, { timeout: 30000 });
  await p.waitForTimeout(300);
  r = await store();
  assert.equal(names(r), 'Course', 'deleting the empty playlist took its point with it (' + names(r) + ')');
  await clickUndo();
  await p.waitForTimeout(600);
  r = await store();
  assert.equal(names(r), 'Course,Empty', 'and the Undo put the point back with the list (' + names(r) + ')');

  // 3. Merge into on the overlap card: the smaller list goes, so its point goes; the Undo brings both back.
  const small = await p.evaluate(() => {
    const card = document.getElementById('overlapCard');
    if (card && !card.open) card.querySelector('summary').click();
    const b = [...document.querySelectorAll('#ovRows button')].find((x) => /Merge into the bigger one/.test(x.getAttribute('aria-label') || ''));
    return b ? b.getAttribute('aria-label').split(': ').pop() : null;
  });
  assert.ok(small === 'Course' || small === 'Big', 'the overlap card offers a merge of one of the two lists (' + small + ')');
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#ovRows button')].find((x) => /Merge into the bigger one/.test(x.getAttribute('aria-label') || ''));
    b.click();
  });
  await p.waitForTimeout(700);
  r = await store();
  assert.equal(Object.prototype.hasOwnProperty.call(r, small), false, 'merging the list away took its point with it (' + small + ' in ' + names(r) + ')');
  await clickUndo();
  await p.waitForTimeout(700);
  r = await store();
  assert.equal(Object.prototype.hasOwnProperty.call(r, small), true, 'and the Undo put the point back with the list (' + small + ' in ' + names(r) + ')');
});
