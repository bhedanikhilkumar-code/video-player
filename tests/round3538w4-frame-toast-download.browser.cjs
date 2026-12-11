/* Round 3538: the Save frame chip writes a PNG download, but it says only "Frame saved." -
   a sentence that sends the reader looking in the app for a picture that is not there. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=toast3538', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1700);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) v.currentTime = 2; });
  await p.waitForTimeout(500);
  const before = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : null; });
  await p.evaluate(() => document.getElementById('lpSaveFrame7598').click());
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : null; });
  // the gallery's own Add button must still name the gallery
  await p.evaluate(() => { const d = document.getElementById('lpGalSum285'); const det = d ? d.closest('details') : null; if (det && !det.open) d.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const b = document.getElementById('lpGalAdd285'); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const gallery = await p.evaluate(() => { const m = document.getElementById('lpGalMsg285'); return m ? m.textContent.trim() : null; });
  // the new sentence must exist in Hindi too, not fall back to English
  await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1700);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) v.currentTime = 2; });
  await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('lpSaveFrame7598').click());
  await p.waitForTimeout(900);
  const hindi = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : null; });
  console.log('MEASURED ' + JSON.stringify({ before, after, gallery, hindi }));
  const problems = [];
  if (!after) problems.push('the save frame chip said nothing');
  if (after && after === before) problems.push('the toast did not change at all: ' + JSON.stringify(after));
  if (after && !/download/i.test(after)) problems.push('the frame toast does not say where the picture went: ' + JSON.stringify(after));
  if (gallery && !/gallery/i.test(gallery)) problems.push('the gallery add message no longer names the gallery: ' + JSON.stringify(gallery));
  if (hindi && !/[\u0900-\u097F]/.test(hindi)) problems.push('the new sentence falls back to English in Hindi: ' + JSON.stringify(hindi));
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3538: the frame toast names the download, and the gallery message still names the gallery');
});
