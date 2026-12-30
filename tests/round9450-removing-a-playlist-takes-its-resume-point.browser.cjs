// The Continue point on a saved playlist is kept under the playlist's name in vp-plresume.v1, and nothing
// took an entry away when the playlist itself was deleted - so the remembered video stayed behind for good,
// and a later playlist given the same name opened with a Continue button pointing at a video the person had
// never reached in it. Deleting a playlist forgets its point; the Undo that puts the list back puts the
// point back with it.
// Round 9450.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const mk = (id, title) => ({ id, title, dur: 600, ts: Date.now() - 20 });
  const seed = () => p.evaluate((seed) => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify(seed.pls));
    localStorage.setItem('vp-plresume.v1', JSON.stringify(seed.resume));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  }, {
    pls: [{ name: 'Course', items: [mk('cccccccccc1', 'One'), mk('cccccccccc2', 'Two'), mk('cccccccccc3', 'Three')] }],
    resume: { Course: { id: 'cccccccccc2' } }
  });
  const openLibrary = () => p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  const state = () => p.evaluate(() => {
    const row = document.querySelector('#plList > li.pl-item');
    const chips = row ? [...row.querySelectorAll('button')].map((b) => (b.textContent || '').trim()) : [];
    let res = null;
    try { res = JSON.parse(localStorage.getItem('vp-plresume.v1') || 'null'); } catch (e) { res = 'unreadable'; }
    return { chips, continueChip: chips.find((t) => /Continue at video/.test(t)) || '', res, said: (document.getElementById('plMsg') || {}).textContent || '' };
  });

  await seed();
  await boot();
  await openLibrary();
  await p.waitForFunction(() => {
    const row = document.querySelector('#plList > li.pl-item');
    return !!row && [...row.querySelectorAll('button')].some((b) => /Continue at video/.test(b.textContent || ''));
  }, null, { timeout: 30000 });

  let s = await state();
  assert.equal(s.continueChip, '\u25B6 Continue at video 2 of 3', 'the seeded point is the one the row offers (' + JSON.stringify(s.chips) + ')');
  assert.equal(s.res && s.res.Course && s.res.Course.id, 'cccccccccc2', 'and it is in the store under the playlist name');

  // Delete the playlist the way the row's own Delete chip does, with the confirm answered yes.
  await p.evaluate(() => { window.vpConfirm = () => Promise.resolve(true); });
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#plList .pl-item button')].find((x) => x.classList.contains('pl-del'));
    if (!b) throw new Error('no delete chip on the playlist row');
    b.click();
  });
  await p.waitForFunction(() => document.querySelectorAll('#plList > li.pl-item').length === 0, null, { timeout: 30000 });
  await p.waitForTimeout(400);

  s = await state();
  assert.equal(s.res && Object.prototype.hasOwnProperty.call(s.res, 'Course'), false,
    'the deleted playlist took its Continue point with it (' + JSON.stringify(s.res) + ')');

  // The Undo puts the list back, so the point it was holding comes back too.
  await p.locator('#vpToast .vp-undo:not(.vp-offer)').click();
  await p.waitForFunction(() => document.querySelectorAll('#plList > li.pl-item').length === 1, null, { timeout: 30000 });
  await p.waitForTimeout(400);

  s = await state();
  assert.equal(s.res && s.res.Course && s.res.Course.id, 'cccccccccc2',
    'and the point it was holding came back with it (' + JSON.stringify(s.res) + ')');
  assert.equal(s.continueChip, '\u25B6 Continue at video 2 of 3', 'so the row offers the same place again (' + JSON.stringify(s.chips) + ')');
});
