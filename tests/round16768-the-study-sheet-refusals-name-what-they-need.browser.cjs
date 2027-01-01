// GUARD-BUDGET: 90 s
// Round 16768: the study sheet chip's two refusals name what they need, and write no file.
//
// Measured on the tree at 16763 (both green): with no video open the chip says "Load a video first, then write a
// note." even when notes for other videos are on the device, and with a video open that holds no note, no moment
// and no timed note it says "Add a note or save a moment for this video first." Neither writes a file. Pinned
// because rounds 16616, 16620 and 16740 changed what this chip says when it succeeds, and a success path that
// drifts must not take the refusals with it.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // A: no video open, but a note for another video is on the device.
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [ID]: 'a written note' }));
  }, ID);
  await boot();
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    window.__sheets = 0;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) { try { window.__sheets++; } catch (e) {} return orig(blob); };
  });
  const toast = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const press = () => p.evaluate(() => {
    const b = document.getElementById('studySheetBtn');
    if (!b) return 'no chip';
    if (b.hidden || b.disabled) return 'hidden/disabled';
    b.click(); return 'clicked';
  });

  assert.equal(await press(), 'clicked', 'premise: the chip is pressable with no video open');
  await p.waitForTimeout(900);
  const tA = await toast();
  assert.match(tA, /Load a video first, then write a note\./, 'with no video it asks for a video: ' + JSON.stringify(tA));
  assert.equal(await p.evaluate(() => window.__sheets), 0, 'and it writes no file');

  // B: a video open that holds nothing to save.
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    localStorage.setItem('vp-notes.v1', JSON.stringify({}));
    localStorage.setItem('vp-marks.v1', JSON.stringify({}));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({}));
  });
  await p.reload();
  await p.waitForTimeout(1500);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    window.__sheets = 0;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) { try { window.__sheets++; } catch (e) {} return orig(blob); };
  });
  assert.equal(await press(), 'clicked', 'premise: the chip is pressable with the video open');
  await p.waitForTimeout(900);
  const tB = await toast();
  assert.match(tB, /Add a note or save a moment for this video first\./, 'with nothing saved it says what to add: ' + JSON.stringify(tB));
  assert.equal(await p.evaluate(() => window.__sheets), 0, 'and it writes no file here either');

  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS the study sheet refusals name what they need');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
