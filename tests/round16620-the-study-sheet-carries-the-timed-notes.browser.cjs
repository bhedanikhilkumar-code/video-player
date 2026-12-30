// GUARD-BUDGET: 90 s
// Round 16620: the study sheet carries the video's timed notes, not only the written note and the moments.
//
// Measured on the tree at 16616: a video holding a written note, two timed notes (0:05 and 1:05) and one
// moment produced a sheet with "My notes" and "My saved moments" and no timing at all - the file is named a
// study sheet and the timed notes are the study-relevant ones. Pinned because an export that silently drops
// them looks complete: it has a notes section, so nothing in the file says a store was left behind.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [ID]: 'a written note' }));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ [ID]: [{ t: 5, x: 'timed note five', w: 1 }, { t: 65, x: 'timed note sixtyfive', w: 1 }] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [ID]: [{ t: 9, name: 'a moment' }] }));
  }, ID);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    window.__sheet = null;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) {
      try { blob.text().then(t => { window.__sheet = t; }); } catch (e) {}
      return orig(blob);
    };
  });
  const clicked = await p.evaluate(() => {
    const b = document.getElementById('studySheetBtn');
    if (!b) return 'no chip';
    if (b.hidden || b.disabled) return 'hidden or disabled';
    b.click(); return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'premise: the study sheet chip was there and enabled: ' + JSON.stringify(clicked));
  await p.waitForTimeout(1500);
  const sheet = await p.evaluate(() => window.__sheet);
  assert.ok(typeof sheet === 'string' && sheet.length > 0, 'premise: the chip wrote a sheet: ' + JSON.stringify(sheet));
  assert.match(sheet, /a written note/, 'the written note is still in the sheet: ' + JSON.stringify(sheet.slice(0, 200)));
  assert.match(sheet, /a moment/, 'the moment is still in the sheet: ' + JSON.stringify(sheet.slice(0, 200)));
  assert.match(sheet, /timed note five/, 'the sheet carries the first timed note: ' + JSON.stringify(sheet));
  assert.match(sheet, /timed note sixtyfive/, 'the sheet carries the second timed note: ' + JSON.stringify(sheet));
  assert.match(sheet, /\[0:05\]\(https:\/\/www\.youtube\.com\/watch\?v=dQw4w9WgXcQ&t=5s\)/, 'the timed note keeps its jump link: ' + JSON.stringify(sheet));
  assert.match(sheet, /\[1:05\]\(https:\/\/www\.youtube\.com\/watch\?v=dQw4w9WgXcQ&t=65s\)/, 'the second timed note keeps its jump link: ' + JSON.stringify(sheet));
  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS the study sheet carries the timed notes');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
