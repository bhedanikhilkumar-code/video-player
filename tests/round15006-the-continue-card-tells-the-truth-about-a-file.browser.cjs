// GUARD-BUDGET: 70 s - two boots, one for a file record and one for a YouTube record; measured 30 s on this box 2026-12-27
// Round 15006 (lane w17): the Continue card tells the truth about a file that is not open.
//
// Measured on main: a saved point for a device file that is no longer on the device read "Continue where you left off:
// gone.mp4 at 2:00", and pressing Continue put "https://youtu.be/file:gone.mp4|111|222" in the link box and opened
// nothing - a YouTube address built out of a file's identity. A file has to be opened again, so the card says that and
// its button opens the file picker; a YouTube id keeps the sentence and the link it always had.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const bootWith = async (rec) => {
    await p.evaluate((rec) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [], favs: [], hist: [] }));
      localStorage.setItem('vp-resume.v1', JSON.stringify(rec));
    }, rec);
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
  };
  const card = () => p.evaluate(() => {
    const box = document.getElementById('resumeBox'), txt = document.getElementById('resumeText'), go = document.getElementById('resumeGo');
    return { shown: box ? !box.hidden && box.getClientRects().length > 0 : false, text: txt ? (txt.textContent || '').trim() : '', go: go ? (go.textContent || '').trim() : '' };
  });

  await bootWith({ id: 'file:gone.mp4|111|222', title: 'gone.mp4', t: 120, dur: 600 });
  const fileCard = await card();
  console.log('file record: ' + JSON.stringify(fileCard));
  assert.ok(fileCard.shown, 'the Continue card is not on screen for a saved file point: ' + JSON.stringify(fileCard));
  assert.ok(/Open the file again to continue/.test(fileCard.text), 'the card still promises to continue a file it cannot open: ' + JSON.stringify(fileCard.text));
  assert.ok(/gone\.mp4/.test(fileCard.text), 'the card does not name the file: ' + JSON.stringify(fileCard.text));
  assert.equal(fileCard.go, 'Open file', 'the button does not offer the file picker: ' + JSON.stringify(fileCard.go));
  await p.evaluate(() => { window.__vpPickedW17 = 0; const f = document.getElementById('lpFile'); if (f) f.addEventListener('click', () => { window.__vpPickedW17++; }); });
  await p.evaluate(() => { const b = document.getElementById('resumeGo'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const afterFile = await p.evaluate(() => ({
    picked: window.__vpPickedW17 || 0,
    link: (document.getElementById('linkInput') || {}).value || '',
    rec: localStorage.getItem('vp-resume.v1') || ''
  }));
  console.log('after pressing it: ' + JSON.stringify(afterFile));
  assert.ok(afterFile.picked >= 1, 'the button did not open the file picker');
  assert.ok(!/youtu\.be/.test(afterFile.link), 'the button still built a YouTube link out of the file identity: ' + JSON.stringify(afterFile.link));
  assert.ok(/gone\.mp4/.test(afterFile.rec), 'the saved point was dropped by a press that could not continue it: ' + JSON.stringify(afterFile.rec));

  await bootWith({ id: 'dQw4w9WgXcQ', title: 'A YouTube video', t: 95, dur: 600 });
  const ytCard = await card();
  console.log('YouTube record: ' + JSON.stringify(ytCard));
  assert.ok(/Continue where you left off/.test(ytCard.text), 'the YouTube record lost its own sentence: ' + JSON.stringify(ytCard.text));
  assert.equal(ytCard.go, 'Continue', 'the YouTube button changed: ' + JSON.stringify(ytCard.go));
  await p.evaluate(() => { const b = document.getElementById('resumeGo'); if (b) b.click(); });
  await p.waitForTimeout(900);
  const afterYt = await p.evaluate(() => (document.getElementById('linkInput') || {}).value || '');
  console.log('YouTube link: ' + JSON.stringify(afterYt));
  assert.ok(/youtu\.be\/dQw4w9WgXcQ/.test(afterYt), 'the YouTube record no longer continues to its own link: ' + JSON.stringify(afterYt));
  console.log('PASS: a file point asks for the file again, a YouTube point continues as before.');
});
