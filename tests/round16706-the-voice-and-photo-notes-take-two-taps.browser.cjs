// GUARD-BUDGET: 90 s
// Round 16706: the voice note and the photo note take two taps to delete, like the typed note.
//
// Measured on the tree at 16702: the voice note's delete and the photo note's delete both ran on the first tap
// with no undo, while the typed timed note on the same card has asked for a second tap since round 306 ("so a
// stray tap cannot wipe it"). A spoken memo and a photo are the two notes here a person cannot retype, so the
// cheaper note was the better protected one. Pinned because a stray tap on a phone is ordinary and a lost memo
// is not recoverable.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-vnotes.v1', JSON.stringify({ [ID]: { d: 'data:audio/webm;base64,AAAA', t: 1, sec: 3 } }));
    localStorage.setItem('vp-vphotos.v1', JSON.stringify({ [ID]: { d: 'data:image/png;base64,iVBORw0KGgo=', t: 1 } }));
  }, ID);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(2500);

  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  // The notice, waited for rather than slept on. 700 ms was a guess about this box, and the toast keeps its last
  // words after it hides, so a text read while `show` is off is the previous notice. A second tap raises a new
  // notice on the same toast, so the wait is for the text to change, not merely for a toast to be showing.
  const noticeAfter = async (prev) => {
    await p.waitForFunction((prev) => {
      const t = document.getElementById('vpToast');
      if (!t) return false;
      const txt = (t.textContent || '').trim();
      return t.classList.contains('show') && txt.length > 0 && txt !== prev;
    }, prev, { timeout: 15000 });
    return toast();
  };
  const clickDel = (id) => p.evaluate((id) => {
    const b = document.getElementById(id);
    if (!b) return 'no chip';
    if (b.hidden || b.disabled) return 'hidden/disabled';
    b.click(); return 'clicked';
  }, id);

  // The voice note: one tap arms it, the store still holds the memo.
  assert.equal(await clickDel('vnoteDel294'), 'clicked', 'premise: the voice note delete chip was there');
  const vArmedToast = await noticeAfter('');
  const vStore1 = await p.evaluate((ID) => localStorage.getItem('vp-vnotes.v1') || '', ID);
  assert.match(vArmedToast, /Tap again to delete the voice note\./, 'the first tap asks for a second: ' + JSON.stringify(vArmedToast));
  assert.match(vStore1, /dQw4w9WgXcQ/, 'the first tap does not delete the memo: ' + JSON.stringify(vStore1));
  // The second tap deletes it and says so.
  assert.equal(await clickDel('vnoteDel294'), 'clicked', 'premise: the chip is still there for the second tap');
  const vToast2 = await noticeAfter(vArmedToast);
  const vStore2 = await p.evaluate(() => localStorage.getItem('vp-vnotes.v1') || '');
  assert.match(vToast2, /Voice note deleted\./, 'the second tap says it was deleted: ' + JSON.stringify(vToast2));
  assert.doesNotMatch(vStore2, /dQw4w9WgXcQ/, 'the second tap deletes the memo: ' + JSON.stringify(vStore2));

  // The photo note, the same two taps.
  assert.equal(await clickDel('vphotoDel298'), 'clicked', 'premise: the photo note delete chip was there');
  const pArmedToast = await noticeAfter(vToast2);
  const pStore1 = await p.evaluate(() => localStorage.getItem('vp-vphotos.v1') || '');
  assert.match(pArmedToast, /Tap again to delete the photo note\./, 'the first tap asks for a second: ' + JSON.stringify(pArmedToast));
  assert.match(pStore1, /dQw4w9WgXcQ/, 'the first tap does not delete the photo: ' + JSON.stringify(pStore1));
  assert.equal(await clickDel('vphotoDel298'), 'clicked', 'premise: the chip is still there for the second tap');
  const pToast2 = await noticeAfter(pArmedToast);
  const pStore2 = await p.evaluate(() => localStorage.getItem('vp-vphotos.v1') || '');
  assert.match(pToast2, /Photo note deleted\./, 'the second tap says it was deleted: ' + JSON.stringify(pToast2));
  assert.doesNotMatch(pStore2, /dQw4w9WgXcQ/, 'the second tap deletes the photo: ' + JSON.stringify(pStore2));

  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS the voice note and the photo note take two taps to delete');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
