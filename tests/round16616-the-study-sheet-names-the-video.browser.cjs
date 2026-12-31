// GUARD-BUDGET: 90 s
// Round 16616: the study sheet chip says which video's sheet it saved.
//
// Measured on the tree at 16610: with a video open and a written note saved, pressing "Save study sheet (.md)"
// answered "Study sheet saved" and nothing else - the file it wrote is study-<id>.md and the sheet opens with
// that video's title, so the toast had the name in hand and did not use it. Pinned because a person saving
// sheets from several videos cannot tell from the toast which one just landed.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [ID]: 'a written note' }));
  }, ID);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(2500);
  const clicked = await p.evaluate(() => {
    const b = document.getElementById('studySheetBtn');
    if (!b) return 'no chip';
    if (b.hidden || b.disabled) return 'hidden or disabled';
    b.click(); return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'premise: the study sheet chip was there and enabled: ' + JSON.stringify(clicked));
  // The notice, waited for rather than slept on: 1200 ms was a guess about this box, and the toast keeps its last
  // words after it hides, so a text read while `show` is off is not this notice.
  await p.waitForFunction(() => {
    const e = document.getElementById('vpToast');
    return !!e && e.classList.contains('show') && (e.innerText || '').trim().length > 0;
  }, null, { timeout: 15000 });
  const toast = await p.evaluate(() => { const e = document.getElementById('vpToast'); return e ? (e.innerText || '').trim() : ''; });
  assert.match(toast, /Study sheet saved/, 'it still says the sheet was saved: ' + JSON.stringify(toast));
  assert.match(toast, /fixture/, 'the toast names the video whose sheet it saved: ' + JSON.stringify(toast));
  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS the study sheet says which video it saved');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
